import React, { useCallback, useEffect, useState } from 'react';
import { BookOpenCheck, CheckCircle2, HelpCircle, Lightbulb, RotateCcw, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { GradeAnswerResponse, WrongNoteItem } from '../types';

export const WrongNotesView: React.FC = () => {
  const { setTotalPoints, notify } = useAuth();
  const [filter, setFilter] = useState<'unresolved' | 'all'>('unresolved');
  const [notes, setNotes] = useState<WrongNoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>({});
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [hints, setHints] = useState<Record<number, string>>({});
  const [wrongFeedback, setWrongFeedback] = useState<Record<number, string>>({});

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ notes: WrongNoteItem[] }>(
        `/api/wrong-notes?includeResolved=${filter === 'all' ? 'true' : 'false'}`
      );
      setNotes(data.notes);
    } catch (err: any) {
      setError(err.message || '오답 노트를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleLoadHint = async (questionId: number) => {
    if (hints[questionId]) return;
    try {
      const data = await apiFetch<{ id: number; hint: string }>(`/api/questions/${questionId}/hint`);
      setHints((prev) => ({ ...prev, [questionId]: data.hint }));
    } catch (err: any) {
      notify(err.message || '힌트를 불러오지 못했습니다.', 'error');
    }
  };

  const handleRetrySubmit = async (note: WrongNoteItem) => {
    const choice = selectedOptions[note.questionId];
    if (!choice) {
      notify('다시 도전할 보기를 선택해 주세요.', 'info');
      return;
    }

    setSubmittingId(note.questionId);
    try {
      const res = await apiFetch<GradeAnswerResponse>(
        `/api/questions/${note.questionId}/answer`,
        {
          method: 'POST',
          body: JSON.stringify({ selectedOption: choice, isRetry: true }),
        }
      );

      setTotalPoints(res.totalPoints);

      if (res.isCorrect) {
        setWrongFeedback((prev) => {
          const copy = { ...prev };
          delete copy[note.questionId];
          return copy;
        });
        notify(
          res.pointsAwarded > 0
            ? `오답 정복 성공! +${res.pointsAwarded}점이 적립되었습니다.`
            : '정답입니다! 복습을 완료했습니다.',
          'success'
        );
        await loadNotes();
      } else {
        setWrongFeedback((prev) => ({
          ...prev,
          [note.questionId]: '아직 정답이 아닙니다. 힌트를 확인하고 한 번 더 생각해 보세요!',
        }));
        if (res.hint) {
          setHints((prev) => ({ ...prev, [note.questionId]: res.hint! }));
        }
        await loadNotes();
      }
    } catch (err: any) {
      notify(err.message || '채점에 실패했습니다.', 'error');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="newsroom-double-rule bg-white px-5 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#78716C] mb-1">편집국 교열 데스크 · 오답 집중 복습</p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-black text-[#1A1918]">
            나의 오답 노트
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            틀렸던 문제만 모아 다시 풀고 정답을 맞히면 +2점을 받을 수 있습니다.
          </p>
        </div>

        {/* Interactive filter segmented control */}
        <div className="inline-flex items-center p-1 bg-[#F3EFE6] border border-[#D6D0C4] rounded self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilter('unresolved')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'unresolved'
                ? 'bg-white text-[#1A1918] shadow-xs'
                : 'text-[#57534E] hover:text-[#1A1918]'
            }`}
          >
            미해결 오답만
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'all'
                ? 'bg-white text-[#1A1918] shadow-xs'
                : 'text-[#57534E] hover:text-[#1A1918]'
            }`}
          >
            정복한 오답 포함
          </button>
        </div>
      </section>

      {error && (
        <div className="bg-white border border-[#B91C1C] p-5 text-sm text-[#B91C1C]">{error}</div>
      )}

      {loading && (
        <div className="bg-white border border-[#E2DDD3] p-8 text-center text-sm text-[#78716C]">
          오답 노트를 정리하고 있습니다...
        </div>
      )}

      {!loading && notes.length === 0 && (
        <div className="bg-white border border-[#E2DDD3] p-12 text-center">
          <BookOpenCheck className="w-10 h-10 text-[#166534] mx-auto mb-3" />
          <h2 className="font-editorial text-xl font-bold text-[#1A1918] mb-1">
            {filter === 'unresolved'
              ? '남아 있는 오답이 하나도 없습니다!'
              : '아직 오답 노트에 기록된 문제가 없습니다.'}
          </h2>
          <p className="text-sm text-[#57534E]">
            복습 퀴즈에서 틀린 문제가 생기면 이곳에 자동으로 정리됩니다.
          </p>
        </div>
      )}

      {!loading && notes.length > 0 && (
        <div className="space-y-5">
          {notes.map((note) => {
            const picked = selectedOptions[note.questionId];
            const hintText = hints[note.questionId];
            const errNotice = wrongFeedback[note.questionId];

            return (
              <article key={note.noteId} className="bg-white border border-[#E2DDD3] p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#78716C] pb-3 mb-4 border-b border-[#EFECE6]">
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums">{note.quizDate}</span>
                    <span aria-hidden="true">·</span>
                    <span>{note.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">오답 {note.wrongCount}회</span>
                  </div>
                  <div>
                    {note.resolved ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#166534]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        정복 완료
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C]">
                        <RotateCcw className="w-3.5 h-3.5" />
                        재도전 대기 (+2점)
                      </span>
                    )}
                  </div>
                </div>

                <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#1A1918] leading-snug mb-5">
                  {note.questionText}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                  {note.options.map((optText, idx) => {
                    const optNum = idx + 1;
                    const isCorrectOpt = note.resolved && note.correctOption === optNum;
                    const isSelected = !note.resolved && picked === optNum;

                    let style =
                      'bg-[#F9F7F2] border-[#D6D0C4] text-[#1A1918] hover:border-[#1A1918]';
                    if (isCorrectOpt) {
                      style = 'bg-[#F0FDF4] border-[#166534] text-[#166534] font-semibold';
                    } else if (isSelected) {
                      style = 'bg-[#1B365D] border-[#1B365D] text-white font-semibold';
                    }

                    return (
                      <button
                        key={optNum}
                        type="button"
                        disabled={note.resolved || submittingId === note.questionId}
                        onClick={() =>
                          setSelectedOptions((prev) => ({ ...prev, [note.questionId]: optNum }))
                        }
                        className={`flex items-start gap-3 text-left p-3.5 rounded border transition-colors min-h-[48px] ${style} ${
                          note.resolved ? 'cursor-default' : 'cursor-pointer'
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

                {hintText && (
                  <div className="mb-4 p-4 bg-[#F9F7F2] border border-[#D6D0C4] text-sm text-[#44403C] flex items-start gap-2.5">
                    <Lightbulb className="w-4 h-4 text-[#9A3412] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#1A1918] mr-1.5">힌트</span>
                      <span>{hintText}</span>
                    </div>
                  </div>
                )}

                {errNotice && !note.resolved && (
                  <div className="mb-4 p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-center gap-2">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>{errNotice}</span>
                  </div>
                )}

                {note.resolved && note.explanation && (
                  <div className="p-4 bg-[#F0FDF4] border border-[#BBF7D0] text-sm text-[#14532D]">
                    <p className="font-semibold mb-1">정답 {note.correctOption}번 · 해설</p>
                    <p className="leading-relaxed text-[#166534]">{note.explanation}</p>
                  </div>
                )}

                {!note.resolved && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleLoadHint(note.questionId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#57534E] hover:text-[#1A1918] bg-[#F9F7F2] border border-[#D6D0C4] rounded cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4" />
                      {hintText ? '힌트 표시됨' : '힌트 보기'}
                    </button>

                    <button
                      type="button"
                      disabled={submittingId === note.questionId || !picked}
                      onClick={() => handleRetrySubmit(note)}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded transition-colors cursor-pointer disabled:opacity-45"
                    >
                      {submittingId === note.questionId ? '채점 중...' : '오답 재도전 제출 (+2점)'}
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
