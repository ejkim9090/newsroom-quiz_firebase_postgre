import React, { useState } from 'react';
import { LogOut, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface OnboardingModalProps {
  mode: 'onboarding' | 'settings';
  onClose?: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ mode, onClose }) => {
  const { profile, totalPoints, updateProfile, logout, notify } = useAuth();
  const [nickname, setNickname] = useState(profile?.nickname || '');
  const [team, setTeam] = useState<number>(profile?.team || 1);
  const [hideRanking, setHideRanking] = useState<boolean>(profile?.hideRanking || false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (trimmed.length < 1 || trimmed.length > 20) {
      setErrorMsg('닉네임은 1자 이상 20자 이하로 입력해 주세요.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateProfile({
        nickname: trimmed,
        team,
        hideRanking,
      });
      notify(
        mode === 'onboarding'
          ? `${trimmed} 기자님(${team}조), 편집국 입사를 환영합니다!`
          : '프로필 설정이 저장되었습니다.',
        'success'
      );
      if (onClose) onClose();
    } catch (err: any) {
      setErrorMsg(err.message || '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-[#FFFFFF] border border-[#1A1918] w-full max-w-md p-6 sm:p-8 shadow-sm">
        <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-[#E2DDD3]">
          <div>
            <p className="text-xs text-[#78716C] mb-1">
              {mode === 'onboarding' ? '신입 기자 등록' : '내 기자증 설정'}
            </p>
            <h2 className="font-editorial text-2xl font-bold text-[#1A1918]">
              {mode === 'onboarding' ? '닉네임과 소속 팀을 정해 주세요' : '프로필 및 공개 설정'}
            </h2>
          </div>
          {mode === 'settings' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="p-1.5 text-[#57534E] hover:text-[#1A1918] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {profile && (
            <div className="text-xs text-[#57534E] flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{profile.email}</span>
              {mode === 'settings' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-medium text-[#1B365D]">
                    누적 {totalPoints}점
                  </span>
                </>
              )}
              {profile.isAdmin && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#B91C1C]">편집국장(관리자)</span>
                </>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="newsroom-nickname"
              className="block text-sm font-semibold text-[#1A1918] mb-1.5"
            >
              편집국 닉네임
            </label>
            <input
              id="newsroom-nickname"
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={20}
              placeholder="예: 데이터꿈나무, 차트장인"
              required
              className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
            />
            <p className="text-xs text-[#78716C] mt-1">
              퀴즈 순위표, 실습 갤러리, 게시판에 표시되는 이름입니다 (최대 20자).
            </p>
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#1A1918] mb-2">
              소속 팀 선택 (1조~5조)
            </span>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((num) => {
                const selected = team === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setTeam(num)}
                    className={`py-2.5 text-sm font-semibold rounded border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#1B365D] text-white border-[#1B365D]'
                        : 'bg-white text-[#1A1918] border-[#D6D0C4] hover:border-[#1A1918]'
                    }`}
                  >
                    {num}조
                  </button>
                );
              })}
            </div>
          </div>

          {mode === 'settings' && (
            <div className="pt-2 border-t border-[#E2DDD3]">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideRanking}
                  onChange={(e) => setHideRanking(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#1B365D] cursor-pointer"
                />
                <span>
                  <span className="block text-sm font-semibold text-[#1A1918]">
                    개인 순위표에서 내 이름 숨기기
                  </span>
                  <span className="block text-xs text-[#78716C] mt-0.5">
                    켜면 다른 학생의 개인 TOP 10 목록에 표시되지 않습니다. 내 점수와 팀 합계는
                    계속 정상 반영됩니다.
                  </span>
                </span>
              </label>
            </div>
          )}

          {errorMsg && (
            <p className="text-xs font-medium text-[#B91C1C]" role="alert">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            {mode === 'settings' ? (
              <button
                type="button"
                onClick={async () => {
                  if (onClose) onClose();
                  await logout();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                로그아웃
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving
                ? '저장 중...'
                : mode === 'onboarding'
                  ? '편집국 시작하기'
                  : '변경 내용 저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
