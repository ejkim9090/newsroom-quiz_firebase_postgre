import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, HelpCircle, Lightbulb, RefreshCw, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { GradeAnswerResponse, QuizOverviewResponse, QuizQuestionItem } from '../types';

export const QuizView: React.FC<{ onGoToWrongNotes: () => void }> = ({ onGoToWrongNotes }) => {
  const { profile, totalPoints, today, checkInAttendance, setTotalPoints, notify } = useAuth();
  const [overview, setOverview] = useState<QuizOverviewResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  // Per-question UI state
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>({});
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [hints, setHints] = useState<Record<number, string>>({});
  const [loadingHintId, setLoadingHintId] = useState<number | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Record<number, GradeAnswerResponse>>({});

  const loadQuestions = useCallback(async (date?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = date ? `?date=${encodeURIComponent(date)}` : '';
      const data = await apiFetch<QuizOverviewResponse>(`/api/questions${qs}`);
      setOverview(data);
      if (data.activeDate) {
        setSelectedDate(data.activeDate);
      }
    } catch (err: any) {
      setError(err.message || '퀴즈를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuestions(selectedDate);
  }, [loadQuestions, selectedDate]);

  const handleAttendance = async () => {
    setCheckingIn(true);
    try {
      await checkInAttendance();
    } catch (err: any) {
      notify(err.message || '출석 체크에 실패했습니다.', 'error');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleLoadHint = async (questionId: number) => {
    if (hints[questionId]) return;
    setLoadingHintId(questionId);
    try {
      const data = await apiFetch<{ id: number; hint: string }>(`/api/questions/${questionId}/hint`);
      setHints((prev) => ({ ...prev, [questionId]: data.hint }));
    } catch (err: any) {
      notify(err.message || '힌트를 불러오지 못했습니다.', 'error');
    } finally {
      setLoadingHintId(null);
    }
  };

  const handleSubmitAnswer = async (question: QuizQuestionItem) => {
    const choice = selectedOptions[question.id];
    if (!choice) {
      notify('먼저 보기 1~4번 중 하나를 골라 주세요.', 'info');
      return;
    }

    setSubmittingId(question.id);
    try {
      const res = await apiFetch<GradeAnswerResponse>(`/api/questions/${question.id}/answer`, {
        method: 'POST',
        body: JSON.stringify({ selectedOption: choice, isRetry: question.attemptCount > 0 }),
      });

      setFeedbackMap((prev) => ({ ...prev, [question.id]: res }));
      setTotalPoints(res.totalPoints);

      if (res.isCorrect) {
        if (res.pointsAwarded > 0) {
          notify(`정답입니다! +${res.pointsAwarded}점이 적립되었습니다.`, 'success');
        } else {
          notify('정답입니다! 복습을 완료했습니다.', 'success');
        }
        // Refresh question overview so dates & solved progress update cleanly
        await loadQuestions(selectedDate);
      } else {
        notify('아쉬워요! 힌트를 확인하거나 오답 노트에서 다시 도전해 보세요.', 'info');
        if (res.hint) {
          setHints((prev) => ({ ...prev, [question.id]: res.hint! }));
        }
        await loadQuestions(selectedDate);
      }
    } catch (err: any) {
      notify(err.message || '채점 중 오류가 발생했습니다.', 'error');
    } finally {
      setSubmittingId(null);
    }
  };

  const progressPercent =
    overview && overview.totalQuestions > 0
      ? Math.round((overview.totalSolved / overview.totalQuestions) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Front-page Masthead Utility Strip */}
      <section className="newsroom-double-rule py-5 bg-white px-5 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#78716C] mb-1.5">
              <span className="font-mono tabular-nums">{today || '오늘'}</span>
              <span aria-hidden="true">·</span>
              <span>{profile?.team ? `${profile.team}조` : '팀 미배정'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1B365D] font-mono tabular-nums">
                내 누적 포인트 {totalPoints}점
              </span>
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-black text-[#1A1918]">
              오늘의 누적 복습 퀴즈
            </h1>
            <p className="text-sm text-[#57534E] mt-1">
              첫 시도 정답 +5점 · 오답 재도전 정답 +2점 · 채점은 서버에서 안전하게 진행됩니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleAttendance}
              disabled={checkingIn || profile?.attendedToday}
              className={`px-4 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                profile?.attendedToday
                  ? 'bg-[#F3EFE6] text-[#166534] border border-[#D6D0C4] cursor-default'
                  : 'bg-[#1B365D] text-white hover:bg-[#142947]'
              }`}
            >
              {profile?.attendedToday
                ? '오늘 출석 완료 (+3점)'
                : checkingIn
                  ? '출석 처리 중...'
                  : '오늘 출석 도장 찍기 (+3점)'}
            </button>
          </div>
        </div>

        {/* Overall Progress Bar */}
        {overview && (
          <div className="mt-5 pt-4 border-t border-[#E2DDD3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1">
              <span className="text-xs font-medium text-[#57534E] whitespace-nowrap">
                전체 복습 진도
              </span>
              <div className="flex-1 h-2 bg-[#EBE6DC] overflow-hidden max-w-md">
                <div
                  className="h-full bg-[#1B365D] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-xs font-mono tabular-nums font-semibold text-[#1A1918] whitespace-nowrap">
                {overview.totalSolved} / {overview.totalQuestions} ({progressPercent}%)
              </span>
            </div>
            <button
              type="button"
              onClick={onGoToWrongNotes}
              className="text-xs font-semibold text-[#1B365D] hover:underline self-start sm:self-auto cursor-pointer"
            >
              틀린 문제만 오답 노트에서 풀기 →
            </button>
          </div>
        )}
      </section>

      {/* Date Selector Bar */}
      {overview && overview.dates.length > 0 && (
        <section aria-label="날짜별 문제 선택">
          <div className="flex items-center gap-2 text-xs text-[#78716C] mb-2.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>날짜별 발행 호수 선택</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {overview.dates.map((d) => {
              const active = d.quizDate === overview.activeDate;
              const allDone = d.total > 0 && d.solved === d.total;
              return (
                <button
                  key={d.quizDate}
                  type="button"
                  onClick={() => setSelectedDate(d.quizDate)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-mono tabular-nums rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1A1918] text-white border-[#1A1918] font-semibold'
                      : 'bg-white text-[#1A1918] border-[#D6D0C4] hover:border-[#1A1918]'
                  }`}
                >
                  {d.quizDate} ({d.solved}/{d.total}
                  {allDone ? ' 완료' : ''})
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-white border border-[#B91C1C] p-5 flex items-center justify-between gap-4">
          <p className="text-sm text-[#B91C1C]">{error}</p>
          <button
            type="button"
            onClick={() => loadQuestions(selectedDate)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#1A1918] rounded cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            다시 불러오기
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && !overview && (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-[#E2DDD3] p-6 animate-pulse">
              <div className="h-3 w-32 bg-[#EBE6DC] mb-3" />
              <div className="h-5 w-3/4 bg-[#EBE6DC] mb-5" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="h-11 bg-[#F3EFE6]" />
                <div className="h-11 bg-[#F3EFE6]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && overview && overview.questions.length === 0 && (
        <div className="bg-white border border-[#E2DDD3] p-10 text-center">
          <p className="font-editorial text-lg font-bold text-[#1A1918] mb-1">
            등록된 복습 문제가 아직 없습니다
          </p>
          <p className="text-sm text-[#57534E]">
            편집국장이 새 문제를 등록하면 이곳에 날짜별로 표시됩니다.
          </p>
        </div>
      )}

      {/* Questions List */}
      {overview && overview.questions.length > 0 && (
        <div className="space-y-6">
          {overview.questions.map((q, index) => {
            const isSolved = q.status === 'solved';
            const feedback = feedbackMap[q.id];
            const currentSelection =
              selectedOptions[q.id] ?? (isSolved ? q.correctOption ?? undefined : undefined);
            const hintText = hints[q.id];

            return (
              <article key={q.id} className="bg-white border border-[#E2DDD3] p-5 sm:p-7">
                {/* Clean unboxed metadata header */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#78716C] pb-3 mb-4 border-b border-[#EFECE6]">
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums font-semibold text-[#1A1918]">
                      제 {index + 1}문항
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{q.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{q.quizDate}</span>
                  </div>
                  <div className="flex items-center gap-2 font-medium">
                    {isSolved ? (
                      <span className="inline-flex items-center gap-1 text-[#166534]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        정답 완료 (+{q.pointsEarned}점)
                      </span>
                    ) : q.status === 'wrong' ? (
                      <span className="inline-flex items-center gap-1 text-[#B91C1C]">
                        <XCircle className="w-3.5 h-3.5" />
                        오답 기록 ({q.attemptCount}회 시도 · 재도전 정답 +2점)
                      </span>
                    ) : (
                      <span className="text-[#1B365D]">미풀이 · 첫 정답 +5점</span>
                    )}
                  </div>
                </div>

                {/* Serif Question Headline */}
                <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#1A1918] leading-snug mb-5">
                  {q.questionText}
                </h2>

                {/* 4 Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                  {q.options.map((optText, idx) => {
                    const optNum = idx + 1;
                    const isPicked = currentSelection === optNum;
                    const isKnownCorrect = isSolved && q.correctOption === optNum;

                    let stateClass =
                      'bg-[#F9F7F2] border-[#D6D0C4] text-[#1A1918] hover:border-[#1A1918]';
                    if (isKnownCorrect) {
                      stateClass = 'bg-[#F0FDF4] border-[#166534] text-[#166534] font-semibold';
                    } else if (isPicked) {
                      stateClass = 'bg-[#1B365D] border-[#1B365D] text-white font-semibold';
                    }

                    return (
                      <button
                        key={optNum}
                        type="button"
                        disabled={isSolved || submittingId === q.id}
                        onClick={() =>
                          setSelectedOptions((prev) => ({ ...prev, [q.id]: optNum }))
                        }
                        className={`flex items-start gap-3 text-left p-3.5 rounded border transition-colors min-h-[48px] ${stateClass} ${
                          isSolved ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      >
                        <span className="font-mono tabular-nums text-xs mt-0.5 shrink-0 opacity-80">
                          {optNum}.
                        </span>
                        <span className="text-sm leading-snug">{optText}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Hint Drawer */}
                {hintText && (
                  <div className="mb-4 p-4 bg-[#F9F7F2] border border-[#D6D0C4] text-sm text-[#44403C] flex items-start gap-2.5">
                    <Lightbulb className="w-4 h-4 text-[#9A3412] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#1A1918] mr-1.5">힌트</span>
                      <span>{hintText}</span>
                    </div>
                  </div>
                )}

                {/* Wrong attempt feedback (no correct answer leaked!) */}
                {!isSolved && feedback && !feedback.isCorrect && (
                  <div className="mb-4 p-4 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">
                        오답입니다 ({feedback.attemptNumber}회차 시도)
                      </p>
                      <p className="text-xs mt-1 text-[#7F1D1D]">
                        이 문제는 자동으로 오답 노트에 담겼습니다. 위의 힌트를 참고해 다른 보기를
                        다시 골라 보세요! 재도전으로 맞히면 +2점을 받습니다.
                      </p>
                    </div>
                  </div>
                )}

                {/* Solved Explanation */}
                {isSolved && q.explanation && (
                  <div className="p-4 bg-[#F0FDF4] border border-[#BBF7D0] text-sm text-[#14532D]">
                    <div className="flex items-center gap-1.5 font-semibold mb-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>정답 {q.correctOption}번 · 해설</span>
                    </div>
                    <p className="leading-relaxed text-[#166534]">{q.explanation}</p>
                  </div>
                )}

                {/* Action Row for Unsolved Questions */}
                {!isSolved && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      disabled={loadingHintId === q.id}
                      onClick={() => handleLoadHint(q.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#57534E] hover:text-[#1A1918] bg-[#F9F7F2] border border-[#D6D0C4] rounded transition-colors cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4" />
                      {loadingHintId === q.id
                        ? '힌트 불러오는 중...'
                        : hintText
                          ? '힌트 확인됨'
                          : '힌트 보기'}
                    </button>

                    <button
                      type="button"
                      disabled={submittingId === q.id || !selectedOptions[q.id]}
                      onClick={() => handleSubmitAnswer(q)}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded transition-colors cursor-pointer disabled:opacity-45"
                    >
                      {submittingId === q.id ? '서버 채점 중...' : '정답 제출하기'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
