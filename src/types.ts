export type NavTab = 'quiz' | 'wrong' | 'gallery' | 'board' | 'rankings' | 'admin';

export interface UserProfile {
  id: number;
  email: string;
  nickname: string | null;
  team: number | null;
  isAdmin: boolean;
  hideRanking: boolean;
  photoUrl: string | null;
  lastAttendanceDate: string | null;
  attendedToday: boolean;
  needsOnboarding: boolean;
}

export interface PointRecord {
  id: number;
  userId: number;
  amount: number;
  reason: string;
  description: string;
  refType: string | null;
  refId: string | null;
  createdAt: string;
}

export interface QuizDateSummary {
  quizDate: string;
  total: number;
  solved: number;
}

export interface QuizQuestionItem {
  id: number;
  quizDate: string;
  category: string;
  questionText: string;
  options: [string, string, string, string];
  status: 'unanswered' | 'wrong' | 'solved';
  attemptCount: number;
  lastSelectedOption: number | null;
  pointsEarned: number;
  correctOption: number | null;
  explanation: string | null;
}

export interface QuizOverviewResponse {
  dates: QuizDateSummary[];
  activeDate: string | null;
  questions: QuizQuestionItem[];
  totalQuestions: number;
  totalSolved: number;
}

export interface GradeAnswerResponse {
  questionId: number;
  selectedOption: number;
  isCorrect: boolean;
  attemptNumber: number;
  pointsAwarded: number;
  alreadySolvedBefore: boolean;
  totalPoints: number;
  correctOption: number | null;
  explanation: string | null;
  hint: string | null;
}

export interface WrongNoteItem {
  noteId: number;
  questionId: number;
  wrongCount: number;
  resolved: boolean;
  lastWrongAt: string;
  resolvedAt: string | null;
  quizDate: string;
  category: string;
  questionText: string;
  options: [string, string, string, string];
  correctOption: number | null;
  explanation: string | null;
}

export interface GalleryPostItem {
  id: number;
  userId: number;
  title: string;
  imageUrl: string;
  description: string;
  practiceDate: string;
  isTeacherPick: boolean;
  teacherPickAt: string | null;
  createdAt: string;
  updatedAt: string;
  authorNickname: string;
  authorTeam: number | null;
  authorIsAdmin: boolean;
  emojiCounts: Record<string, number>;
  myEmojis: string[];
  totalReactions: number;
  isMine: boolean;
}

export interface CommentItem {
  id: number;
  postId: number;
  userId: number;
  content: string;
  isAccepted: boolean;
  createdAt: string;
  updatedAt: string;
  authorNickname: string;
  authorTeam: number | null;
  authorIsAdmin: boolean;
  isMine: boolean;
}

export interface BoardPostItem {
  id: number;
  userId: number;
  category: 'notice' | 'qna' | 'resource';
  title: string;
  content: string;
  linkUrl: string | null;
  acceptedCommentId: number | null;
  createdAt: string;
  updatedAt: string;
  authorNickname: string;
  authorTeam: number | null;
  authorIsAdmin: boolean;
  isMine: boolean;
  comments: CommentItem[];
}

export interface RankingsResponse {
  top10: Array<{
    rank: number;
    userId: number;
    nickname: string;
    team: number;
    totalPoints: number;
    isMe: boolean;
  }>;
  myStanding: {
    userId: number;
    nickname: string | null;
    team: number | null;
    isAdmin: boolean;
    hideRanking: boolean;
    totalPoints: number;
    rank: number | null;
    totalParticipants: number;
  } | null;
  teamRankings: Array<{
    rank: number;
    team: number;
    totalPoints: number;
    memberCount: number;
    averagePoints: number;
  }>;
}

export interface AdminStatsResponse {
  studentStats: Array<{
    userId: number;
    nickname: string;
    email: string;
    team: number | null;
    hideRanking: boolean;
    lastAttendanceDate: string | null;
    totalPoints: number;
    attemptedQuestions: number;
    solvedQuestions: number;
    totalAttempts: number;
    correctAttempts: number;
    accuracyRate: number;
  }>;
  questionStats: Array<{
    questionId: number;
    quizDate: string;
    category: string;
    questionText: string;
    correctOption: number;
    totalAttempts: number;
    correctAttempts: number;
    accuracyRate: number;
    firstTryRate: number;
  }>;
  summary: {
    totalStudents: number;
    totalQuestions: number;
    totalAnswers: number;
    overallAccuracy: number;
  };
}

export interface AdminQuestionRow {
  id: number;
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
  createdAt: string;
}
