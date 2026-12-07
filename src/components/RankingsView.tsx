import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, History, Trophy, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { RankingsResponse } from '../types';

function formatPointDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Seoul',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export const RankingsView: React.FC = () => {
  const { profile, totalPoints, recentPoints, updateProfile, notify } = useAuth();
  const [rankings, setRankings] = useState<RankingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingHide, setTogglingHide] = useState(false);

  const loadRankings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<RankingsResponse>('/api/rankings');
      setRankings(data);
    } catch (err: any) {
      setError(err.message || '순위표를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRankings();
  }, [loadRankings]);

  const handleToggleHideRanking = async () => {
    if (!profile) return;
    setTogglingHide(true);
    try {
      const next = !profile.hideRanking;
      await updateProfile({ hideRanking: next });
      notify(
        next
          ? '개인 순위표에서 내 이름이 숨겨졌습니다.'
          : '개인 순위표에 내 이름이 다시 표시됩니다.',
        'info'
      );
      await loadRankings();
    } catch (err: any) {
      notify(err.message || '순위 숨기기 설정에 실패했습니다.', 'error');
    } finally {
      setTogglingHide(false);
    }
  };

  const maxTeamPoints = Math.max(
    1,
    ...(rankings?.teamRankings.map((t) => t.totalPoints) ?? [1])
  );

  return (
    <div className="space-y-8">
      {/* Masthead Header + My Standing */}
      <section className="newsroom-double-rule bg-white px-5 sm:px-6 py-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#78716C] mb-1">편집국 실시간 랭킹 보드</p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-black text-[#1A1918]">
              포인트와 조별 순위표
            </h1>
            <p className="text-sm text-[#57534E] mt-1">
              개인 상위 10명, 내 순위, 그리고 1조~5조 팀별 합계 순위를 한눈에 확인하세요.
            </p>
          </div>

          {!profile?.isAdmin && (
            <button
              type="button"
              disabled={togglingHide}
              onClick={handleToggleHideRanking}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                profile?.hideRanking
                  ? 'bg-[#1A1918] text-white border-[#1A1918]'
                  : 'bg-[#F9F7F2] text-[#1A1918] border-[#D6D0C4] hover:border-[#1A1918]'
              }`}
            >
              {profile?.hideRanking ? (
                <>
                  <EyeOff className="w-4 h-4" />
                  순위 숨기는 중 (클릭해 공개)
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  개인 순위표에서 내 이름 숨기기
                </>
              )}
            </button>
          )}
        </div>

        {/* My Standing Summary Strip */}
        {rankings?.myStanding && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E2DDD3]">
            <div>
              <p className="text-xs text-[#78716C] mb-1">내 기자명</p>
              <p className="font-editorial text-lg font-bold text-[#1A1918]">
                {rankings.myStanding.nickname || '미설정'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#78716C] mb-1">소속 팀</p>
              <p className="font-editorial text-lg font-bold text-[#1A1918]">
                {rankings.myStanding.isAdmin
                  ? '편집국장'
                  : rankings.myStanding.team
                    ? `${rankings.myStanding.team}조`
                    : '미배정'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#78716C] mb-1">내 누적 포인트</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#1B365D]">
                {totalPoints}점
              </p>
            </div>
            <div>
              <p className="text-xs text-[#78716C] mb-1">내 개인 순위</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#1A1918]">
                {rankings.myStanding.isAdmin
                  ? '관리자 제외'
                  : rankings.myStanding.rank
                    ? `${rankings.myStanding.rank}위 / ${rankings.myStanding.totalParticipants}명`
                    : '-'}
              </p>
              {rankings.myStanding.hideRanking && !rankings.myStanding.isAdmin && (
                <p className="text-[11px] text-[#78716C] mt-0.5">
                  현재 타인에게 비공개 상태 (본인만 확인)
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {error && (
        <div className="bg-white border border-[#B91C1C] p-5 text-sm text-[#B91C1C]">{error}</div>
      )}

      {loading && !rankings && (
        <div className="bg-white border border-[#E2DDD3] p-8 text-center text-sm text-[#78716C]">
          순위표를 집계하고 있습니다...
        </div>
      )}

      {rankings && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Top 10 Individual Leaderboard */}
          <section className="lg:col-span-7 bg-white border border-[#E2DDD3] p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#1A1918]">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#1B365D]" />
                <h2 className="font-editorial text-xl font-bold text-[#1A1918]">
                  개인 순위 TOP 10
                </h2>
              </div>
              <span className="text-xs text-[#78716C]">순위 공개 참여자 기준</span>
            </div>

            {rankings.top10.length === 0 ? (
              <p className="text-sm text-[#57534E] py-8 text-center">
                아직 순위에 등록된 학생이 없습니다. 첫 퀴즈를 풀어 1위에 올라 보세요!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2DDD3] text-xs text-[#78716C]">
                      <th className="py-2.5 pr-3 font-medium w-14">순위</th>
                      <th className="py-2.5 px-3 font-medium">기자명</th>
                      <th className="py-2.5 px-3 font-medium w-20">소속</th>
                      <th className="py-2.5 pl-3 font-medium text-right w-24">포인트</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6] text-sm">
                    {rankings.top10.map((row) => (
                      <tr
                        key={row.userId}
                        className={row.isMe ? 'bg-[#F3F6FA] font-semibold' : ''}
                      >
                        <td className="py-3 pr-3 font-mono tabular-nums font-bold text-[#1A1918]">
                          {row.rank}위
                        </td>
                        <td className="py-3 px-3 text-[#1A1918]">
                          {row.nickname}
                          {row.isMe && (
                            <span className="ml-2 text-xs text-[#1B365D] font-semibold">
                              (나)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[#57534E] font-mono tabular-nums">
                          {row.team}조
                        </td>
                        <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-[#1B365D]">
                          {row.totalPoints}점
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Right: Team Rankings (Teams 1~5) */}
          <section className="lg:col-span-5 bg-white border border-[#E2DDD3] p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#1A1918]">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1B365D]" />
                <h2 className="font-editorial text-xl font-bold text-[#1A1918]">
                  팀별 합계 순위 (1~5조)
                </h2>
              </div>
              <span className="text-xs text-[#78716C]">합계 기준</span>
            </div>

            <div className="space-y-4">
              {rankings.teamRankings.map((t) => {
                const widthPct = Math.max(
                  4,
                  Math.round((t.totalPoints / maxTeamPoints) * 100)
                );
                const isMyTeam = profile?.team === t.team && !profile?.isAdmin;
                return (
                  <div
                    key={t.team}
                    className={`p-3.5 border ${
                      isMyTeam
                        ? 'border-[#1B365D] bg-[#F8FAFC]'
                        : 'border-[#EFECE6] bg-[#FCFBF8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono tabular-nums font-bold text-[#1A1918]">
                          {t.rank}위
                        </span>
                        <span className="font-editorial font-bold text-base text-[#1A1918]">
                          {t.team}조
                        </span>
                        {isMyTeam && (
                          <span className="text-xs font-semibold text-[#1B365D]">· 우리 조</span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[#1B365D]">
                        {t.totalPoints}점
                      </span>
                    </div>

                    <div className="w-full h-2 bg-[#EBE6DC] overflow-hidden mb-1.5">
                      <div
                        className={`h-full transition-all duration-300 ${
                          t.rank === 1 ? 'bg-[#1B365D]' : 'bg-[#64748B]'
                        }`}
                        style={{ width: `${t.totalPoints > 0 ? widthPct : 0}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#78716C] font-mono tabular-nums">
                      <span>참여 인원 {t.memberCount}명</span>
                      <span>1인 평균 {t.averagePoints}점</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Recent Point History */}
      <section className="bg-white border border-[#E2DDD3] p-5 sm:p-6">
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#1A1918]">
          <History className="w-4 h-4 text-[#1B365D]" />
          <h2 className="font-editorial text-lg font-bold text-[#1A1918]">최근 포인트 적립 내역</h2>
        </div>

        {recentPoints.length === 0 ? (
          <p className="text-sm text-[#57534E] py-4">
            아직 적립된 포인트가 없습니다. 출석 도장이나 복습 퀴즈로 첫 포인트를 모아 보세요!
          </p>
        ) : (
          <ul className="divide-y divide-[#EFECE6] text-sm">
            {recentPoints.map((pt) => (
              <li
                key={pt.id}
                className="py-2.5 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-[#1A1918]">{pt.description}</p>
                  <p className="text-xs font-mono tabular-nums text-[#78716C]">
                    {formatPointDate(pt.createdAt)}
                  </p>
                </div>
                <span className="font-mono tabular-nums font-bold text-[#166534] whitespace-nowrap">
                  +{pt.amount}점
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
