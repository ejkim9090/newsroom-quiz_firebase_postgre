import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Header } from './components/Header';
import { LandingFrontPage } from './components/LandingFrontPage';
import { OnboardingModal } from './components/OnboardingModal';
import { QuizView } from './components/QuizView';
import { WrongNotesView } from './components/WrongNotesView';
import { GalleryView } from './components/GalleryView';
import { BoardView } from './components/BoardView';
import { RankingsView } from './components/RankingsView';
import { AdminView } from './components/AdminView';
import { NavTab } from './types';

const NewsroomShell: React.FC = () => {
  const { profile, loading, toasts, dismissToast } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>('quiz');
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const safeTab: NavTab = activeTab === 'admin' && !profile?.isAdmin ? 'quiz' : activeTab;

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F7F2] text-[#1A1918]">
      <Header
        activeTab={safeTab}
        onSelectTab={setActiveTab}
        onOpenProfileModal={() => setProfileModalOpen(true)}
      />

      {loading ? (
        <main className="flex-1 flex items-center justify-center px-4 py-20">
          <div className="text-center space-y-2">
            <p className="font-editorial text-xl font-bold text-[#1A1918]">편집국 문을 여는 중...</p>
            <p className="text-xs text-[#78716C]">로그인 상태와 오늘의 지면을 불러오고 있습니다.</p>
          </div>
        </main>
      ) : !profile ? (
        <div className="flex-1">
          <LandingFrontPage />
        </div>
      ) : (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
          {profile.needsOnboarding ? (
            <OnboardingModal mode="onboarding" />
          ) : (
            <>
              {safeTab === 'quiz' && (
                <QuizView onGoToWrongNotes={() => setActiveTab('wrong')} />
              )}
              {safeTab === 'wrong' && <WrongNotesView />}
              {safeTab === 'gallery' && <GalleryView />}
              {safeTab === 'board' && <BoardView />}
              {safeTab === 'rankings' && <RankingsView />}
              {safeTab === 'admin' && profile.isAdmin && <AdminView />}
            </>
          )}
        </main>
      )}

      {profile && !profile.needsOnboarding && profileModalOpen && (
        <OnboardingModal mode="settings" onClose={() => setProfileModalOpen(false)} />
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
        >
          {toasts.map((toast) => {
            const toneStyle =
              toast.tone === 'success'
                ? 'bg-[#166534] text-white border-[#14532D]'
                : toast.tone === 'error'
                  ? 'bg-[#B91C1C] text-white border-[#991B1B]'
                  : 'bg-[#1A1918] text-white border-[#1A1918]';
            return (
              <div
                key={toast.id}
                className={`px-4 py-3 text-sm border shadow-md flex items-center justify-between gap-3 rounded ${toneStyle}`}
              >
                <span>{toast.text}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="알림 닫기"
                  className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Quiet Editorial Footer */}
      <footer className="mt-12 border-t border-[#D6D0C4] bg-[#F3EFE6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#78716C]">
          <span className="font-editorial font-bold text-[#1A1918]">편집국 퀴즈 배틀 SQL</span>
          <span>데이터 분석 교실 복습 · 실습 · 커뮤니티</span>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <NewsroomShell />
    </AuthProvider>
  );
}
