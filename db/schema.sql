-- 편집국 퀴즈 배틀 SQL · PostgreSQL 테이블 생성 스크립트
-- src/db/schema.ts(Drizzle)와 같은 구조입니다. 빈 DB에서 한 번만 실행하세요.

CREATE TABLE IF NOT EXISTS users (
  id                   SERIAL PRIMARY KEY,
  uid                  TEXT NOT NULL UNIQUE,
  email                TEXT NOT NULL UNIQUE,
  nickname             TEXT,
  team                 INTEGER,
  is_admin             BOOLEAN NOT NULL DEFAULT FALSE,
  hide_ranking         BOOLEAN NOT NULL DEFAULT FALSE,
  photo_url            TEXT,
  last_attendance_date TEXT,
  created_at           TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS questions (
  id             SERIAL PRIMARY KEY,
  quiz_date      TEXT NOT NULL,
  category       TEXT NOT NULL DEFAULT '데이터 기초',
  question_text  TEXT NOT NULL,
  option_1       TEXT NOT NULL,
  option_2       TEXT NOT NULL,
  option_3       TEXT NOT NULL,
  option_4       TEXT NOT NULL,
  correct_option INTEGER NOT NULL,
  explanation    TEXT NOT NULL,
  hint           TEXT NOT NULL,
  created_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS answers (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id     INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  selected_option INTEGER NOT NULL,
  is_correct      BOOLEAN NOT NULL,
  attempt_number  INTEGER NOT NULL DEFAULT 1,
  points_awarded  INTEGER NOT NULL DEFAULT 0,
  is_retry        BOOLEAN NOT NULL DEFAULT FALSE,
  answered_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wrong_notes (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id   INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  wrong_count   INTEGER NOT NULL DEFAULT 1,
  resolved      BOOLEAN NOT NULL DEFAULT FALSE,
  last_wrong_at TIMESTAMP NOT NULL DEFAULT NOW(),
  resolved_at   TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS wrong_notes_user_question_idx ON wrong_notes (user_id, question_id);

CREATE TABLE IF NOT EXISTS gallery_posts (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  image_url       TEXT NOT NULL,
  description     TEXT NOT NULL,
  practice_date   TEXT NOT NULL,
  is_teacher_pick BOOLEAN NOT NULL DEFAULT FALSE,
  teacher_pick_at TIMESTAMP,
  created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reactions (
  id         SERIAL PRIMARY KEY,
  post_id    INTEGER NOT NULL REFERENCES gallery_posts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji      TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS reactions_post_user_emoji_idx ON reactions (post_id, user_id, emoji);

CREATE TABLE IF NOT EXISTS board_posts (
  id                  SERIAL PRIMARY KEY,
  user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category            TEXT NOT NULL,
  title               TEXT NOT NULL,
  content             TEXT NOT NULL,
  link_url            TEXT,
  accepted_comment_id INTEGER,
  created_at          TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comments (
  id          SERIAL PRIMARY KEY,
  post_id     INTEGER NOT NULL REFERENCES board_posts(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content     TEXT NOT NULL,
  is_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS points (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount      INTEGER NOT NULL,
  reason      TEXT NOT NULL,
  description TEXT NOT NULL,
  ref_type    TEXT,
  ref_id      TEXT,
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);
