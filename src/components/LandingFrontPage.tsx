import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Image as ImageIcon, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

interface PublicFrontpage {
  today: string;
  questionCount: number;
  latestNotice: {
    id: number;
    title: string;
    content: string;
    createdAt: string;
  } | null;
}

export const LandingFrontPage: React.FC = () => {
  const { signInWithGoogle, authBusy } = useAuth();
  const [frontpage, setFrontpage] = useState<PublicFrontpage | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    apiFetch<PublicFrontpage>('/api/public/frontpage', {}, false)
      .then(setFrontpage)
      .catch(() => {
        // Silent fallback if preview fails
      });
  }, []);

  const todayDisplay = frontpage?.today || '2026-12-02';

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Classic Broadsheet Masthead */}
      <div className="border-t-2 border-b border-[#1A1918] py-3 mb-8 flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] font-mono tabular-nums">
        <span>데이터 분석 교실 조간 · 제 1호</span>
        <span>발행일 {todayDisplay}</span>
        <span>누적 등록 문제 {frontpage?.questionCount ?? 10}문항</span>
      </div>

      {/* 2-Column Editorial Front Page Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch pb-10 border-b border-[#D6D0C4]">
        <div className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-[#B91C1C] tracking-wider mb-3">
              오늘의 1면 머리기사 · 편집국 복습 데스크
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[42px] font-black leading-[1.2] text-[#1A1918] mb-5">
              매일 5분, 데이터 분석의 감각을 기르는 편집국 퀴즈 배틀
            </h1>
            <p className="text-base text-[#44403C] leading-relaxed mb-6 max-w-xl">
              비전공 학생도 신문 1면을 읽듯 쉽고 꾸준히 데이터 분석 개념을 복습할 수 있는
              학습 커뮤니티입니다. 매일 출석 도장을 찍고 날짜별 퀴즈를 풀며 우리 조와 함께
              성장해 보세요.
            </p>
          </div>

          <div className="space-y-4">
            <button
              type="button"
              disabled={authBusy}
              onClick={signInWithGoogle}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm sm:text-base font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded transition-colors cursor-pointer disabled:opacity-50"
            >
              <span>{authBusy ? 'Google 계정 확인 중...' : 'Google 계정으로 편집국 출근하기'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <p className="text-xs text-[#78716C]">
              처음 로그인하면 닉네임과 소속 팀(1조~5조)을 선택한 뒤 바로 시작할 수 있습니다.
            </p>
          </div>
        </div>

        {/* Editorial Visual Figure */}
        <div className="lg:col-span-6 flex flex-col">
          <div className="flex-1 bg-[#EBE6DC] border border-[#D6D0C4] overflow-hidden min-h-[240px]">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/newsroom_editorial_desk_1796201578840.jpg"
                alt="데이터 저널리즘 편집국 데스크와 통계 차트 일러스트"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full lg:h-full object-cover"
              />
            ) : (
              <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F3EFE6] to-[#E7E1D3]">
                <BookOpen className="w-10 h-10 text-[#1B365D] mb-3" />
                <p className="font-editorial text-lg font-bold text-[#1A1918]">
                  데이터 분석 교실 편집국
                </p>
                <p className="text-xs text-[#57534E] mt-1">
                  평균 · 중앙값 · 결측치 · 상관관계 · 시각화
                </p>
              </div>
            )}
          </div>
          <p className="text-xs font-editorial text-[#78716C] mt-2">
            그림 1. 매일 아침 데이터 분석 복습 퀴즈와 실습 결과물이 모이는 편집국 데스크
          </p>
        </div>
      </section>

      {/* Full-Width 4-Column Rules Strip below hero */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-8 border-b border-[#D6D0C4]">
        <div>
          <p className="text-xs font-mono text-[#78716C] tabular-nums mb-1">01 · 매일 출근</p>
          <p className="font-editorial text-lg font-bold text-[#1A1918] mb-1">출석 도장 +3점</p>
          <p className="text-xs text-[#57534E] leading-relaxed">
            하루 한 번 편집국에 출근해 출석 버튼을 누르면 바로 포인트가 쌓입니다.
          </p>
        </div>
        <div>
          <p className="text-xs font-mono text-[#78716C] tabular-nums mb-1">02 · 누적 복습</p>
          <p className="font-editorial text-lg font-bold text-[#1A1918] mb-1">
            첫 정답 +5점 · 재도전 +2점
          </p>
          <p className="text-xs text-[#57534E] leading-relaxed">
            날짜별 객관식 퀴즈를 풀고 틀린 문제는 오답 노트에서 다시 정복하세요.
          </p>
        </div>
        <div>
          <p className="text-xs font-mono text-[#78716C] tabular-nums mb-1">03 · 실습 공유</p>
          <p className="font-editorial text-lg font-bold text-[#1A1918] mb-1">
            갤러리 +5점 · 선생님 픽 +10점
          </p>
          <p className="text-xs text-[#57534E] leading-relaxed">
            오늘 만든 차트를 공유하고 동료의 이모지 반응(👍🔥💡👏)을 받아 보세요.
          </p>
        </div>
        <div>
          <p className="text-xs font-mono text-[#78716C] tabular-nums mb-1">04 · 조별 대항</p>
          <p className="font-editorial text-lg font-bold text-[#1A1918] mb-1">
            답변 채택 +5점 · 팀 순위전
          </p>
          <p className="text-xs text-[#57534E] leading-relaxed">
            질문 게시판에서 서로 돕고, 1조부터 5조까지 팀 합계 순위를 겨룹니다.
          </p>
        </div>
      </section>

      {/* Latest Notice Column + Feature Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8">
        <article className="lg:col-span-7 bg-white border border-[#E2DDD3] p-6">
          <div className="flex items-center gap-2 text-xs text-[#78716C] mb-2">
            <span className="font-semibold text-[#1B365D]">편집국장 공지</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{todayDisplay}</span>
          </div>
          <h2 className="font-editorial text-xl font-bold text-[#1A1918] mb-3">
            {frontpage?.latestNotice?.title ||
              '편집국 퀴즈 배틀 SQL 개국 안내 — 매일 복습하고 우리 조를 1위로!'}
          </h2>
          <p className="text-sm text-[#44403C] whitespace-pre-line leading-relaxed">
            {frontpage?.latestNotice?.content ||
              '수업에서 배운 데이터 분석 기초 용어(평균, 중앙값, 결측치, 상관관계, 시각화)를 매일 복습하고 실습 결과물을 함께 공유해 보세요.'}
          </p>
        </article>

        <aside className="lg:col-span-5 flex flex-col justify-between bg-white border border-[#E2DDD3] p-6">
          <div>
            <p className="text-xs text-[#78716C] mb-2">편집국 주요 데스크</p>
            <h3 className="font-editorial text-lg font-bold text-[#1A1918] mb-4">
              로그인 후 이용 가능한 5개 코너
            </h3>
            <ul className="space-y-3 text-sm text-[#44403C]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#1B365D] shrink-0 mt-0.5" />
                <span>날짜별 누적 복습 퀴즈와 힌트, 안전한 서버 자동 채점</span>
              </li>
              <li className="flex items-start gap-2.5">
                <BookOpen className="w-4 h-4 text-[#1B365D] shrink-0 mt-0.5" />
                <span>내가 틀린 문제만 자동으로 모아 다시 푸는 오답 노트</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ImageIcon className="w-4 h-4 text-[#1B365D] shrink-0 mt-0.5" />
                <span>실습 차트 갤러리, 이모지 응원 반응, 선생님 픽 추천</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Trophy className="w-4 h-4 text-[#1B365D] shrink-0 mt-0.5" />
                <span>개인 TOP 10 · 내 순위 · 순위 숨기기 · 1~5조 팀별 순위표</span>
              </li>
            </ul>
          </div>
          <div className="pt-5 mt-5 border-t border-[#E2DDD3] text-xs text-[#78716C]">
            모든 학습 기록과 포인트는 관계형 PostgreSQL 데이터베이스에 안전하게 저장됩니다.
          </div>
        </aside>
      </section>
    </main>
  );
};
