import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiFetch } from '../lib/api';
import { PointRecord, UserProfile } from '../types';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  totalPoints: number;
  recentPoints: PointRecord[];
  today: string;
  loading: boolean;
  authBusy: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (payload: {
    nickname?: string;
    team?: number;
    hideRanking?: boolean;
  }) => Promise<void>;
  checkInAttendance: () => Promise<{ awarded: boolean; pointsAwarded: number }>;
  setTotalPoints: (pts: number) => void;
  notify: (text: string, tone?: 'info' | 'success' | 'error') => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [totalPoints, setTotalPoints] = useState(0);
  const [recentPoints, setRecentPoints] = useState<PointRecord[]>([]);
  const [today, setToday] = useState('');
  const [loading, setLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const fetchMe = useCallback(async () => {
    try {
      const data = await apiFetch<{
        user: UserProfile;
        today: string;
        totalPoints: number;
        recentPoints: PointRecord[];
      }>('/api/me');
      setProfile(data.user);
      setToday(data.today);
      setTotalPoints(data.totalPoints);
      setRecentPoints(data.recentPoints);
    } catch (error: any) {
      console.error('Failed to sync profile:', error);
      notify(error.message || '사용자 정보를 불러오지 못했습니다.', 'error');
    }
  }, [notify]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        await fetchMe();
      } else {
        setProfile(null);
        setTotalPoints(0);
        setRecentPoints([]);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [fetchMe]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      notify('편집국에 출근했습니다!', 'success');
    } catch (error: any) {
      if (error?.code !== 'auth/popup-closed-by-user') {
        console.error('Google Sign-In failed:', error);
        notify('Google 로그인에 실패했습니다. 팝업 차단을 확인해 주세요.', 'error');
      }
    } finally {
      setAuthBusy(false);
    }
  }, [notify]);

  const logout = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setProfile(null);
      notify('로그아웃되었습니다.', 'info');
    } catch (error) {
      console.error('Logout failed:', error);
      notify('로그아웃 중 문제가 발생했습니다.', 'error');
    } finally {
      setAuthBusy(false);
    }
  }, [notify]);

  const updateProfile = useCallback(
    async (payload: { nickname?: string; team?: number; hideRanking?: boolean }) => {
      const data = await apiFetch<{ user: UserProfile }>('/api/me/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setProfile(data.user);
      await fetchMe();
    },
    [fetchMe]
  );

  const checkInAttendance = useCallback(async () => {
    const data = await apiFetch<{
      today: string;
      awarded: boolean;
      pointsAwarded: number;
      totalPoints: number;
    }>('/api/attendance', { method: 'POST' });

    setTotalPoints(data.totalPoints);
    setProfile((prev) =>
      prev ? { ...prev, lastAttendanceDate: data.today, attendedToday: true } : prev
    );
    if (data.awarded) {
      notify('오늘의 편집국 출석 도장 완료! +3점이 적립되었습니다.', 'success');
    } else {
      notify('오늘은 이미 출석 도장을 찍으셨습니다.', 'info');
    }
    await fetchMe();
    return { awarded: data.awarded, pointsAwarded: data.pointsAwarded };
  }, [fetchMe, notify]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        totalPoints,
        recentPoints,
        today,
        loading,
        authBusy,
        signInWithGoogle,
        logout,
        refreshProfile: fetchMe,
        updateProfile,
        checkInAttendance,
        setTotalPoints,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
