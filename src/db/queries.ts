import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  answers,
  boardPosts,
  comments,
  galleryPosts,
  points,
  questions,
  reactions,
  users,
  wrongNotes,
} from './schema.ts';
import { getKstDateString } from '../lib/validation.ts';

export async function awardPointsOnce(params: {
  userId: number;
  amount: number;
  reason: string;
  description: string;
  refType: string;
  refId: string;
}): Promise<boolean> {
  try {
    const existing = await db
      .select({ id: points.id })
      .from(points)
      .where(
        and(
          eq(points.userId, params.userId),
          eq(points.refType, params.refType),
          eq(points.refId, params.refId)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return false;
    }

    await db.insert(points).values({
      userId: params.userId,
      amount: params.amount,
      reason: params.reason,
      description: params.description,
      refType: params.refType,
      refId: params.refId,
    });
    return true;
  } catch (error) {
    console.error('Database query failed in awardPointsOnce:', error);
    throw new Error('포인트 적립 처리 중 오류가 발생했습니다.', { cause: error });
  }
}

export async function getUserPointsSummary(userId: number) {
  try {
    const [sumRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${points.amount}), 0)::int` })
      .from(points)
      .where(eq(points.userId, userId));

    const recent = await db
      .select()
      .from(points)
      .where(eq(points.userId, userId))
      .orderBy(desc(points.createdAt))
      .limit(20);

    return {
      totalPoints: sumRow?.total ?? 0,
      recentPoints: recent,
    };
  } catch (error) {
    console.error('Database query failed in getUserPointsSummary:', error);
    throw new Error('포인트 내역을 불러오지 못했습니다.', { cause: error });
  }
}

export async function recordDailyAttendance(userId: number) {
  const today = getKstDateString();
  try {
    const awarded = await awardPointsOnce({
      userId,
      amount: 3,
      reason: 'attendance',
      description: `편집국 일일 출석 도장 (${today})`,
      refType: 'attendance',
      refId: today,
    });

    await db
      .update(users)
      .set({ lastAttendanceDate: today })
      .where(eq(users.id, userId));

    const summary = await getUserPointsSummary(userId);
    return {
      today,
      awarded,
      pointsAwarded: awarded ? 3 : 0,
      totalPoints: summary.totalPoints,
    };
  } catch (error) {
    console.error('Database query failed in recordDailyAttendance:', error);
    throw new Error('출석 체크 처리 중 오류가 발생했습니다.', { cause: error });
  }
}

export async function getQuestionsOverviewForUser(userId: number, quizDate?: string) {
  try {
    const allQuestions = await db
      .select({
        id: questions.id,
        quizDate: questions.quizDate,
        category: questions.category,
        questionText: questions.questionText,
        option1: questions.option1,
        option2: questions.option2,
        option3: questions.option3,
        option4: questions.option4,
        correctOption: questions.correctOption,
        explanation: questions.explanation,
        hint: questions.hint,
        createdAt: questions.createdAt,
      })
      .from(questions)
      .orderBy(desc(questions.quizDate), questions.id);

    const userAnswers = await db
      .select()
      .from(answers)
      .where(eq(answers.userId, userId))
      .orderBy(desc(answers.answeredAt));

    const answerMap = new Map<
      number,
      { solved: boolean; attemptCount: number; lastSelected: number | null; pointsEarned: number }
    >();

    for (const ans of userAnswers) {
      const current = answerMap.get(ans.questionId) ?? {
        solved: false,
        attemptCount: 0,
        lastSelected: ans.selectedOption,
        pointsEarned: 0,
      };
      current.attemptCount += 1;
      if (ans.isCorrect) current.solved = true;
      current.pointsEarned += ans.pointsAwarded;
      answerMap.set(ans.questionId, current);
    }

    // Group dates with counts
    const dateStatsMap = new Map<string, { quizDate: string; total: number; solved: number }>();
    for (const q of allQuestions) {
      const stat = dateStatsMap.get(q.quizDate) ?? { quizDate: q.quizDate, total: 0, solved: 0 };
      stat.total += 1;
      if (answerMap.get(q.id)?.solved) {
        stat.solved += 1;
      }
      dateStatsMap.set(q.quizDate, stat);
    }

    const dates = Array.from(dateStatsMap.values()).sort((a, b) =>
      b.quizDate.localeCompare(a.quizDate)
    );

    const activeDate = quizDate && dateStatsMap.has(quizDate) ? quizDate : dates[0]?.quizDate ?? null;

    const filtered = activeDate
      ? allQuestions.filter((q) => q.quizDate === activeDate)
      : allQuestions;

    // SECURITY: Never send correctOption or explanation before the student solves the question!
    const sanitizedQuestions = filtered.map((q) => {
      const progress = answerMap.get(q.id);
      const solved = progress?.solved ?? false;
      return {
        id: q.id,
        quizDate: q.quizDate,
        category: q.category,
        questionText: q.questionText,
        options: [q.option1, q.option2, q.option3, q.option4],
        status: solved ? 'solved' : progress ? 'wrong' : 'unanswered',
        attemptCount: progress?.attemptCount ?? 0,
        lastSelectedOption: progress?.lastSelected ?? null,
        pointsEarned: progress?.pointsEarned ?? 0,
        // Reveal answer & explanation ONLY if already solved
        correctOption: solved ? q.correctOption : null,
        explanation: solved ? q.explanation : null,
      };
    });

    return {
      dates,
      activeDate,
      questions: sanitizedQuestions,
      totalQuestions: allQuestions.length,
      totalSolved: allQuestions.filter((q) => answerMap.get(q.id)?.solved).length,
    };
  } catch (error) {
    console.error('Database query failed in getQuestionsOverviewForUser:', error);
    throw new Error('퀴즈 목록을 불러오지 못했습니다.', { cause: error });
  }
}

export async function getQuestionHint(questionId: number) {
  try {
    const [row] = await db
      .select({ id: questions.id, hint: questions.hint })
      .from(questions)
      .where(eq(questions.id, questionId))
      .limit(1);
    return row ?? null;
  } catch (error) {
    console.error('Database query failed in getQuestionHint:', error);
    throw new Error('힌트를 불러오지 못했습니다.', { cause: error });
  }
}

export async function gradeQuizAnswer(
  userId: number,
  questionId: number,
  selectedOption: number,
  isRetry = false
) {
  try {
    const [question] = await db
      .select()
      .from(questions)
      .where(eq(questions.id, questionId))
      .limit(1);

    if (!question) {
      return null;
    }

    const previousAttempts = await db
      .select()
      .from(answers)
      .where(and(eq(answers.userId, userId), eq(answers.questionId, questionId)));

    const alreadySolvedBefore = previousAttempts.some((a) => a.isCorrect);
    const attemptNumber = previousAttempts.length + 1;
    const isCorrect = selectedOption === question.correctOption;

    let pointsAwarded = 0;

    if (isCorrect && !alreadySolvedBefore) {
      const isFirstTryCorrect = attemptNumber === 1;
      const reward = isFirstTryCorrect ? 5 : 2;
      const reason = isFirstTryCorrect ? 'quiz_first_correct' : 'quiz_retry_correct';
      const descText = isFirstTryCorrect
        ? `복습 퀴즈 첫 정답 (${question.quizDate} · ${question.category})`
        : `오답 재도전 정답 (${question.quizDate} · ${question.category})`;

      const didAward = await awardPointsOnce({
        userId,
        amount: reward,
        reason,
        description: descText,
        refType: 'question_solved',
        refId: String(questionId),
      });
      if (didAward) {
        pointsAwarded = reward;
      }
    }

    await db.insert(answers).values({
      userId,
      questionId,
      selectedOption,
      isCorrect,
      attemptNumber,
      pointsAwarded,
      isRetry: isRetry || attemptNumber > 1,
    });

    if (!isCorrect) {
      await db
        .insert(wrongNotes)
        .values({
          userId,
          questionId,
          wrongCount: 1,
          resolved: alreadySolvedBefore,
          lastWrongAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [wrongNotes.userId, wrongNotes.questionId],
          set: {
            wrongCount: sql`${wrongNotes.wrongCount} + 1`,
            resolved: alreadySolvedBefore,
            lastWrongAt: new Date(),
          },
        });
    } else {
      await db
        .update(wrongNotes)
        .set({
          resolved: true,
          resolvedAt: new Date(),
        })
        .where(and(eq(wrongNotes.userId, userId), eq(wrongNotes.questionId, questionId)));
    }

    const summary = await getUserPointsSummary(userId);

    return {
      questionId,
      selectedOption,
      isCorrect,
      attemptNumber,
      pointsAwarded,
      alreadySolvedBefore,
      totalPoints: summary.totalPoints,
      // Reveal correctOption & explanation ONLY when answered correctly
      correctOption: isCorrect ? question.correctOption : null,
      explanation: isCorrect ? question.explanation : null,
      hint: isCorrect ? null : question.hint,
    };
  } catch (error) {
    console.error('Database query failed in gradeQuizAnswer:', error);
    throw new Error('정답 채점 중 오류가 발생했습니다.', { cause: error });
  }
}

export async function getWrongNotesForUser(userId: number, includeResolved = false) {
  try {
    const rows = await db
      .select({
        noteId: wrongNotes.id,
        questionId: wrongNotes.questionId,
        wrongCount: wrongNotes.wrongCount,
        resolved: wrongNotes.resolved,
        lastWrongAt: wrongNotes.lastWrongAt,
        resolvedAt: wrongNotes.resolvedAt,
        quizDate: questions.quizDate,
        category: questions.category,
        questionText: questions.questionText,
        option1: questions.option1,
        option2: questions.option2,
        option3: questions.option3,
        option4: questions.option4,
        correctOption: questions.correctOption,
        explanation: questions.explanation,
      })
      .from(wrongNotes)
      .innerJoin(questions, eq(wrongNotes.questionId, questions.id))
      .where(
        includeResolved
          ? eq(wrongNotes.userId, userId)
          : and(eq(wrongNotes.userId, userId), eq(wrongNotes.resolved, false))
      )
      .orderBy(wrongNotes.resolved, desc(wrongNotes.lastWrongAt));

    // SECURITY: Never send correctOption or explanation for unresolved wrong notes!
    return rows.map((r) => ({
      noteId: r.noteId,
      questionId: r.questionId,
      wrongCount: r.wrongCount,
      resolved: r.resolved,
      lastWrongAt: r.lastWrongAt,
      resolvedAt: r.resolvedAt,
      quizDate: r.quizDate,
      category: r.category,
      questionText: r.questionText,
      options: [r.option1, r.option2, r.option3, r.option4],
      correctOption: r.resolved ? r.correctOption : null,
      explanation: r.resolved ? r.explanation : null,
    }));
  } catch (error) {
    console.error('Database query failed in getWrongNotesForUser:', error);
    throw new Error('오답 노트를 불러오지 못했습니다.', { cause: error });
  }
}

export async function getRankings(currentUserId: number) {
  try {
    const allUsers = await db
      .select({
        id: users.id,
        nickname: users.nickname,
        team: users.team,
        hideRanking: users.hideRanking,
        isAdmin: users.isAdmin,
        totalPoints: sql<number>`COALESCE(SUM(${points.amount}), 0)::int`,
      })
      .from(users)
      .leftJoin(points, eq(points.userId, users.id))
      .groupBy(users.id)
      .orderBy(desc(sql`COALESCE(SUM(${points.amount}), 0)`), users.id);

    // Filter onboarded students/users (exclude pending placeholder admin if never logged in)
    const activeMembers = allUsers.filter(
      (u) => u.nickname !== null && u.team !== null && !u.isAdmin
    );

    const visibleForIndividual = activeMembers.filter((u) => !u.hideRanking);

    const top10 = visibleForIndividual.slice(0, 10).map((u, idx) => ({
      rank: idx + 1,
      userId: u.id,
      nickname: u.nickname!,
      team: u.team!,
      totalPoints: u.totalPoints,
      isMe: u.id === currentUserId,
    }));

    const meRow = allUsers.find((u) => u.id === currentUserId);
    const myVisibleRankIdx = visibleForIndividual.findIndex((u) => u.id === currentUserId);
    const myOverallRankIdx = activeMembers.findIndex((u) => u.id === currentUserId);

    // Team rankings (Teams 1~5)
    const teamMap = new Map<number, { team: number; totalPoints: number; memberCount: number }>();
    for (let t = 1; t <= 5; t++) {
      teamMap.set(t, { team: t, totalPoints: 0, memberCount: 0 });
    }

    for (const member of activeMembers) {
      if (member.team && member.team >= 1 && member.team <= 5) {
        const entry = teamMap.get(member.team)!;
        entry.totalPoints += member.totalPoints;
        entry.memberCount += 1;
      }
    }

    const teamRankings = Array.from(teamMap.values())
      .map((t) => ({
        ...t,
        averagePoints: t.memberCount > 0 ? Math.round((t.totalPoints / t.memberCount) * 10) / 10 : 0,
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints || a.team - b.team)
      .map((t, idx) => ({
        rank: idx + 1,
        ...t,
      }));

    return {
      top10,
      myStanding: meRow
        ? {
            userId: meRow.id,
            nickname: meRow.nickname,
            team: meRow.team,
            isAdmin: meRow.isAdmin,
            hideRanking: meRow.hideRanking,
            totalPoints: meRow.totalPoints,
            rank: meRow.isAdmin
              ? null
              : meRow.hideRanking
                ? myOverallRankIdx >= 0
                  ? myOverallRankIdx + 1
                  : null
                : myVisibleRankIdx >= 0
                  ? myVisibleRankIdx + 1
                  : null,
            totalParticipants: activeMembers.length,
          }
        : null,
      teamRankings,
    };
  } catch (error) {
    console.error('Database query failed in getRankings:', error);
    throw new Error('순위표를 불러오지 못했습니다.', { cause: error });
  }
}

export async function getGalleryFeed(currentUserId: number) {
  try {
    const posts = await db
      .select({
        id: galleryPosts.id,
        userId: galleryPosts.userId,
        title: galleryPosts.title,
        imageUrl: galleryPosts.imageUrl,
        description: galleryPosts.description,
        practiceDate: galleryPosts.practiceDate,
        isTeacherPick: galleryPosts.isTeacherPick,
        teacherPickAt: galleryPosts.teacherPickAt,
        createdAt: galleryPosts.createdAt,
        updatedAt: galleryPosts.updatedAt,
        authorNickname: users.nickname,
        authorTeam: users.team,
        authorIsAdmin: users.isAdmin,
      })
      .from(galleryPosts)
      .innerJoin(users, eq(galleryPosts.userId, users.id))
      .orderBy(desc(galleryPosts.isTeacherPick), desc(galleryPosts.createdAt));

    const postIds = posts.map((p) => p.id);
    const allReactions =
      postIds.length > 0
        ? await db.select().from(reactions).where(inArray(reactions.postId, postIds))
        : [];

    const reactionsByPost = new Map<number, typeof allReactions>();
    for (const r of allReactions) {
      const list = reactionsByPost.get(r.postId) ?? [];
      list.push(r);
      reactionsByPost.set(r.postId, list);
    }

    return posts.map((p) => {
      const postReactions = reactionsByPost.get(p.id) ?? [];
      const emojiCounts: Record<string, number> = { '👍': 0, '🔥': 0, '💡': 0, '👏': 0 };
      const myEmojis: string[] = [];

      for (const r of postReactions) {
        if (emojiCounts[r.emoji] !== undefined) {
          emojiCounts[r.emoji] += 1;
        }
        if (r.userId === currentUserId) {
          myEmojis.push(r.emoji);
        }
      }

      return {
        ...p,
        authorNickname: p.authorNickname ?? '익명 기자',
        emojiCounts,
        myEmojis,
        totalReactions: postReactions.length,
        isMine: p.userId === currentUserId,
      };
    });
  } catch (error) {
    console.error('Database query failed in getGalleryFeed:', error);
    throw new Error('실습 갤러리를 불러오지 못했습니다.', { cause: error });
  }
}

export async function getBoardPostsWithComments(currentUserId: number, category?: string) {
  try {
    const baseQuery = db
      .select({
        id: boardPosts.id,
        userId: boardPosts.userId,
        category: boardPosts.category,
        title: boardPosts.title,
        content: boardPosts.content,
        linkUrl: boardPosts.linkUrl,
        acceptedCommentId: boardPosts.acceptedCommentId,
        createdAt: boardPosts.createdAt,
        updatedAt: boardPosts.updatedAt,
        authorNickname: users.nickname,
        authorTeam: users.team,
        authorIsAdmin: users.isAdmin,
      })
      .from(boardPosts)
      .innerJoin(users, eq(boardPosts.userId, users.id));

    const posts = category
      ? await baseQuery
          .where(eq(boardPosts.category, category))
          .orderBy(desc(boardPosts.createdAt))
      : await baseQuery.orderBy(desc(boardPosts.createdAt));

    const postIds = posts.map((p) => p.id);
    const allComments =
      postIds.length > 0
        ? await db
            .select({
              id: comments.id,
              postId: comments.postId,
              userId: comments.userId,
              content: comments.content,
              isAccepted: comments.isAccepted,
              createdAt: comments.createdAt,
              updatedAt: comments.updatedAt,
              authorNickname: users.nickname,
              authorTeam: users.team,
              authorIsAdmin: users.isAdmin,
            })
            .from(comments)
            .innerJoin(users, eq(comments.userId, users.id))
            .where(inArray(comments.postId, postIds))
            .orderBy(desc(comments.isAccepted), comments.createdAt)
        : [];

    const commentsByPost = new Map<number, typeof allComments>();
    for (const c of allComments) {
      const list = commentsByPost.get(c.postId) ?? [];
      list.push(c);
      commentsByPost.set(c.postId, list);
    }

    return posts.map((p) => ({
      ...p,
      authorNickname: p.authorNickname ?? (p.authorIsAdmin ? '편집국장' : '익명 기자'),
      isMine: p.userId === currentUserId,
      comments: (commentsByPost.get(p.id) ?? []).map((c) => ({
        ...c,
        authorNickname: c.authorNickname ?? (c.authorIsAdmin ? '편집국장' : '익명 기자'),
        isMine: c.userId === currentUserId,
      })),
    }));
  } catch (error) {
    console.error('Database query failed in getBoardPostsWithComments:', error);
    throw new Error('게시판 글을 불러오지 못했습니다.', { cause: error });
  }
}

export async function getAdminAnalytics() {
  try {
    const allUsers = await db.select().from(users).orderBy(users.team, users.nickname);
    const allQuestions = await db
      .select()
      .from(questions)
      .orderBy(desc(questions.quizDate), questions.id);
    const allAnswers = await db.select().from(answers);
    const allPoints = await db.select().from(points);

    const pointsByUser = new Map<number, number>();
    for (const p of allPoints) {
      pointsByUser.set(p.userId, (pointsByUser.get(p.userId) ?? 0) + p.amount);
    }

    // Student stats (distinct questions attempted & solved, plus raw attempt accuracy)
    const studentStats = allUsers
      .filter((u) => !u.isAdmin)
      .map((u) => {
        const uAnswers = allAnswers.filter((a) => a.userId === u.id);
        const attemptedQuestionIds = new Set(uAnswers.map((a) => a.questionId));
        const solvedQuestionIds = new Set(
          uAnswers.filter((a) => a.isCorrect).map((a) => a.questionId)
        );
        const totalAttempts = uAnswers.length;
        const correctAttempts = uAnswers.filter((a) => a.isCorrect).length;
        const accuracyRate =
          totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 1000) / 10 : 0;

        return {
          userId: u.id,
          nickname: u.nickname ?? '(미설정)',
          email: u.email,
          team: u.team,
          hideRanking: u.hideRanking,
          lastAttendanceDate: u.lastAttendanceDate,
          totalPoints: pointsByUser.get(u.id) ?? 0,
          attemptedQuestions: attemptedQuestionIds.size,
          solvedQuestions: solvedQuestionIds.size,
          totalAttempts,
          correctAttempts,
          accuracyRate,
        };
      })
      .sort((a, b) => b.totalPoints - a.totalPoints);

    // Question stats
    const questionStats = allQuestions.map((q) => {
      const qAnswers = allAnswers.filter((a) => a.questionId === q.id);
      const totalAttempts = qAnswers.length;
      const correctAttempts = qAnswers.filter((a) => a.isCorrect).length;
      const firstTryAttempts = qAnswers.filter((a) => a.attemptNumber === 1);
      const firstTryCorrect = firstTryAttempts.filter((a) => a.isCorrect).length;
      const accuracyRate =
        totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 1000) / 10 : 0;
      const firstTryRate =
        firstTryAttempts.length > 0
          ? Math.round((firstTryCorrect / firstTryAttempts.length) * 1000) / 10
          : 0;

      return {
        questionId: q.id,
        quizDate: q.quizDate,
        category: q.category,
        questionText: q.questionText,
        correctOption: q.correctOption,
        totalAttempts,
        correctAttempts,
        accuracyRate,
        firstTryRate,
      };
    });

    return {
      studentStats,
      questionStats,
      summary: {
        totalStudents: studentStats.length,
        totalQuestions: allQuestions.length,
        totalAnswers: allAnswers.length,
        overallAccuracy:
          allAnswers.length > 0
            ? Math.round(
                (allAnswers.filter((a) => a.isCorrect).length / allAnswers.length) * 1000
              ) / 10
            : 0,
      },
    };
  } catch (error) {
    console.error('Database query failed in getAdminAnalytics:', error);
    throw new Error('관리자 통계를 집계하지 못했습니다.', { cause: error });
  }
}

export async function exportFullBackup() {
  try {
    const [
      usersData,
      questionsData,
      answersData,
      wrongNotesData,
      galleryPostsData,
      reactionsData,
      boardPostsData,
      commentsData,
      pointsData,
    ] = await Promise.all([
      db.select().from(users),
      db.select().from(questions),
      db.select().from(answers),
      db.select().from(wrongNotes),
      db.select().from(galleryPosts),
      db.select().from(reactions),
      db.select().from(boardPosts),
      db.select().from(comments),
      db.select().from(points),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      app: '편집국 퀴즈 배틀 SQL',
      tables: {
        users: usersData,
        questions: questionsData,
        answers: answersData,
        wrong_notes: wrongNotesData,
        gallery_posts: galleryPostsData,
        reactions: reactionsData,
        board_posts: boardPostsData,
        comments: commentsData,
        points: pointsData,
      },
    };
  } catch (error) {
    console.error('Database query failed in exportFullBackup:', error);
    throw new Error('전체 백업 데이터를 생성하지 못했습니다.', { cause: error });
  }
}
