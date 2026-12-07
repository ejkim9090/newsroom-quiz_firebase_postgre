import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. 사용자 테이블 (Firebase Auth UID + 닉네임/팀/관리자/순위 숨김)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  nickname: text('nickname'),
  team: integer('team'), // 1~5조
  isAdmin: boolean('is_admin').notNull().default(false),
  hideRanking: boolean('hide_ranking').notNull().default(false),
  photoUrl: text('photo_url'),
  lastAttendanceDate: text('last_attendance_date'), // YYYY-MM-DD (KST)
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 2. 누적 복습 퀴즈 문제 테이블
export const questions = pgTable('questions', {
  id: serial('id').primaryKey(),
  quizDate: text('quiz_date').notNull(), // YYYY-MM-DD
  category: text('category').notNull().default('데이터 기초'),
  questionText: text('question_text').notNull(),
  option1: text('option_1').notNull(),
  option2: text('option_2').notNull(),
  option3: text('option_3').notNull(),
  option4: text('option_4').notNull(),
  correctOption: integer('correct_option').notNull(), // 1~4 (서버에서만 채점)
  explanation: text('explanation').notNull(),
  hint: text('hint').notNull(),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 3. 학생 풀이(제출 답안) 기록 테이블
export const answers = pgTable('answers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  questionId: integer('question_id')
    .references(() => questions.id, { onDelete: 'cascade' })
    .notNull(),
  selectedOption: integer('selected_option').notNull(),
  isCorrect: boolean('is_correct').notNull(),
  attemptNumber: integer('attempt_number').notNull().default(1),
  pointsAwarded: integer('points_awarded').notNull().default(0),
  isRetry: boolean('is_retry').notNull().default(false),
  answeredAt: timestamp('answered_at').defaultNow().notNull(),
});

// 4. 오답 노트 테이블
export const wrongNotes = pgTable(
  'wrong_notes',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    questionId: integer('question_id')
      .references(() => questions.id, { onDelete: 'cascade' })
      .notNull(),
    wrongCount: integer('wrong_count').notNull().default(1),
    resolved: boolean('resolved').notNull().default(false),
    lastWrongAt: timestamp('last_wrong_at').defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at'),
  },
  (table) => [uniqueIndex('wrong_notes_user_question_idx').on(table.userId, table.questionId)]
);

// 5. 실습 갤러리 게시물 테이블
export const galleryPosts = pgTable('gallery_posts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  imageUrl: text('image_url').notNull(),
  description: text('description').notNull(),
  practiceDate: text('practice_date').notNull(), // YYYY-MM-DD
  isTeacherPick: boolean('is_teacher_pick').notNull().default(false),
  teacherPickAt: timestamp('teacher_pick_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 6. 실습 갤러리 이모지 반응 테이블 (👍🔥💡👏)
export const reactions = pgTable(
  'reactions',
  {
    id: serial('id').primaryKey(),
    postId: integer('post_id')
      .references(() => galleryPosts.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    emoji: text('emoji').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('reactions_post_user_emoji_idx').on(table.postId, table.userId, table.emoji),
  ]
);

// 7. 게시판 글 테이블 (notice: 공지, qna: 질문, resource: 자료 링크함)
export const boardPosts = pgTable('board_posts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(), // 'notice' | 'qna' | 'resource'
  title: text('title').notNull(),
  content: text('content').notNull(),
  linkUrl: text('link_url'),
  acceptedCommentId: integer('accepted_comment_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 8. 게시판 댓글 테이블
export const comments = pgTable('comments', {
  id: serial('id').primaryKey(),
  postId: integer('post_id')
    .references(() => boardPosts.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  content: text('content').notNull(),
  isAccepted: boolean('is_accepted').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 9. 포인트 적립 원장 테이블
export const points = pgTable('points', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  amount: integer('amount').notNull(),
  reason: text('reason').notNull(),
  description: text('description').notNull(),
  refType: text('ref_type'),
  refId: text('ref_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Drizzle Relations
export const usersRelations = relations(users, ({ many }) => ({
  createdQuestions: many(questions),
  answers: many(answers),
  wrongNotes: many(wrongNotes),
  galleryPosts: many(galleryPosts),
  reactions: many(reactions),
  boardPosts: many(boardPosts),
  comments: many(comments),
  points: many(points),
}));

export const questionsRelations = relations(questions, ({ one, many }) => ({
  creator: one(users, {
    fields: [questions.createdBy],
    references: [users.id],
  }),
  answers: many(answers),
  wrongNotes: many(wrongNotes),
}));

export const answersRelations = relations(answers, ({ one }) => ({
  user: one(users, {
    fields: [answers.userId],
    references: [users.id],
  }),
  question: one(questions, {
    fields: [answers.questionId],
    references: [questions.id],
  }),
}));

export const wrongNotesRelations = relations(wrongNotes, ({ one }) => ({
  user: one(users, {
    fields: [wrongNotes.userId],
    references: [users.id],
  }),
  question: one(questions, {
    fields: [wrongNotes.questionId],
    references: [questions.id],
  }),
}));

export const galleryPostsRelations = relations(galleryPosts, ({ one, many }) => ({
  author: one(users, {
    fields: [galleryPosts.userId],
    references: [users.id],
  }),
  reactions: many(reactions),
}));

export const reactionsRelations = relations(reactions, ({ one }) => ({
  post: one(galleryPosts, {
    fields: [reactions.postId],
    references: [galleryPosts.id],
  }),
  user: one(users, {
    fields: [reactions.userId],
    references: [users.id],
  }),
}));

export const boardPostsRelations = relations(boardPosts, ({ one, many }) => ({
  author: one(users, {
    fields: [boardPosts.userId],
    references: [users.id],
  }),
  comments: many(comments),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  post: one(boardPosts, {
    fields: [comments.postId],
    references: [boardPosts.id],
  }),
  author: one(users, {
    fields: [comments.userId],
    references: [users.id],
  }),
}));

export const pointsRelations = relations(points, ({ one }) => ({
  user: one(users, {
    fields: [points.userId],
    references: [users.id],
  }),
}));
