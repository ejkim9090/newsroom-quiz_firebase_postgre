import React, { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NavTab } from '../types';

interface HeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenProfileModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenProfileModal,
}) => {
  const { profile, signInWithGoogle, logout, authBusy } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'quiz', label: '복습 퀴즈' },
    { id: 'wrong', label: '오답 노트' },
    { id: 'gallery', label: '실습 갤러리' },
    { id: 'board', label: '게시판' },
    { id: 'rankings', label: '순위표' },
  ];

  if (profile?.isAdmin) {
    navItems.push({ id: 'admin', label: '편집국장실' });
  }

  const handleSelect = (id: NavTab) => {
    onSelectTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-[#F9F7F2]/95 backdrop-blur-sm border-b border-[#1A1918]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line serif wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('quiz')}
          className="font-editorial text-lg sm:text-xl font-black tracking-tight text-[#1A1918] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B365D] rounded"
        >
          편집국 퀴즈 배틀
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        {profile && !profile.needsOnboarding && (
          <nav
            aria-label="편집국 메뉴"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#1A1918] font-semibold border-[#1B365D]'
                      : 'border-transparent hover:text-[#1A1918] hover:border-[#D6D0C4]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-2 shrink-0">
          {!profile ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={signInWithGoogle}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {authBusy ? '로그인 중...' : 'Google 로그인'}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenProfileModal}
                className="px-3 py-1.5 text-xs sm:text-sm font-medium text-[#1A1918] bg-white border border-[#D6D0C4] hover:border-[#1A1918] rounded transition-colors whitespace-nowrap shrink-0 max-w-[160px] truncate cursor-pointer"
                title="내 프로필 및 설정"
              >
                {profile.nickname || '닉네임 설정'}
              </button>
              {!profile.needsOnboarding && (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  aria-label="메뉴 열기"
                  className="md:hidden p-2 text-[#1A1918] hover:bg-[#EBE6DC] rounded cursor-pointer"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Collapsible mobile navigation */}
      {mobileMenuOpen && profile && !profile.needsOnboarding && (
        <div className="md:hidden bg-white border-t border-[#E2DDD3] px-4 py-3">
          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`px-3 py-2.5 text-left text-sm rounded transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1B365D] text-white font-semibold'
                      : 'text-[#1A1918] hover:bg-[#F3EFE6]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="mt-3 pt-3 border-t border-[#E2DDD3] flex items-center justify-between text-xs text-[#57534E]">
            <span>
              {profile.team ? `${profile.team}조` : '팀 미배정'} · {profile.email}
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 text-[#B91C1C] font-medium cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              로그아웃
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
