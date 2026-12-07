import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Database, Download, FileSpreadsheet, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiDownloadFile, apiFetch } from '../lib/api';
import { parseCsvRows } from '../lib/validation';
import { AdminQuestionRow, AdminStatsResponse } from '../types';

type AdminTab = 'csv' | 'stats' | 'backup';

const SAMPLE_CSV = `날짜,문제,보기1,보기2,보기3,보기4,정답,해설,힌트
2026-12-03,"데이터의 퍼짐 정도를 나타내는 대표 지표로, 평균에서 각 값이 떨어진 정도를 측정하는 것은?",중앙값,표준편차,최빈값,사분위수,2,"표준편차는 데이터가 평균을 중심으로 얼마나 넓게 흩어져 있는지를 보여줍니다.","평균과의 차이를 바탕으로 계산하는 지표입니다."
2026-12-03,"범주별 비율(전체 100% 중 차지하는 비중)을 3~4개 이내 항목으로 단순 비교할 때 쓰는 차트는?",산점도,선 그래프,원 그래프,상자 그림,3,"원 그래프(Pie Chart)는 항목 수가 적을 때 전체 대비 구성 비율을 직관적으로 보여줍니다.","피자 조각처럼 전체를 나누어 보는 그래프입니다."`;

export const AdminView: React.FC = () => {
  const { notify } = useAuth();
  const [tab, setTab] = useState<AdminTab>('csv');

  // CSV bulk upload state
  const [csvText, setCsvText] = useState('');
  const [defaultCategory, setDefaultCategory] = useState('데이터 기초');
  const [uploading, setUploading] = useState(false);
  const [uploadReport, setUploadReport] = useState<{
    insertedCount: number;
    rowErrors: string[];
  } | null>(null);

  // Questions list
  const [questions, setQuestions] = useState<AdminQuestionRow[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  // Stats
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const loadQuestions = useCallback(async () => {
    setLoadingQuestions(true);
    try {
      const data = await apiFetch<{ questions: AdminQuestionRow[] }>('/api/admin/questions');
      setQuestions(data.questions);
    } catch (err: any) {
      notify(err.message || '문제 목록을 불러오지 못했습니다.', 'error');
    } finally {
      setLoadingQuestions(false);
    }
  }, [notify]);

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const data = await apiFetch<AdminStatsResponse>('/api/admin/stats');
      setStats(data);
    } catch (err: any) {
      notify(err.message || '통계를 불러오지 못했습니다.', 'error');
    } finally {
      setLoadingStats(false);
    }
  }, [notify]);

  useEffect(() => {
    if (tab === 'csv') {
      loadQuestions();
    } else if (tab === 'stats') {
      loadStats();
    }
  }, [tab, loadQuestions, loadStats]);

  const csvPreview = useMemo(() => {
    if (!csvText.trim()) return [];
    const rows = parseCsvRows(csvText);
    if (rows.length === 0) return [];
    const first = rows[0][0]?.toLowerCase() || '';
    const startIdx = first.includes('날짜') || first === 'date' || first === 'quiz_date' ? 1 : 0;
    return rows.slice(startIdx, startIdx + 5);
  }, [csvText]);

  const handleBulkUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) {
      notify('붙여넣을 CSV 내용을 입력해 주세요.', 'info');
      return;
    }
    setUploading(true);
    setUploadReport(null);
    try {
      const res = await apiFetch<{ insertedCount: number; rowErrors: string[] }>(
        '/api/admin/questions/bulk-csv',
        {
          method: 'POST',
          body: JSON.stringify({ csvText, defaultCategory }),
        }
      );
      setUploadReport({ insertedCount: res.insertedCount, rowErrors: res.rowErrors });
      notify(`${res.insertedCount}개의 문제가 한 번에 등록되었습니다!`, 'success');
      if (res.rowErrors.length === 0) {
        setCsvText('');
      }
      await loadQuestions();
    } catch (err: any) {
      const details = err.details as { rowErrors?: string[] } | undefined;
      if (details?.rowErrors) {
        setUploadReport({ insertedCount: 0, rowErrors: details.rowErrors });
      }
      notify(err.message || 'CSV 일괄 등록에 실패했습니다.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteQuestion = async (id: number) => {
    try {
      await apiFetch(`/api/admin/questions/${id}`, { method: 'DELETE' });
      notify('문제가 삭제되었습니다.', 'info');
      await loadQuestions();
    } catch (err: any) {
      notify(err.message || '문제 삭제에 실패했습니다.', 'error');
    }
  };

  const handleDownload = async (key: string, url: string, fallback: string) => {
    setDownloading(key);
    try {
      await apiDownloadFile(url, fallback);
      notify('파일 다운로드가 시작되었습니다.', 'success');
    } catch (err: any) {
      notify(err.message || '다운로드에 실패했습니다.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Masthead */}
      <section className="newsroom-double-rule bg-white px-5 sm:px-6 py-5 space-y-4">
        <div>
          <p className="text-xs text-[#B91C1C] font-semibold mb-1">
            관리자 전용 · ej.kh.kim@gmail.com
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-black text-[#1A1918]">
            편집국장실 (관리자 콘솔)
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            CSV 문제 일괄 등록, 학생별·문제별 정답률 통계 확인, CSV 내보내기 및 전체 백업을
            관리합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE6] border border-[#D6D0C4] rounded w-fit">
          <button
            type="button"
            onClick={() => setTab('csv')}
            className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'csv'
                ? 'bg-white text-[#1A1918] shadow-xs'
                : 'text-[#57534E] hover:text-[#1A1918]'
            }`}
          >
            CSV 문제 일괄 등록
          </button>
          <button
            type="button"
            onClick={() => setTab('stats')}
            className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'stats'
                ? 'bg-white text-[#1A1918] shadow-xs'
                : 'text-[#57534E] hover:text-[#1A1918]'
            }`}
          >
            학생별 · 문제별 통계
          </button>
          <button
            type="button"
            onClick={() => setTab('backup')}
            className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'backup'
                ? 'bg-white text-[#1A1918] shadow-xs'
                : 'text-[#57534E] hover:text-[#1A1918]'
            }`}
          >
            CSV 내보내기 · 전체 백업
          </button>
        </div>
      </section>

      {/* TAB 1: CSV Bulk Import & Question List */}
      {tab === 'csv' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#E2DDD3] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[#1A1918]">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#1B365D]" />
                <h2 className="font-editorial text-xl font-bold text-[#1A1918]">
                  CSV 붙여넣기로 문제 한 번에 등록
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCsvText(SAMPLE_CSV)}
                className="text-xs font-semibold text-[#1B365D] hover:underline cursor-pointer"
              >
                예시 CSV 채워 넣기
              </button>
            </div>

            <p className="text-xs text-[#57534E] mb-3 leading-relaxed">
              열 순서:{' '}
              <span className="font-mono text-[#1A1918]">
                날짜,문제,보기1,보기2,보기3,보기4,정답,해설,힌트
              </span>{' '}
              (날짜는 YYYY-MM-DD, 정답은 1~4 숫자, 쉼표가 들어간 문장은 큰따옴표로 감싸 주세요.
              첫 줄 헤더는 자동으로 건너뜁니다.)
            </p>

            <form onSubmit={handleBulkUpload} className="space-y-4">
              <div className="max-w-xs">
                <label className="block text-xs font-semibold text-[#1A1918] mb-1">
                  기본 주제 분류 (9개 열 CSV에 적용)
                </label>
                <input
                  type="text"
                  value={defaultCategory}
                  onChange={(e) => setDefaultCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded"
                />
              </div>

              <textarea
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={SAMPLE_CSV}
                className="w-full p-3.5 text-xs sm:text-sm font-mono bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
              />

              {csvPreview.length > 0 && (
                <div className="border border-[#E2DDD3] bg-[#FCFBF8] p-3 overflow-x-auto">
                  <p className="text-xs font-semibold text-[#57534E] mb-2">
                    미리보기 (최대 5행 표시)
                  </p>
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2DDD3] text-[#78716C]">
                        <th className="py-1.5 pr-3">날짜</th>
                        <th className="py-1.5 px-3">문제</th>
                        <th className="py-1.5 px-3">정답</th>
                        <th className="py-1.5 pl-3">열 개수</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6]">
                      {csvPreview.map((cols, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 pr-3 font-mono whitespace-nowrap">{cols[0]}</td>
                          <td className="py-1.5 px-3 max-w-md truncate">
                            {cols.length >= 10 ? cols[2] : cols[1]}
                          </td>
                          <td className="py-1.5 px-3 font-mono">
                            {cols.length >= 10 ? cols[7] : cols[6]}
                          </td>
                          <td
                            className={`py-1.5 pl-3 font-mono ${
                              cols.length >= 9 ? 'text-[#166534]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {cols.length}열
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {uploadReport && (
                <div className="p-4 border border-[#D6D0C4] bg-[#F9F7F2] text-xs space-y-1.5">
                  <p className="font-semibold text-[#166534]">
                    등록 완료: {uploadReport.insertedCount}문항
                  </p>
                  {uploadReport.rowErrors.length > 0 && (
                    <ul className="list-disc pl-5 text-[#B91C1C] space-y-1">
                      {uploadReport.rowErrors.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={uploading || !csvText.trim()}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded transition-colors cursor-pointer disabled:opacity-45"
                >
                  {uploading ? 'DB에 등록 중...' : 'CSV 문제 일괄 등록하기'}
                </button>
              </div>
            </form>
          </section>

          {/* Existing Questions Table */}
          <section className="bg-white border border-[#E2DDD3] p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#1A1918]">
              <h2 className="font-editorial text-lg font-bold text-[#1A1918]">
                등록된 전체 문제 ({questions.length}문항)
              </h2>
            </div>

            {loadingQuestions ? (
              <p className="text-sm text-[#78716C] py-6 text-center">문제 목록을 불러오는 중...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E2DDD3] text-xs text-[#78716C]">
                      <th className="py-2 pr-3 w-28">날짜</th>
                      <th className="py-2 px-3 w-24">주제</th>
                      <th className="py-2 px-3">문제</th>
                      <th className="py-2 px-3 w-16 text-center">정답</th>
                      <th className="py-2 pl-3 w-16 text-right">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {questions.map((q) => (
                      <tr key={q.id}>
                        <td className="py-3 pr-3 font-mono tabular-nums text-xs text-[#57534E] whitespace-nowrap">
                          {q.quizDate}
                        </td>
                        <td className="py-3 px-3 text-xs text-[#57534E] whitespace-nowrap">
                          {q.category}
                        </td>
                        <td className="py-3 px-3 text-[#1A1918]">{q.questionText}</td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums font-semibold text-[#1B365D]">
                          {q.correctOption}번
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(q.id)}
                            aria-label="문제 삭제"
                            className="p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Student & Question Accuracy Stats */}
      {tab === 'stats' && (
        <div className="space-y-6">
          {loadingStats && !stats && (
            <div className="bg-white border border-[#E2DDD3] p-8 text-center text-sm text-[#78716C]">
              정답률 통계를 집계하고 있습니다...
            </div>
          )}

          {stats && (
            <>
              {/* 4-column Summary Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E2DDD3] p-4">
                  <p className="text-xs text-[#78716C] mb-1">참여 학생 수</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#1A1918]">
                    {stats.summary.totalStudents}명
                  </p>
                </div>
                <div className="bg-white border border-[#E2DDD3] p-4">
                  <p className="text-xs text-[#78716C] mb-1">등록 문제 수</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#1A1918]">
                    {stats.summary.totalQuestions}문항
                  </p>
                </div>
                <div className="bg-white border border-[#E2DDD3] p-4">
                  <p className="text-xs text-[#78716C] mb-1">누적 제출 답안</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#1A1918]">
                    {stats.summary.totalAnswers}건
                  </p>
                </div>
                <div className="bg-white border border-[#E2DDD3] p-4">
                  <p className="text-xs text-[#78716C] mb-1">전체 평균 정답률</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#1B365D]">
                    {stats.summary.overallAccuracy}%
                  </p>
                </div>
              </section>

              {/* Student Stats Table */}
              <section className="bg-white border border-[#E2DDD3] p-5 sm:p-6">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#1A1918]">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#1B365D]" />
                    <h2 className="font-editorial text-lg font-bold text-[#1A1918]">
                      학생별 정답률 및 학습 현황
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownload(
                        'students-csv',
                        '/api/admin/export/csv?type=students',
                        'student-stats.csv'
                      )
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B365D] hover:underline cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV 내보내기
                  </button>
                </div>

                {stats.studentStats.length === 0 ? (
                  <p className="text-sm text-[#57534E] py-6 text-center">
                    아직 로그인한 학생이 없습니다.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#E2DDD3] text-xs text-[#78716C]">
                          <th className="py-2 pr-3">닉네임</th>
                          <th className="py-2 px-3">소속</th>
                          <th className="py-2 px-3 text-right">포인트</th>
                          <th className="py-2 px-3 text-right">정답/도전 문항</th>
                          <th className="py-2 px-3 text-right">정답률</th>
                          <th className="py-2 pl-3 text-right">최근 출석</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE6]">
                        {stats.studentStats.map((s) => (
                          <tr key={s.userId}>
                            <td className="py-2.5 pr-3">
                              <p className="font-medium text-[#1A1918]">{s.nickname}</p>
                              <p className="text-xs text-[#78716C]">{s.email}</p>
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-[#57534E]">
                              {s.team ? `${s.team}조` : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#1B365D]">
                              {s.totalPoints}점
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {s.solvedQuestions} / {s.attemptedQuestions}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                              {s.accuracyRate}%
                            </td>
                            <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-xs text-[#57534E]">
                              {s.lastAttendanceDate || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Question Stats Table */}
              <section className="bg-white border border-[#E2DDD3] p-5 sm:p-6">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#1A1918]">
                  <h2 className="font-editorial text-lg font-bold text-[#1A1918]">
                    문제별 정답률 분석
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownload(
                        'questions-csv',
                        '/api/admin/export/csv?type=questions',
                        'question-stats.csv'
                      )
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B365D] hover:underline cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV 내보내기
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E2DDD3] text-xs text-[#78716C]">
                        <th className="py-2 pr-3 w-28">날짜</th>
                        <th className="py-2 px-3 w-24">주제</th>
                        <th className="py-2 px-3">문제</th>
                        <th className="py-2 px-3 text-right w-24">시도 수</th>
                        <th className="py-2 px-3 text-right w-24">전체 정답률</th>
                        <th className="py-2 pl-3 text-right w-28">첫 시도 정답률</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6]">
                      {stats.questionStats.map((q) => (
                        <tr key={q.questionId}>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-[#57534E] whitespace-nowrap">
                            {q.quizDate}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-[#57534E] whitespace-nowrap">
                            {q.category}
                          </td>
                          <td className="py-2.5 px-3 text-[#1A1918]">{q.questionText}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {q.totalAttempts}회
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#1B365D]">
                            {q.accuracyRate}%
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums">
                            {q.firstTryRate}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {/* TAB 3: CSV Export & Full Backup */}
      {tab === 'backup' && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#E2DDD3] p-6 flex flex-col justify-between gap-4">
            <div>
              <FileSpreadsheet className="w-6 h-6 text-[#1B365D] mb-3" />
              <h3 className="font-editorial text-lg font-bold text-[#1A1918] mb-1.5">
                학생별 성적 · 정답률 CSV
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed">
                학생 닉네임, 이메일, 팀, 누적 포인트, 정답률, 출석일을 엑셀에서 바로 열 수 있는
                UTF-8 CSV 파일로 내려받습니다.
              </p>
            </div>
            <button
              type="button"
              disabled={downloading === 'students'}
              onClick={() =>
                handleDownload(
                  'students',
                  '/api/admin/export/csv?type=students',
                  'newsroom-student-stats.csv'
                )
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {downloading === 'students' ? '생성 중...' : '학생 통계 CSV 다운로드'}
            </button>
          </div>

          <div className="bg-white border border-[#E2DDD3] p-6 flex flex-col justify-between gap-4">
            <div>
              <FileSpreadsheet className="w-6 h-6 text-[#1B365D] mb-3" />
              <h3 className="font-editorial text-lg font-bold text-[#1A1918] mb-1.5">
                문제별 정답률 분석 CSV
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed">
                날짜별·주제별 모든 문제의 시도 수, 전체 정답률, 첫 시도 정답률을 정리해 수업
                복습 자료로 활용할 수 있습니다.
              </p>
            </div>
            <button
              type="button"
              disabled={downloading === 'questions'}
              onClick={() =>
                handleDownload(
                  'questions',
                  '/api/admin/export/csv?type=questions',
                  'newsroom-question-stats.csv'
                )
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {downloading === 'questions' ? '생성 중...' : '문제 통계 CSV 다운로드'}
            </button>
          </div>

          <div className="bg-white border border-[#1A1918] p-6 flex flex-col justify-between gap-4">
            <div>
              <Database className="w-6 h-6 text-[#B91C1C] mb-3" />
              <h3 className="font-editorial text-lg font-bold text-[#1A1918] mb-1.5">
                전체 데이터베이스 백업 (JSON)
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed">
                회원, 문제, 답안, 오답 노트, 실습 갤러리, 이모지 반응, 게시판, 댓글, 포인트
                원장까지 전체 9개 테이블을 한 번에 백업합니다.
              </p>
            </div>
            <button
              type="button"
              disabled={downloading === 'backup'}
              onClick={() =>
                handleDownload('backup', '/api/admin/backup', 'newsroom-quiz-backup.json')
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1A1918] hover:bg-[#33312E] rounded cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {downloading === 'backup' ? '백업 생성 중...' : '전체 백업 JSON 다운로드'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
