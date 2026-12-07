# 📰 편집국 퀴즈 배틀 SQL (Newsroom Quiz Battle)

> 데이터 분석 수업을 듣는 비전공 학생들을 위한 **신문사 편집국 콘셉트의 누적 복습 웹앱**
> 복습 퀴즈 · 오답 노트 · 실습 갤러리 · 게시판 · 포인트 순위표를 한 곳에서!

| 구분 | 내용 |
|---|---|
| 프론트엔드 | React 19 · Vite · Tailwind CSS · motion |
| 백엔드 | Node.js · Express (`server.ts`) |
| 데이터베이스 | **PostgreSQL** (Cloud SQL) · Drizzle ORM |
| 로그인 | **Firebase Authentication** (Google 로그인) — Firestore는 사용하지 않음 |
| 배포 | Google Cloud Run (AI Studio Publish 또는 직접 배포) |
| 만든 도구 | Google AI Studio Build |
| 배포 주소 | https://newsroom-quiz-sql-558850642236.asia-northeast3.run.app |

---

## 목차

1. [기획의도](#1-기획의도)
2. [요구사항정의서](#2-요구사항정의서)
3. [화면설계서](#3-화면설계서)
4. [데이터베이스설계서](#4-데이터베이스설계서)
5. [API 명세서](#5-api-명세서)
6. [시스템 아키텍처](#6-시스템-아키텍처)
7. [테스트케이스](#7-테스트케이스)
8. [실행 방법](#8-실행-방법)

---

## 1. 기획의도

### 배경 (문제)
- 비전공 수강생은 **매일 새 개념(용어·도구·라이브러리)** 을 배우지만, 며칠만 지나도 앞 내용을 잊어버린다.
- 실습 결과물이 개인 PC에만 남아 **서로의 결과를 보고 배울 기회**가 적다.
- 질문·자료 링크가 메신저에 흩어져 **다시 찾기 어렵다.**

### 해결 (아이디어)
신문사 **편집국**을 콘셉트로, 학생은 "기자", 강사는 "편집국장"이 되어 매일 조금씩 복습하는 웹앱.

| 문제 | 해결 기능 |
|---|---|
| 배운 내용을 잊음 | 날짜별 **누적 복습 퀴즈** + 틀린 문제만 모은 **오답 노트** |
| 결과물 공유가 어려움 | 실습 화면을 올리고 이모지로 응원하는 **실습 갤러리** |
| 질문·자료가 흩어짐 | 공지 / Q&A / 자료 링크함으로 나눈 **게시판** |
| 꾸준히 하기 어려움 | 출석·정답·채택마다 쌓이는 **포인트**와 개인·팀 **순위표** |

### 목표
- 매일 5분 복습 습관 만들기
- 정답은 **서버에서만 채점**해 공정하게 운영 (풀기 전에는 정답·해설이 화면에 오지 않음)
- 강사가 CSV 붙여넣기만으로 문제를 한 번에 등록

---

## 2. 요구사항정의서

### 2-1. 사용자 구분

| 역할 | 설명 | 판별 방법 |
|---|---|---|
| 방문자 | 로그인 전 | 토큰 없음 |
| 기자(학생) | Google 로그인 + 닉네임·팀 설정 완료 | Firebase ID 토큰 |
| 편집국장(관리자) | 강사 | `src/db/users.ts`의 `ADMIN_EMAIL`과 이메일 일치 |

### 2-2. 기능 요구사항

| ID | 기능 | 상세 | 권한 |
|---|---|---|---|
| FR-01 | 1면 미리보기 | 오늘 날짜, 등록된 문제 수, 최신 공지 1건 표시 | 방문자 |
| FR-02 | Google 로그인 | Firebase Auth 팝업 로그인, 서버에서 토큰 검증 후 사용자 자동 생성 | 방문자 |
| FR-03 | 입사(온보딩) | 닉네임(1~20자)·소속 팀(1~5조) 설정, 순위 숨김 선택 | 기자 |
| FR-04 | 출석 체크 | 하루(KST) 1회 **+3점** | 기자 |
| FR-05 | 복습 퀴즈 | 날짜별 4지선다 문제 풀이, 힌트 보기 | 기자 |
| FR-06 | 서버 채점 | 첫 시도 정답 **+5점**, 재도전 정답 **+2점** (문제당 1회만) | 기자 |
| FR-07 | 오답 노트 | 틀린 문제 자동 저장(틀린 횟수), 맞히면 '해결' 처리 | 기자 |
| FR-08 | 실습 갤러리 | 이미지 링크·제목·설명·실습 날짜로 게시, 하루 첫 게시 **+5점** | 기자 |
| FR-09 | 이모지 반응 | 👍🔥💡👏 토글, 다른 사람에게 받으면 작성자 **+1점** | 기자 |
| FR-10 | 편집국장 픽 | 관리자가 우수 실습 선정 → 작성자 **+10점** | 관리자 |
| FR-11 | 게시판 | 공지(관리자만) / Q&A / 자료 링크함, 글·댓글 작성·수정·삭제 | 기자 |
| FR-12 | 답변 채택 | Q&A 작성자가 댓글 채택 → 댓글 작성자 **+5점** | 기자 |
| FR-13 | 순위표 | 개인 TOP 10(숨김 설정자 제외) + 1~5조 팀 순위 + 내 순위 | 기자 |
| FR-14 | 문제 일괄 등록 | CSV 붙여넣기(9열 또는 10열) | 관리자 |
| FR-15 | 문제 삭제 | 문제 삭제 시 관련 풀이·오답 함께 삭제 | 관리자 |
| FR-16 | 통계·내보내기 | 학생별/문제별 통계, CSV 다운로드, 전체 JSON 백업 | 관리자 |

### 2-3. 비기능 요구사항

| ID | 항목 | 내용 |
|---|---|---|
| NFR-01 | 보안 | 정답(`correct_option`)·해설은 맞히기 전까지 API 응답에서 `null`, 채점은 서버에서만 |
| NFR-02 | 인증 | 모든 개인 API는 `Authorization: Bearer <Firebase ID 토큰>` 필수 |
| NFR-03 | 입력 검증 | 길이 제한, URL은 http/https만 허용, 숫자 ID 검증 |
| NFR-04 | 중복 방지 | 포인트는 `ref_type + ref_id` 기준 1회만 적립 |
| NFR-05 | 시간대 | 날짜 기준은 한국시간(KST) |
| NFR-06 | 반응형 | 모바일에서도 메뉴·카드가 깨지지 않음 |
| NFR-07 | 비용 | Cloud Run 요청 기반 과금, Cloud SQL은 사용하지 않을 때 자동 정지 |

---

## 3. 화면설계서

### 3-1. 화면 목록

| ID | 화면 | 컴포넌트 | 접근 |
|---|---|---|---|
| SC-01 | 1면(랜딩) | `LandingFrontPage.tsx` | 방문자 |
| SC-02 | 입사 모달 | `OnboardingModal.tsx` | 첫 로그인 |
| SC-03 | 상단 메뉴 | `Header.tsx` | 로그인 후 |
| SC-04 | 복습 퀴즈 | `QuizView.tsx` | 기자 |
| SC-05 | 오답 노트 | `WrongNotesView.tsx` | 기자 |
| SC-06 | 실습 갤러리 | `GalleryView.tsx` | 기자 |
| SC-07 | 게시판 | `BoardView.tsx` | 기자 |
| SC-08 | 순위표 | `RankingsView.tsx` | 기자 |
| SC-09 | 편집국장실 | `AdminView.tsx` | 관리자 |

### 3-2. 화면 흐름

```mermaid
flowchart LR
  A[SC-01 1면] -->|Google 로그인| B{닉네임·팀<br/>있나요?}
  B -- 없음 --> C[SC-02 입사 모달]
  C --> D[SC-04 복습 퀴즈]
  B -- 있음 --> D
  D <--> E[SC-05 오답 노트]
  D <--> F[SC-06 실습 갤러리]
  D <--> G[SC-07 게시판]
  D <--> H[SC-08 순위표]
  D -. 관리자만 .-> I[SC-09 편집국장실]
```

### 3-3. 화면 구성 (와이어프레임)

```
┌──────────────────────────────────────────────────────────┐
│ 📰 편집국 퀴즈 배틀  [복습퀴즈][오답노트][갤러리][게시판][순위표][편집국장실*] 👤 │  ← SC-03
├──────────────────────────────────────────────────────────┤
│  SC-04 복습 퀴즈                                          │
│  날짜 선택 [2026-12-07 ▼]   ✅ 출석 체크(+3)               │
│  ┌────────────────────────────────────────────┐          │
│  │ Q1. 판다스에서 결측치를 확인하는 함수는?      [데이터 기초] │
│  │  ① dropna()  ② isnull()  ③ fillna()  ④ head()       │
│  │  [💡 힌트]                         [제출하기]         │
│  └────────────────────────────────────────────┘          │
│  결과: 정답! +5점 / 오답 → 오답 노트에 저장됨               │
└──────────────────────────────────────────────────────────┘
```

| 화면 | 주요 요소 |
|---|---|
| SC-01 1면 | 신문 1면 스타일 헤드라인, 오늘 날짜, 문제 수, 최신 공지, Google 로그인 버튼 |
| SC-02 입사 모달 | 닉네임 입력, 1~5조 선택 버튼, 순위 숨김 체크, "입사하기" |
| SC-05 오답 노트 | 틀린 문제 카드(틀린 횟수), 다시 풀기, '해결한 문제 보기' 토글 |
| SC-06 실습 갤러리 | 카드 피드(이미지·제목·설명·날짜), 이모지 4종, 편집국장 픽 배지, 글쓰기 |
| SC-07 게시판 | 탭(공지/Q&A/자료), 글 목록, 상세 + 댓글, 채택 버튼 |
| SC-08 순위표 | 내 점수·순위, 개인 TOP 10, 팀 순위 막대, 최근 포인트 내역 |
| SC-09 편집국장실 | CSV 붙여넣기 등록, 문제 목록·삭제, 학생/문제 통계, CSV·JSON 내보내기 |

---

## 4. 데이터베이스설계서

PostgreSQL · Drizzle ORM (`src/db/schema.ts`) · 테이블 9개 · 바로 실행할 수 있는 SQL은 [`db/schema.sql`](db/schema.sql)

### 4-1. ERD

```mermaid
erDiagram
  users ||--o{ questions : "출제(created_by)"
  users ||--o{ answers : 풀이
  questions ||--o{ answers : "제출"
  users ||--o{ wrong_notes : 오답
  questions ||--o{ wrong_notes : "오답 문제"
  users ||--o{ gallery_posts : 게시
  gallery_posts ||--o{ reactions : 반응
  users ||--o{ reactions : "반응한 사람"
  users ||--o{ board_posts : 작성
  board_posts ||--o{ comments : 댓글
  users ||--o{ comments : "댓글 작성"
  users ||--o{ points : 적립

  users {
    serial id PK
    text uid UK "Firebase UID"
    text email UK
    text nickname
    int team "1~5조"
    bool is_admin
    bool hide_ranking
    text photo_url
    text last_attendance_date "YYYY-MM-DD"
    timestamp created_at
  }
  questions {
    serial id PK
    text quiz_date
    text category
    text question_text
    text option_1
    text option_2
    text option_3
    text option_4
    int correct_option "1~4"
    text explanation
    text hint
    int created_by FK
    timestamp created_at
  }
  answers {
    serial id PK
    int user_id FK
    int question_id FK
    int selected_option
    bool is_correct
    int attempt_number
    int points_awarded
    bool is_retry
    timestamp answered_at
  }
  wrong_notes {
    serial id PK
    int user_id FK
    int question_id FK
    int wrong_count
    bool resolved
    timestamp last_wrong_at
    timestamp resolved_at
  }
  gallery_posts {
    serial id PK
    int user_id FK
    text title
    text image_url
    text description
    text practice_date
    bool is_teacher_pick
    timestamp teacher_pick_at
    timestamp created_at
    timestamp updated_at
  }
  reactions {
    serial id PK
    int post_id FK
    int user_id FK
    text emoji
    timestamp created_at
  }
  board_posts {
    serial id PK
    int user_id FK
    text category "notice/qna/resource"
    text title
    text content
    text link_url
    int accepted_comment_id
    timestamp created_at
    timestamp updated_at
  }
  comments {
    serial id PK
    int post_id FK
    int user_id FK
    text content
    bool is_accepted
    timestamp created_at
    timestamp updated_at
  }
  points {
    serial id PK
    int user_id FK
    int amount
    text reason
    text description
    text ref_type
    text ref_id
    timestamp created_at
  }
```

### 4-2. 테이블 정의

| 테이블 | 설명 | 주요 제약 |
|---|---|---|
| `users` | 사용자(기자·편집국장) | `uid`, `email` UNIQUE |
| `questions` | 복습 퀴즈 문제 | `created_by` → users (삭제 시 NULL) |
| `answers` | 제출 답안 기록 | user·question 삭제 시 함께 삭제(CASCADE) |
| `wrong_notes` | 오답 노트 | (`user_id`, `question_id`) UNIQUE |
| `gallery_posts` | 실습 갤러리 글 | user 삭제 시 CASCADE |
| `reactions` | 이모지 반응 | (`post_id`, `user_id`, `emoji`) UNIQUE |
| `board_posts` | 게시판 글 | `category` ∈ notice / qna / resource |
| `comments` | 게시판 댓글 | post 삭제 시 CASCADE |
| `points` | 포인트 원장 | `ref_type + ref_id`로 중복 적립 방지 |

### 4-3. 포인트 규칙 (`points.reason`)

| reason | 점수 | 조건 |
|---|---|---|
| `attendance` | +3 | 하루 1회 출석 |
| `quiz_first_correct` | +5 | 문제를 첫 시도에 맞힘 |
| `quiz_retry_correct` | +2 | 재도전으로 맞힘 |
| `gallery_post` | +5 | 그날 첫 실습 갤러리 게시 |
| `reaction_received` | +1 | 다른 사람이 내 글에 이모지 반응 |
| `teacher_pick` | +10 | 편집국장 픽 선정 |
| `qna_accepted` | +5 | 내 댓글이 Q&A 답변으로 채택 |

---

## 5. API 명세서

- 기본 주소: `{APP_URL}/api`
- 인증: 🔓 공개 · 🔑 로그인 · 📝 로그인 + 온보딩 완료 · 👑 관리자
- 헤더: `Authorization: Bearer <Firebase ID Token>`, `Content-Type: application/json`
- 오류 응답: `{ "error": "메시지" }` (400 잘못된 입력 · 401 로그인 필요 · 403 권한 없음 · 404 없음 · 500 서버 오류)

### 5-1. 공통·회원

| 메서드 | 경로 | 권한 | 요청 | 응답(요약) |
|---|---|---|---|---|
| GET | `/public/frontpage` | 🔓 | – | `today`, `questionCount`, `latestNotice` |
| GET | `/me` | 🔑 | – | 내 정보 + `totalPoints`, `recentPoints` |
| PUT | `/me/profile` | 🔑 | `{ nickname?, team?, hideRanking? }` | 수정된 프로필 |
| POST | `/attendance` | 📝 | – | 출석 결과(적립 여부) |

### 5-2. 퀴즈·오답

| 메서드 | 경로 | 권한 | 요청 | 응답(요약) |
|---|---|---|---|---|
| GET | `/questions?date=YYYY-MM-DD` | 📝 | 쿼리 `date`(선택) | 날짜별 문제 + 내 풀이 상태 (맞히기 전 정답·해설은 null) |
| GET | `/questions/:id/hint` | 📝 | – | 힌트 |
| POST | `/questions/:id/answer` | 📝 | `{ selectedOption: 1~4, isRetry? }` | `isCorrect`, 해설, `pointsAwarded`, `attemptNumber` |
| GET | `/wrong-notes?includeResolved=true` | 📝 | 쿼리(선택) | `{ notes: [...] }` |

### 5-3. 실습 갤러리

| 메서드 | 경로 | 권한 | 요청 | 응답(요약) |
|---|---|---|---|---|
| GET | `/gallery` | 📝 | – | 게시물 피드 + 반응 수 |
| POST | `/gallery` | 📝 | `{ title(2~100), imageUrl(http/https), description(2~1000), practiceDate }` | 생성된 글, `pointsAwarded` |
| PUT | `/gallery/:id` | 📝 | 위와 동일(본인 또는 관리자) | 수정된 글 |
| DELETE | `/gallery/:id` | 📝 | – (본인 또는 관리자) | 삭제 결과 |
| POST | `/gallery/:id/reactions` | 📝 | `{ emoji: 👍/🔥/💡/👏 }` | `{ postId, emoji, active }` |
| POST | `/gallery/:id/teacher-pick` | 👑 | – | `{ post, pointsAwarded }` |

### 5-4. 게시판·댓글

| 메서드 | 경로 | 권한 | 요청 | 응답(요약) |
|---|---|---|---|---|
| GET | `/board` | 📝 | – | 글 목록 + 댓글 |
| POST | `/board` | 📝 | `{ category, title(2~150), content(2~5000), linkUrl? }` (공지는 관리자만) | 생성된 글 |
| PUT | `/board/:id` | 📝 | 위와 동일(본인 또는 관리자) | 수정된 글 |
| DELETE | `/board/:id` | 📝 | – | 삭제 결과 |
| POST | `/board/:id/comments` | 📝 | `{ content(1~2000) }` | 생성된 댓글 |
| PUT | `/comments/:id` | 📝 | `{ content }` | 수정된 댓글 |
| DELETE | `/comments/:id` | 📝 | – | 삭제 결과 |
| POST | `/board/:postId/comments/:commentId/accept` | 📝 | – (Q&A 작성자 또는 관리자) | `{ postId, acceptedCommentId, pointsAwarded }` |

### 5-5. 순위·관리자

| 메서드 | 경로 | 권한 | 요청 | 응답(요약) |
|---|---|---|---|---|
| GET | `/rankings` | 📝 | – | `top10`, 팀 순위, 내 순위 |
| GET | `/admin/questions` | 👑 | – | 전체 문제(정답 포함) |
| POST | `/admin/questions/bulk-csv` | 👑 | `{ csvText, defaultCategory? }` | 등록 수, 행별 오류 |
| DELETE | `/admin/questions/:id` | 👑 | – | 삭제 결과 |
| GET | `/admin/stats` | 👑 | – | 학생별·문제별 통계 |
| GET | `/admin/export/csv?type=students\|questions` | 👑 | 쿼리 | CSV 파일 |
| GET | `/admin/backup` | 👑 | – | 전체 데이터 JSON 파일 |

**CSV 형식 (문제 일괄 등록)**
```
날짜,카테고리,문제,보기1,보기2,보기3,보기4,정답,해설,힌트      ← 10열
날짜,문제,보기1,보기2,보기3,보기4,정답,해설,힌트              ← 9열 (카테고리는 기본값)
2026-12-07,판다스,결측치를 확인하는 함수는?,dropna(),isnull(),fillna(),head(),2,isnull()은 결측치를 True로 표시,is로 시작해요
```

---

## 6. 시스템 아키텍처

```mermaid
flowchart LR
  U[👩‍🎓 학생 브라우저<br/>React + Vite] -- "① Google 로그인" --> FA[Firebase Authentication]
  FA -- "② ID 토큰" --> U
  U -- "③ /api 요청 + Bearer 토큰" --> CR

  subgraph GCP[Google Cloud 프로젝트]
    CR[Cloud Run<br/>Express server.ts<br/>+ 빌드된 React dist] -- "④ 토큰 검증<br/>firebase-admin" --> FA
    CR -- "⑤ SQL 질의<br/>Drizzle + pg" --> SQL[(Cloud SQL<br/>PostgreSQL)]
    CR -. 선택 .-> GEM[Gemini API]
  end
```

| 구성 요소 | 역할 | 비고 |
|---|---|---|
| React + Vite | 화면(SPA) | 운영 시 `vite build` → `dist/`를 Express가 서빙 |
| Express (`server.ts`) | REST API, 채점, 포인트 계산 | 포트 `PORT`(기본 3000) |
| Firebase Authentication | Google 로그인, ID 토큰 발급·검증 | `firebase-applet-config.json` |
| Cloud SQL (PostgreSQL) | 모든 데이터 저장 | 접속 정보는 환경 변수 |
| Cloud Run | 컨테이너 실행·HTTPS 주소 제공 | 요청이 없으면 0대로 줄어듦 |

**요청 흐름 예시 – 퀴즈 제출**
1. 학생이 보기 선택 → `POST /api/questions/12/answer`
2. 서버가 토큰 검증 → DB에서 정답 조회 후 비교
3. `answers` 기록, 오답이면 `wrong_notes` 갱신, 정답이면 `points` 적립(중복 방지)
4. 결과(정답 여부·해설·점수) 응답

---

## 7. 테스트케이스

| ID | 구분 | 시나리오 | 입력/조건 | 기대 결과 |
|---|---|---|---|---|
| TC-01 | 인증 | 토큰 없이 개인 API 호출 | `GET /api/me` (헤더 없음) | 401 "로그인이 필요합니다." |
| TC-02 | 인증 | 만료/위조 토큰 | 잘못된 Bearer 토큰 | 401 |
| TC-03 | 온보딩 | 닉네임·팀 없이 퀴즈 조회 | 첫 로그인 직후 `GET /api/questions` | 400 "먼저 닉네임과 소속 팀…" |
| TC-04 | 온보딩 | 팀 번호 범위 밖 | `team: 6` | 400 |
| TC-05 | 온보딩 | 닉네임 21자 | `nickname` 21자 | 400 |
| TC-06 | 출석 | 하루 2번 출석 | 같은 날 `POST /attendance` 2회 | 첫 번째만 +3점 |
| TC-07 | 퀴즈 | 정답 노출 여부 | 안 푼 문제 `GET /api/questions` | `correctOption`·해설이 `null` |
| TC-08 | 퀴즈 | 첫 시도 정답 | 정답 보기 제출 | `isCorrect: true`, +5점 |
| TC-09 | 퀴즈 | 오답 후 재도전 정답 | 오답 → 정답 | 오답 노트 저장 → 정답 시 +2점, 노트 '해결' |
| TC-10 | 퀴즈 | 이미 맞힌 문제 다시 정답 | 같은 문제 정답 재제출 | 포인트 추가 없음 |
| TC-11 | 퀴즈 | 보기 범위 밖 | `selectedOption: 5` | 400 |
| TC-12 | 갤러리 | 위험한 링크 | `imageUrl: javascript:alert(1)` | 400 (http/https만 허용) |
| TC-13 | 갤러리 | 하루 두 번 게시 | 같은 날 2회 게시 | 첫 글만 +5점 |
| TC-14 | 갤러리 | 내 글에 내가 반응 | 본인 글 👍 | 반응은 되지만 포인트 없음 |
| TC-15 | 갤러리 | 반응 토글 | 같은 이모지 2번 | `active` true → false |
| TC-16 | 권한 | 학생이 편집국장 픽 | 학생 토큰으로 teacher-pick | 403 |
| TC-17 | 게시판 | 학생이 공지 작성 | `category: notice` | 403 |
| TC-18 | 게시판 | Q&A 채택 | 작성자가 댓글 채택 | 댓글 작성자 +5점, 재채택 시 중복 없음 |
| TC-19 | 순위 | 순위 숨김 | `hideRanking: true` | 개인 TOP 10에서 제외, 팀 점수에는 포함 |
| TC-20 | 관리자 | CSV 일괄 등록 | 헤더 포함 10열 3행 | 3문제 등록, 헤더 자동 건너뜀 |
| TC-21 | 관리자 | CSV 잘못된 정답 | 정답 칸 `7` | 해당 행 오류 메시지, 나머지는 등록 |
| TC-22 | 관리자 | 백업 다운로드 | `GET /admin/backup` | `newsroom-quiz-backup-YYYY-MM-DD.json` |
| TC-23 | 배포 | 새로고침 | `/` 외 경로 새로고침 | `index.html` 반환(SPA) |
| TC-24 | DB | DB 연결 실패 | 잘못된 `SQL_HOST` | 500 + 서버 로그에 오류 |

---

## 8. 실행 방법

### 8-1. 환경 변수 (`.env`)

| 변수 | 설명 |
|---|---|
| `SQL_HOST` | PostgreSQL 주소 (Cloud Run에서는 `/cloudsql/프로젝트:리전:인스턴스`) |
| `SQL_USER` / `SQL_PASSWORD` | 앱이 사용할 DB 계정 |
| `SQL_DB_NAME` | 데이터베이스 이름 |
| `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD` | 테이블 생성(drizzle-kit)용 계정 |
| `GEMINI_API_KEY` | Gemini API 키 (선택) |
| `APP_URL` | 배포된 주소 |
| `PORT` | 서버 포트 (기본 3000, Cloud Run은 자동 지정) |

> ⚠️ `.env`는 GitHub에 올리지 마세요. 비밀번호는 Cloud Run 환경 변수나 Secret Manager에 넣습니다.

### 8-2. 로컬 실행

```bash
npm install
psql -h <SQL_HOST> -U <SQL_USER> -d <SQL_DB_NAME> -f db/schema.sql   # 테이블 생성
# 또는 npx drizzle-kit push --config src/db/drizzle.config.ts
npm run dev                                             # http://localhost:3000
```

### 8-3. 배포 (Cloud Run + Cloud SQL) — 실제 사용한 명령

Cloud Shell(GCP 콘솔 오른쪽 위 `>_`)에서 실행했습니다.

```bash
# ① Cloud SQL (서울, 최소 사양)
gcloud sql instances create newsroom-quiz-db --database-version=POSTGRES_16 \
  --edition=ENTERPRISE --tier=db-f1-micro --region=asia-northeast3 --storage-size=10 --no-backup

# ② DB · 앱 계정 · 비밀번호(무작위 생성 → Secret Manager 보관, 화면에 표시 안 함)
gcloud sql databases create newsroom --instance=newsroom-quiz-db
PW=$(openssl rand -base64 30 | tr -dc 'A-Za-z0-9' | head -c 24)
gcloud sql users create newsroom_app --instance=newsroom-quiz-db --password="$PW"
printf %s "$PW" | gcloud secrets create newsroom-sql-password --data-file=-

# ③ 테이블 생성 (Cloud SQL Proxy로 접속)
cloud-sql-proxy 프로젝트ID:asia-northeast3:newsroom-quiz-db --port 5433 &
PGPASSWORD=$(gcloud secrets versions access latest --secret=newsroom-sql-password) \
  psql -h 127.0.0.1 -p 5433 -U newsroom_app -d newsroom -f db/schema.sql

# ④ 실행 계정 권한: Cloud SQL 접속 + 비밀 읽기
#    roles/cloudsql.client, roles/secretmanager.secretAccessor

# ⑤ Cloud Run 배포 (소스 → 자동 빌드)
C=프로젝트ID:asia-northeast3:newsroom-quiz-db
gcloud run deploy newsroom-quiz-sql --source . --region asia-northeast3 \
  --allow-unauthenticated --max-instances 1 --add-cloudsql-instances $C \
  --set-env-vars NODE_ENV=production,SQL_HOST=/cloudsql/$C,SQL_USER=newsroom_app,SQL_DB_NAME=newsroom \
  --set-secrets SQL_PASSWORD=newsroom-sql-password:latest
```

⑥ Firebase 콘솔 → Authentication → 설정 → **승인된 도메인**에 Cloud Run 주소(`…run.app`)를 추가해야 Google 로그인이 됩니다.

> 💰 비용: Cloud SQL `db-f1-micro`는 켜져 있는 동안 계속 과금됩니다. 수업이 끝나면
> `gcloud sql instances delete newsroom-quiz-db` 로 삭제하세요.

> 관리자 계정은 `src/db/users.ts`의 `ADMIN_EMAIL`에서 바꿀 수 있습니다.
