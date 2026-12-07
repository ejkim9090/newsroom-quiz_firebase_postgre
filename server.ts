import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  boardPosts,
  comments,
  galleryPosts,
  questions,
  reactions,
  users,
} from './src/db/schema.ts';
import {
  awardPointsOnce,
  exportFullBackup,
  getAdminAnalytics,
  getBoardPostsWithComments,
  getGalleryFeed,
  getQuestionHint,
  getQuestionsOverviewForUser,
  getRankings,
  getUserPointsSummary,
  getWrongNotesForUser,
  gradeQuizAnswer,
  recordDailyAttendance,
} from './src/db/queries.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  requireAdmin,
  requireAuth,
  requireOnboarded,
} from './src/middleware/auth.ts';
import {
  ALLOWED_BOARD_CATEGORIES,
  ALLOWED_EMOJIS,
  escapeCsvCell,
  getKstDateString,
  isValidDateFormat,
  parseCsvRows,
  validateSafeUrl,
} from './src/lib/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

function parsePositiveInt(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number.parseInt(raw, 10);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

// ---------------------------------------------------------------------------
// Public Front-Page Edition Preview (no private PII, no quiz answers)
// ---------------------------------------------------------------------------
app.get('/api/public/frontpage', async (_req, res) => {
  try {
    const [qCount] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(questions);
    const [latestNotice] = await db
      .select({
        id: boardPosts.id,
        title: boardPosts.title,
        content: boardPosts.content,
        createdAt: boardPosts.createdAt,
      })
      .from(boardPosts)
      .where(eq(boardPosts.category, 'notice'))
      .orderBy(desc(boardPosts.createdAt))
      .limit(1);

    res.json({
      today: getKstDateString(),
      questionCount: qCount?.count ?? 0,
      latestNotice: latestNotice ?? null,
    });
  } catch (error: any) {
    console.error('Failed to load frontpage preview:', error);
    res.status(500).json({ error: '편집국 1면 정보를 불러오지 못했습니다.' });
  }
});

// ---------------------------------------------------------------------------
// Auth, Profile, Attendance
// ---------------------------------------------------------------------------
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const today = getKstDateString();
    const pointsSummary = await getUserPointsSummary(user.id);

    res.json({
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        team: user.team,
        isAdmin: user.isAdmin,
        hideRanking: user.hideRanking,
        photoUrl: user.photoUrl,
        lastAttendanceDate: user.lastAttendanceDate,
        attendedToday: user.lastAttendanceDate === today,
        needsOnboarding: !user.nickname || !user.team,
      },
      today,
      totalPoints: pointsSummary.totalPoints,
      recentPoints: pointsSummary.recentPoints,
    });
  } catch (error: any) {
    console.error('Failed to fetch /api/me:', error);
    res.status(500).json({ error: error.message || '내 정보를 불러오지 못했습니다.' });
  }
});

app.put('/api/me/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const { nickname, team, hideRanking } = req.body ?? {};

    const updates: Partial<{ nickname: string; team: number; hideRanking: boolean }> = {};

    if (nickname !== undefined) {
      if (typeof nickname !== 'string') {
        return res.status(400).json({ error: '닉네임은 문자열이어야 합니다.' });
      }
      const trimmed = nickname.trim();
      if (trimmed.length < 1 || trimmed.length > 20) {
        return res.status(400).json({ error: '닉네임은 1자 이상 20자 이하로 입력해 주세요.' });
      }
      updates.nickname = trimmed;
    }

    if (team !== undefined) {
      const teamNum = Number(team);
      if (!Number.isInteger(teamNum) || teamNum < 1 || teamNum > 5) {
        return res.status(400).json({ error: '팀은 1조부터 5조 사이에서 선택해 주세요.' });
      }
      updates.team = teamNum;
    }

    if (hideRanking !== undefined) {
      if (typeof hideRanking !== 'boolean') {
        return res.status(400).json({ error: '순위 숨기기 설정 값이 올바르지 않습니다.' });
      }
      updates.hideRanking = hideRanking;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: '변경할 항목이 없습니다.' });
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, user.id))
      .returning();

    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        nickname: updated.nickname,
        team: updated.team,
        isAdmin: user.isAdmin,
        hideRanking: updated.hideRanking,
        photoUrl: updated.photoUrl,
        lastAttendanceDate: updated.lastAttendanceDate,
        attendedToday: updated.lastAttendanceDate === getKstDateString(),
        needsOnboarding: !updated.nickname || !updated.team,
      },
    });
  } catch (error: any) {
    console.error('Failed to update profile:', error);
    res.status(500).json({ error: '프로필 저장 중 오류가 발생했습니다.' });
  }
});

app.post('/api/attendance', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  try {
    const result = await recordDailyAttendance(req.dbUser!.id);
    res.json(result);
  } catch (error: any) {
    console.error('Attendance failed:', error);
    res.status(500).json({ error: error.message || '출석 체크에 실패했습니다.' });
  }
});

// ---------------------------------------------------------------------------
// Cumulative Review Quiz & Wrong Notes (Server-side grading only!)
// ---------------------------------------------------------------------------
app.get('/api/questions', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  try {
    const dateParam = typeof req.query.date === 'string' ? req.query.date.trim() : undefined;
    const data = await getQuestionsOverviewForUser(req.dbUser!.id, dateParam);
    res.json(data);
  } catch (error: any) {
    console.error('Failed to fetch questions:', error);
    res.status(500).json({ error: error.message || '퀴즈 목록을 불러오지 못했습니다.' });
  }
});

app.get('/api/questions/:id/hint', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  const questionId = parsePositiveInt(String(req.params.id));
  if (!questionId) {
    return res.status(400).json({ error: '유효하지 않은 문제 번호입니다.' });
  }
  try {
    const hintRow = await getQuestionHint(questionId);
    if (!hintRow) {
      return res.status(404).json({ error: '문제를 찾을 수 없습니다.' });
    }
    res.json(hintRow);
  } catch (error: any) {
    console.error('Failed to fetch hint:', error);
    res.status(500).json({ error: error.message || '힌트를 불러오지 못했습니다.' });
  }
});

app.post(
  '/api/questions/:id/answer',
  requireAuth,
  requireOnboarded,
  async (req: AuthRequest, res) => {
    const questionId = parsePositiveInt(String(req.params.id));
    if (!questionId) {
      return res.status(400).json({ error: '유효하지 않은 문제 번호입니다.' });
    }
    const selectedOption = Number(req.body?.selectedOption);
    const isRetry = Boolean(req.body?.isRetry);
    if (!Number.isInteger(selectedOption) || selectedOption < 1 || selectedOption > 4) {
      return res.status(400).json({ error: '보기 1~4번 중 하나를 선택해 주세요.' });
    }

    try {
      const result = await gradeQuizAnswer(req.dbUser!.id, questionId, selectedOption, isRetry);
      if (!result) {
        return res.status(404).json({ error: '존재하지 않는 문제입니다.' });
      }
      res.json(result);
    } catch (error: any) {
      console.error('Failed to grade answer:', error);
      res.status(500).json({ error: error.message || '채점 처리 중 오류가 발생했습니다.' });
    }
  }
);

app.get('/api/wrong-notes', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  try {
    const includeResolved = req.query.includeResolved === 'true';
    const notes = await getWrongNotesForUser(req.dbUser!.id, includeResolved);
    res.json({ notes });
  } catch (error: any) {
    console.error('Failed to fetch wrong notes:', error);
    res.status(500).json({ error: error.message || '오답 노트를 불러오지 못했습니다.' });
  }
});

// ---------------------------------------------------------------------------
// Practice Gallery (실습 갤러리)
// ---------------------------------------------------------------------------
app.get('/api/gallery', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  try {
    const posts = await getGalleryFeed(req.dbUser!.id);
    res.json({ posts });
  } catch (error: any) {
    console.error('Failed to fetch gallery:', error);
    res.status(500).json({ error: error.message || '실습 갤러리를 불러오지 못했습니다.' });
  }
});

app.post('/api/gallery', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const { title, imageUrl, description, practiceDate } = req.body ?? {};

    if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 100) {
      return res.status(400).json({ error: '제목은 2자 이상 100자 이하로 입력해 주세요.' });
    }
    if (
      typeof description !== 'string' ||
      description.trim().length < 2 ||
      description.trim().length > 1000
    ) {
      return res.status(400).json({ error: '설명은 2자 이상 1000자 이하로 입력해 주세요.' });
    }
    if (typeof imageUrl !== 'string') {
      return res.status(400).json({ error: '이미지 링크를 입력해 주세요.' });
    }
    const safeImageUrl = validateSafeUrl(imageUrl, true);
    if (!safeImageUrl) {
      return res
        .status(400)
        .json({ error: '이미지 링크는 http:// 또는 https:// 로 시작하는 올바른 주소여야 합니다.' });
    }

    const today = getKstDateString();
    const targetDate =
      typeof practiceDate === 'string' && isValidDateFormat(practiceDate)
        ? practiceDate.trim()
        : today;

    const [created] = await db
      .insert(galleryPosts)
      .values({
        userId: user.id,
        title: title.trim(),
        imageUrl: safeImageUrl,
        description: description.trim(),
        practiceDate: targetDate,
      })
      .returning();

    // Award +5 points once per KST day for posting today's practice
    const awarded = await awardPointsOnce({
      userId: user.id,
      amount: 5,
      reason: 'gallery_post',
      description: `오늘의 실습 결과물 등록 (${today})`,
      refType: 'gallery_post_daily',
      refId: today,
    });

    const summary = await getUserPointsSummary(user.id);
    res.status(201).json({
      post: created,
      pointsAwarded: awarded ? 5 : 0,
      totalPoints: summary.totalPoints,
    });
  } catch (error: any) {
    console.error('Failed to create gallery post:', error);
    res.status(500).json({ error: '실습 결과물 등록 중 오류가 발생했습니다.' });
  }
});

app.put('/api/gallery/:id', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  const postId = parsePositiveInt(String(req.params.id));
  if (!postId) return res.status(400).json({ error: '유효하지 않은 게시물 번호입니다.' });

  try {
    const user = req.dbUser!;
    const [existing] = await db
      .select()
      .from(galleryPosts)
      .where(eq(galleryPosts.id, postId))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: '게시물을 찾을 수 없습니다.' });
    }
    if (existing.userId !== user.id && !user.isAdmin) {
      return res.status(403).json({ error: '다른 사람의 실습 글은 수정할 수 없습니다.' });
    }

    const { title, imageUrl, description } = req.body ?? {};
    const updates: Partial<{
      title: string;
      imageUrl: string;
      description: string;
      updatedAt: Date;
    }> = { updatedAt: new Date() };

    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 100) {
        return res.status(400).json({ error: '제목은 2자 이상 100자 이하로 입력해 주세요.' });
      }
      updates.title = title.trim();
    }
    if (description !== undefined) {
      if (
        typeof description !== 'string' ||
        description.trim().length < 2 ||
        description.trim().length > 1000
      ) {
        return res.status(400).json({ error: '설명은 2자 이상 1000자 이하로 입력해 주세요.' });
      }
      updates.description = description.trim();
    }
    if (imageUrl !== undefined) {
      if (typeof imageUrl !== 'string') {
        return res.status(400).json({ error: '올바른 이미지 링크를 입력해 주세요.' });
      }
      const safe = validateSafeUrl(imageUrl, true);
      if (!safe) {
        return res
          .status(400)
          .json({ error: '이미지 링크는 http:// 또는 https:// 주소만 허용됩니다.' });
      }
      updates.imageUrl = safe;
    }

    const [updated] = await db
      .update(galleryPosts)
      .set(updates)
      .where(eq(galleryPosts.id, postId))
      .returning();

    res.json({ post: updated });
  } catch (error: any) {
    console.error('Failed to update gallery post:', error);
    res.status(500).json({ error: '실습 글 수정 중 오류가 발생했습니다.' });
  }
});

app.delete('/api/gallery/:id', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  const postId = parsePositiveInt(String(req.params.id));
  if (!postId) return res.status(400).json({ error: '유효하지 않은 게시물 번호입니다.' });

  try {
    const user = req.dbUser!;
    const [existing] = await db
      .select()
      .from(galleryPosts)
      .where(eq(galleryPosts.id, postId))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: '게시물을 찾을 수 없습니다.' });
    }
    if (existing.userId !== user.id && !user.isAdmin) {
      return res.status(403).json({ error: '다른 사람의 실습 글은 삭제할 수 없습니다.' });
    }

    await db.delete(galleryPosts).where(eq(galleryPosts.id, postId));
    res.json({ deleted: true, id: postId });
  } catch (error: any) {
    console.error('Failed to delete gallery post:', error);
    res.status(500).json({ error: '실습 글 삭제 중 오류가 발생했습니다.' });
  }
});

app.post(
  '/api/gallery/:id/reactions',
  requireAuth,
  requireOnboarded,
  async (req: AuthRequest, res) => {
    const postId = parsePositiveInt(String(req.params.id));
    if (!postId) return res.status(400).json({ error: '유효하지 않은 게시물 번호입니다.' });

    const emoji = req.body?.emoji;
    if (typeof emoji !== 'string' || !ALLOWED_EMOJIS.includes(emoji as any)) {
      return res.status(400).json({ error: '허용된 이모지(👍, 🔥, 💡, 👏)만 선택할 수 있습니다.' });
    }

    try {
      const user = req.dbUser!;
      const [post] = await db
        .select()
        .from(galleryPosts)
        .where(eq(galleryPosts.id, postId))
        .limit(1);

      if (!post) {
        return res.status(404).json({ error: '게시물을 찾을 수 없습니다.' });
      }

      const existing = await db
        .select()
        .from(reactions)
        .where(
          and(
            eq(reactions.postId, postId),
            eq(reactions.userId, user.id),
            eq(reactions.emoji, emoji)
          )
        )
        .limit(1);

      let active = false;
      if (existing.length > 0) {
        await db.delete(reactions).where(eq(reactions.id, existing[0].id));
        active = false;
      } else {
        await db.insert(reactions).values({
          postId,
          userId: user.id,
          emoji,
        });
        active = true;

        // Award +1 point to post author when ANOTHER student reacts (once per user/post/emoji)
        if (post.userId !== user.id) {
          await awardPointsOnce({
            userId: post.userId,
            amount: 1,
            reason: 'reaction_received',
            description: `실습 갤러리 ${emoji} 반응 받음 (${post.title})`,
            refType: 'reaction_received',
            refId: `${postId}:${user.id}:${emoji}`,
          });
        }
      }

      res.json({ postId, emoji, active });
    } catch (error: any) {
      console.error('Failed to toggle reaction:', error);
      res.status(500).json({ error: '이모지 반응 처리 중 오류가 발생했습니다.' });
    }
  }
);

app.post(
  '/api/gallery/:id/teacher-pick',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    const postId = parsePositiveInt(String(req.params.id));
    if (!postId) return res.status(400).json({ error: '유효하지 않은 게시물 번호입니다.' });

    try {
      const [post] = await db
        .select()
        .from(galleryPosts)
        .where(eq(galleryPosts.id, postId))
        .limit(1);

      if (!post) {
        return res.status(404).json({ error: '게시물을 찾을 수 없습니다.' });
      }

      const nextPick = !post.isTeacherPick;
      const [updated] = await db
        .update(galleryPosts)
        .set({
          isTeacherPick: nextPick,
          teacherPickAt: nextPick ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(eq(galleryPosts.id, postId))
        .returning();

      let pointsAwarded = 0;
      if (nextPick) {
        const awarded = await awardPointsOnce({
          userId: post.userId,
          amount: 10,
          reason: 'teacher_pick',
          description: `편집국장(선생님) 픽 선정! (${post.title})`,
          refType: 'teacher_pick',
          refId: String(postId),
        });
        if (awarded) pointsAwarded = 10;
      }

      res.json({ post: updated, pointsAwarded });
    } catch (error: any) {
      console.error('Failed to toggle teacher pick:', error);
      res.status(500).json({ error: '선생님 픽 처리 중 오류가 발생했습니다.' });
    }
  }
);

// ---------------------------------------------------------------------------
// Community Board (공지 / 질문 게시판 / 자료 링크함) & Comments
// ---------------------------------------------------------------------------
app.get('/api/board', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  try {
    const cat = typeof req.query.category === 'string' ? req.query.category.trim() : undefined;
    if (cat && !ALLOWED_BOARD_CATEGORIES.includes(cat as any)) {
      return res.status(400).json({ error: '올바른 게시판 카테고리가 아닙니다.' });
    }
    const posts = await getBoardPostsWithComments(req.dbUser!.id, cat);
    res.json({ posts });
  } catch (error: any) {
    console.error('Failed to fetch board posts:', error);
    res.status(500).json({ error: error.message || '게시판을 불러오지 못했습니다.' });
  }
});

app.post('/api/board', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const { category, title, content, linkUrl } = req.body ?? {};

    if (typeof category !== 'string' || !ALLOWED_BOARD_CATEGORIES.includes(category as any)) {
      return res.status(400).json({ error: '게시판 분류(공지/질문/자료)를 선택해 주세요.' });
    }
    if (category === 'notice' && !user.isAdmin) {
      return res.status(403).json({ error: '공지사항은 관리자(편집국장)만 작성할 수 있습니다.' });
    }
    if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 150) {
      return res.status(400).json({ error: '제목은 2자 이상 150자 이하로 입력해 주세요.' });
    }
    if (typeof content !== 'string' || content.trim().length < 2 || content.trim().length > 5000) {
      return res.status(400).json({ error: '내용은 2자 이상 5000자 이하로 입력해 주세요.' });
    }

    let safeLink: string | null = null;
    if (linkUrl && typeof linkUrl === 'string' && linkUrl.trim().length > 0) {
      safeLink = validateSafeUrl(linkUrl, false);
      if (!safeLink) {
        return res
          .status(400)
          .json({ error: '자료 링크는 http:// 또는 https:// 로 시작하는 올바른 주소여야 합니다.' });
      }
    } else if (category === 'resource') {
      return res.status(400).json({ error: '자료 링크함에는 공유할 URL을 입력해 주세요.' });
    }

    const [created] = await db
      .insert(boardPosts)
      .values({
        userId: user.id,
        category,
        title: title.trim(),
        content: content.trim(),
        linkUrl: safeLink,
      })
      .returning();

    res.status(201).json({ post: created });
  } catch (error: any) {
    console.error('Failed to create board post:', error);
    res.status(500).json({ error: '게시글 등록 중 오류가 발생했습니다.' });
  }
});

app.put('/api/board/:id', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  const postId = parsePositiveInt(String(req.params.id));
  if (!postId) return res.status(400).json({ error: '유효하지 않은 게시글 번호입니다.' });

  try {
    const user = req.dbUser!;
    const [existing] = await db
      .select()
      .from(boardPosts)
      .where(eq(boardPosts.id, postId))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: '게시글을 찾을 수 없습니다.' });
    }
    if (existing.userId !== user.id && !user.isAdmin) {
      return res.status(403).json({ error: '다른 사람의 글은 수정할 수 없습니다.' });
    }

    const { title, content, linkUrl } = req.body ?? {};
    const updates: Partial<{
      title: string;
      content: string;
      linkUrl: string | null;
      updatedAt: Date;
    }> = { updatedAt: new Date() };

    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 150) {
        return res.status(400).json({ error: '제목은 2자 이상 150자 이하로 입력해 주세요.' });
      }
      updates.title = title.trim();
    }
    if (content !== undefined) {
      if (
        typeof content !== 'string' ||
        content.trim().length < 2 ||
        content.trim().length > 5000
      ) {
        return res.status(400).json({ error: '내용은 2자 이상 5000자 이하로 입력해 주세요.' });
      }
      updates.content = content.trim();
    }
    if (linkUrl !== undefined) {
      if (linkUrl === null || (typeof linkUrl === 'string' && linkUrl.trim() === '')) {
        updates.linkUrl = null;
      } else if (typeof linkUrl === 'string') {
        const safe = validateSafeUrl(linkUrl, false);
        if (!safe) {
          return res
            .status(400)
            .json({ error: '링크는 http:// 또는 https:// 주소만 허용됩니다.' });
        }
        updates.linkUrl = safe;
      }
    }

    const [updated] = await db
      .update(boardPosts)
      .set(updates)
      .where(eq(boardPosts.id, postId))
      .returning();

    res.json({ post: updated });
  } catch (error: any) {
    console.error('Failed to update board post:', error);
    res.status(500).json({ error: '게시글 수정 중 오류가 발생했습니다.' });
  }
});

app.delete('/api/board/:id', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  const postId = parsePositiveInt(String(req.params.id));
  if (!postId) return res.status(400).json({ error: '유효하지 않은 게시글 번호입니다.' });

  try {
    const user = req.dbUser!;
    const [existing] = await db
      .select()
      .from(boardPosts)
      .where(eq(boardPosts.id, postId))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: '게시글을 찾을 수 없습니다.' });
    }
    if (existing.userId !== user.id && !user.isAdmin) {
      return res.status(403).json({ error: '다른 사람의 글은 삭제할 수 없습니다.' });
    }

    await db.delete(boardPosts).where(eq(boardPosts.id, postId));
    res.json({ deleted: true, id: postId });
  } catch (error: any) {
    console.error('Failed to delete board post:', error);
    res.status(500).json({ error: '게시글 삭제 중 오류가 발생했습니다.' });
  }
});

app.post(
  '/api/board/:id/comments',
  requireAuth,
  requireOnboarded,
  async (req: AuthRequest, res) => {
    const postId = parsePositiveInt(String(req.params.id));
    if (!postId) return res.status(400).json({ error: '유효하지 않은 게시글 번호입니다.' });

    const { content } = req.body ?? {};
    if (typeof content !== 'string' || content.trim().length < 1 || content.trim().length > 2000) {
      return res.status(400).json({ error: '댓글은 1자 이상 2000자 이하로 입력해 주세요.' });
    }

    try {
      const [post] = await db
        .select({ id: boardPosts.id })
        .from(boardPosts)
        .where(eq(boardPosts.id, postId))
        .limit(1);

      if (!post) {
        return res.status(404).json({ error: '게시글을 찾을 수 없습니다.' });
      }

      const [created] = await db
        .insert(comments)
        .values({
          postId,
          userId: req.dbUser!.id,
          content: content.trim(),
        })
        .returning();

      res.status(201).json({ comment: created });
    } catch (error: any) {
      console.error('Failed to add comment:', error);
      res.status(500).json({ error: '댓글 등록 중 오류가 발생했습니다.' });
    }
  }
);

app.put('/api/comments/:id', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  const commentId = parsePositiveInt(String(req.params.id));
  if (!commentId) return res.status(400).json({ error: '유효하지 않은 댓글 번호입니다.' });

  const { content } = req.body ?? {};
  if (typeof content !== 'string' || content.trim().length < 1 || content.trim().length > 2000) {
    return res.status(400).json({ error: '댓글은 1자 이상 2000자 이하로 입력해 주세요.' });
  }

  try {
    const user = req.dbUser!;
    const [existing] = await db
      .select()
      .from(comments)
      .where(eq(comments.id, commentId))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: '댓글을 찾을 수 없습니다.' });
    }
    if (existing.userId !== user.id && !user.isAdmin) {
      return res.status(403).json({ error: '다른 사람의 댓글은 수정할 수 없습니다.' });
    }

    const [updated] = await db
      .update(comments)
      .set({ content: content.trim(), updatedAt: new Date() })
      .where(eq(comments.id, commentId))
      .returning();

    res.json({ comment: updated });
  } catch (error: any) {
    console.error('Failed to update comment:', error);
    res.status(500).json({ error: '댓글 수정 중 오류가 발생했습니다.' });
  }
});

app.delete('/api/comments/:id', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  const commentId = parsePositiveInt(String(req.params.id));
  if (!commentId) return res.status(400).json({ error: '유효하지 않은 댓글 번호입니다.' });

  try {
    const user = req.dbUser!;
    const [existing] = await db
      .select()
      .from(comments)
      .where(eq(comments.id, commentId))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: '댓글을 찾을 수 없습니다.' });
    }
    if (existing.userId !== user.id && !user.isAdmin) {
      return res.status(403).json({ error: '다른 사람의 댓글은 삭제할 수 없습니다.' });
    }

    await db.delete(comments).where(eq(comments.id, commentId));
    res.json({ deleted: true, id: commentId });
  } catch (error: any) {
    console.error('Failed to delete comment:', error);
    res.status(500).json({ error: '댓글 삭제 중 오류가 발생했습니다.' });
  }
});

app.post(
  '/api/board/:postId/comments/:commentId/accept',
  requireAuth,
  requireOnboarded,
  async (req: AuthRequest, res) => {
    const postId = parsePositiveInt(String(req.params.postId));
    const commentId = parsePositiveInt(String(req.params.commentId));
    if (!postId || !commentId) {
      return res.status(400).json({ error: '유효하지 않은 요청입니다.' });
    }

    try {
      const user = req.dbUser!;
      const [post] = await db
        .select()
        .from(boardPosts)
        .where(eq(boardPosts.id, postId))
        .limit(1);

      if (!post) {
        return res.status(404).json({ error: '질문 글을 찾을 수 없습니다.' });
      }
      if (post.category !== 'qna') {
        return res.status(400).json({ error: '답변 채택은 질문 게시판에서만 가능합니다.' });
      }
      if (post.userId !== user.id && !user.isAdmin) {
        return res.status(403).json({ error: '질문 작성자 또는 관리자만 답변을 채택할 수 있습니다.' });
      }
      if (post.acceptedCommentId) {
        return res.status(400).json({ error: '이미 채택된 답변이 있습니다.' });
      }

      const [targetComment] = await db
        .select()
        .from(comments)
        .where(and(eq(comments.id, commentId), eq(comments.postId, postId)))
        .limit(1);

      if (!targetComment) {
        return res.status(404).json({ error: '댓글을 찾을 수 없습니다.' });
      }

      await db
        .update(comments)
        .set({ isAccepted: true })
        .where(eq(comments.id, commentId));

      await db
        .update(boardPosts)
        .set({ acceptedCommentId: commentId, updatedAt: new Date() })
        .where(eq(boardPosts.id, postId));

      let pointsAwarded = 0;
      if (targetComment.userId !== post.userId) {
        const awarded = await awardPointsOnce({
          userId: targetComment.userId,
          amount: 5,
          reason: 'qna_accepted',
          description: `질문 게시판 답변 채택! (${post.title})`,
          refType: 'qna_accepted',
          refId: String(postId),
        });
        if (awarded) pointsAwarded = 5;
      }

      res.json({ postId, acceptedCommentId: commentId, pointsAwarded });
    } catch (error: any) {
      console.error('Failed to accept comment:', error);
      res.status(500).json({ error: '답변 채택 처리 중 오류가 발생했습니다.' });
    }
  }
);

// ---------------------------------------------------------------------------
// Rankings & Points
// ---------------------------------------------------------------------------
app.get('/api/rankings', requireAuth, requireOnboarded, async (req: AuthRequest, res) => {
  try {
    const rankings = await getRankings(req.dbUser!.id);
    res.json(rankings);
  } catch (error: any) {
    console.error('Failed to load rankings:', error);
    res.status(500).json({ error: error.message || '순위표를 불러오지 못했습니다.' });
  }
});

// ---------------------------------------------------------------------------
// Admin Console (ej.kh.kim@gmail.com ONLY)
// ---------------------------------------------------------------------------
app.get('/api/admin/questions', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const all = await db
      .select()
      .from(questions)
      .orderBy(desc(questions.quizDate), questions.id);
    res.json({ questions: all });
  } catch (error: any) {
    console.error('Admin failed to list questions:', error);
    res.status(500).json({ error: '문제 목록을 불러오지 못했습니다.' });
  }
});

app.post('/api/admin/questions/bulk-csv', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const { csvText, defaultCategory } = req.body ?? {};
  if (typeof csvText !== 'string' || csvText.trim().length === 0) {
    return res.status(400).json({ error: '붙여넣을 CSV 내용을 입력해 주세요.' });
  }

  try {
    const rawRows = parseCsvRows(csvText);
    if (rawRows.length === 0) {
      return res.status(400).json({ error: 'CSV에서 읽을 수 있는 행이 없습니다.' });
    }

    // Auto-skip header row if first cell contains '날짜' or 'date'
    const firstCell = rawRows[0][0].toLowerCase();
    const startIdx =
      firstCell.includes('날짜') || firstCell === 'date' || firstCell === 'quiz_date' ? 1 : 0;

    const toInsert: Array<{
      quizDate: string;
      category: string;
      questionText: string;
      option1: string;
      option2: string;
      option3: string;
      option4: string;
      correctOption: number;
      explanation: string;
      hint: string;
      createdBy: number;
    }> = [];

    const rowErrors: string[] = [];

    for (let i = startIdx; i < rawRows.length; i++) {
      const cols = rawRows[i];
      const lineNum = i + 1;
      // Support 9 columns: 날짜,문제,보기1,보기2,보기3,보기4,정답,해설,힌트
      // Also support 10 columns: 날짜,카테고리,문제,보기1,보기2,보기3,보기4,정답,해설,힌트
      let quizDate = '';
      let category =
        typeof defaultCategory === 'string' && defaultCategory.trim()
          ? defaultCategory.trim()
          : '데이터 기초';
      let questionText = '';
      let option1 = '';
      let option2 = '';
      let option3 = '';
      let option4 = '';
      let correctRaw = '';
      let explanation = '';
      let hint = '';

      if (cols.length >= 10) {
        [
          quizDate,
          category,
          questionText,
          option1,
          option2,
          option3,
          option4,
          correctRaw,
          explanation,
          hint,
        ] = cols;
      } else if (cols.length === 9) {
        [
          quizDate,
          questionText,
          option1,
          option2,
          option3,
          option4,
          correctRaw,
          explanation,
          hint,
        ] = cols;
      } else {
        rowErrors.push(
          `${lineNum}행: 열 개수가 부족합니다 (${cols.length}개). '날짜,문제,보기1,보기2,보기3,보기4,정답,해설,힌트' 9개 열을 맞춰 주세요.`
        );
        continue;
      }

      if (!isValidDateFormat(quizDate)) {
        rowErrors.push(`${lineNum}행: 날짜 형식이 YYYY-MM-DD가 아닙니다 ('${quizDate}').`);
        continue;
      }

      const correctOption = Number.parseInt(correctRaw, 10);
      if (!Number.isInteger(correctOption) || correctOption < 1 || correctOption > 4) {
        rowErrors.push(`${lineNum}행: 정답은 1~4 사이의 숫자여야 합니다 ('${correctRaw}').`);
        continue;
      }

      if (!questionText || !option1 || !option2 || !option3 || !option4) {
        rowErrors.push(`${lineNum}행: 문제 또는 보기(1~4)가 비어 있습니다.`);
        continue;
      }

      toInsert.push({
        quizDate: quizDate.trim(),
        category: category.trim() || '데이터 기초',
        questionText: questionText.trim(),
        option1: option1.trim(),
        option2: option2.trim(),
        option3: option3.trim(),
        option4: option4.trim(),
        correctOption,
        explanation: explanation.trim() || '해설이 등록되지 않았습니다.',
        hint: hint.trim() || '수업 자료의 핵심 개념을 다시 떠올려 보세요.',
        createdBy: req.dbUser!.id,
      });
    }

    if (toInsert.length === 0) {
      return res.status(400).json({
        error: '등록할 수 있는 유효한 문제가 없습니다.',
        rowErrors,
      });
    }

    const inserted = await db.insert(questions).values(toInsert).returning();
    res.status(201).json({
      insertedCount: inserted.length,
      rowErrors,
      questions: inserted,
    });
  } catch (error: any) {
    console.error('Bulk CSV upload failed:', error);
    res.status(500).json({ error: 'CSV 일괄 등록 중 오류가 발생했습니다.' });
  }
});

app.delete('/api/admin/questions/:id', requireAuth, requireAdmin, async (req, res) => {
  const questionId = parsePositiveInt(String(req.params.id));
  if (!questionId) return res.status(400).json({ error: '유효하지 않은 문제 번호입니다.' });

  try {
    const deleted = await db
      .delete(questions)
      .where(eq(questions.id, questionId))
      .returning({ id: questions.id });

    if (deleted.length === 0) {
      return res.status(404).json({ error: '삭제할 문제를 찾을 수 없습니다.' });
    }
    res.json({ deleted: true, id: questionId });
  } catch (error: any) {
    console.error('Failed to delete question:', error);
    res.status(500).json({ error: '문제 삭제 중 오류가 발생했습니다.' });
  }
});

app.get('/api/admin/stats', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const analytics = await getAdminAnalytics();
    res.json(analytics);
  } catch (error: any) {
    console.error('Failed to get admin stats:', error);
    res.status(500).json({ error: error.message || '통계를 불러오지 못했습니다.' });
  }
});

app.get('/api/admin/export/csv', requireAuth, requireAdmin, async (req, res) => {
  const type = req.query.type === 'questions' ? 'questions' : 'students';
  try {
    const analytics = await getAdminAnalytics();
    const today = getKstDateString();

    let csvLines: string[] = [];
    let filename = '';

    if (type === 'students') {
      filename = `newsroom-student-stats-${today}.csv`;
      csvLines.push(
        ['닉네임', '이메일', '팀', '누적포인트', '도전문제수', '정답문제수', '총시도수', '정답시도수', '정답률(%)', '최근출석일']
          .map(escapeCsvCell)
          .join(',')
      );
      for (const s of analytics.studentStats) {
        csvLines.push(
          [
            s.nickname,
            s.email,
            s.team ? `${s.team}조` : '미배정',
            s.totalPoints,
            s.attemptedQuestions,
            s.solvedQuestions,
            s.totalAttempts,
            s.correctAttempts,
            s.accuracyRate,
            s.lastAttendanceDate ?? '',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    } else {
      filename = `newsroom-question-stats-${today}.csv`;
      csvLines.push(
        ['문제ID', '날짜', '카테고리', '문제내용', '정답번호', '총시도수', '정답수', '전체정답률(%)', '첫시도정답률(%)']
          .map(escapeCsvCell)
          .join(',')
      );
      for (const q of analytics.questionStats) {
        csvLines.push(
          [
            q.questionId,
            q.quizDate,
            q.category,
            q.questionText,
            q.correctOption,
            q.totalAttempts,
            q.correctAttempts,
            q.accuracyRate,
            q.firstTryRate,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    }

    const csvContent = '\uFEFF' + csvLines.join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (error: any) {
    console.error('CSV export failed:', error);
    res.status(500).json({ error: 'CSV 내보내기에 실패했습니다.' });
  }
});

app.get('/api/admin/backup', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const backup = await exportFullBackup();
    const today = getKstDateString();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="newsroom-quiz-backup-${today}.json"`
    );
    res.send(JSON.stringify(backup, null, 2));
  } catch (error: any) {
    console.error('Backup export failed:', error);
    res.status(500).json({ error: error.message || '백업 생성에 실패했습니다.' });
  }
});

// ---------------------------------------------------------------------------
// Frontend Serving (Vite Dev Middleware or Built Static Files)
// ---------------------------------------------------------------------------
async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
