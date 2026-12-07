import React, { useCallback, useEffect, useState } from 'react';
import { Award, Edit2, Image as ImageIcon, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { GalleryPostItem } from '../types';

const EMOJIS = ['👍', '🔥', '💡', '👏'] as const;
const SAMPLE_CHART_IMAGE = '/src/assets/images/data_chart_sample_1796201578494.jpg';

const ResilientImage: React.FC<{ src: string; alt: string; title: string }> = ({
  src,
  alt,
  title,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div className="w-full aspect-[4/3] bg-gradient-to-br from-[#F3EFE6] to-[#E6DFD1] flex flex-col items-center justify-center p-6 text-center border-b border-[#E2DDD3]">
        <ImageIcon className="w-8 h-8 text-[#78716C] mb-2" />
        <p className="font-editorial text-sm font-bold text-[#1A1918] line-clamp-1">{title}</p>
        <p className="text-xs text-[#78716C] mt-1">이미지를 불러올 수 없는 링크입니다</p>
      </div>
    );
  }

  return (
    <div className="w-full aspect-[4/3] bg-[#F3EFE6] border-b border-[#E2DDD3] overflow-hidden">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

export const GalleryView: React.FC = () => {
  const { profile, today, setTotalPoints, notify } = useAuth();
  const [posts, setPosts] = useState<GalleryPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Composer / Edit state
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<GalleryPostItem | null>(null);
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [practiceDate, setPracticeDate] = useState(today || '2026-12-02');
  const [submitting, setSubmitting] = useState(false);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ posts: GalleryPostItem[] }>('/api/gallery');
      setPosts(data.posts);
    } catch (err: any) {
      setError(err.message || '실습 갤러리를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  useEffect(() => {
    if (today) setPracticeDate(today);
  }, [today]);

  const openCreate = () => {
    setEditingPost(null);
    setTitle('');
    setImageUrl('');
    setDescription('');
    setPracticeDate(today || '2026-12-02');
    setComposerOpen(true);
  };

  const openEdit = (post: GalleryPostItem) => {
    setEditingPost(post);
    setTitle(post.title);
    setImageUrl(post.imageUrl);
    setDescription(post.description);
    setPracticeDate(post.practiceDate);
    setComposerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingPost) {
        await apiFetch(`/api/gallery/${editingPost.id}`, {
          method: 'PUT',
          body: JSON.stringify({ title, imageUrl, description }),
        });
        notify('실습 결과물이 수정되었습니다.', 'success');
      } else {
        const res = await apiFetch<{ pointsAwarded: number; totalPoints: number }>('/api/gallery', {
          method: 'POST',
          body: JSON.stringify({ title, imageUrl, description, practiceDate }),
        });
        setTotalPoints(res.totalPoints);
        notify(
          res.pointsAwarded > 0
            ? `실습 결과물 등록 완료! +${res.pointsAwarded}점이 적립되었습니다.`
            : '실습 결과물이 등록되었습니다.',
          'success'
        );
      }
      setComposerOpen(false);
      await loadGallery();
    } catch (err: any) {
      notify(err.message || '저장에 실패했습니다.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (postId: number) => {
    try {
      await apiFetch(`/api/gallery/${postId}`, { method: 'DELETE' });
      notify('실습 글이 삭제되었습니다.', 'info');
      await loadGallery();
    } catch (err: any) {
      notify(err.message || '삭제에 실패했습니다.', 'error');
    }
  };

  const handleToggleReaction = async (postId: number, emoji: string) => {
    try {
      await apiFetch(`/api/gallery/${postId}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      await loadGallery();
    } catch (err: any) {
      notify(err.message || '반응 처리에 실패했습니다.', 'error');
    }
  };

  const handleTeacherPick = async (postId: number) => {
    try {
      const res = await apiFetch<{ post: { isTeacherPick: boolean }; pointsAwarded: number }>(
        `/api/gallery/${postId}/teacher-pick`,
        { method: 'POST' }
      );
      if (res.post.isTeacherPick) {
        notify(
          res.pointsAwarded > 0
            ? '선생님 픽으로 선정되었습니다! 작성자에게 +10점이 지급되었습니다.'
            : '선생님 픽으로 선정되었습니다.',
          'success'
        );
      } else {
        notify('선생님 픽 선정이 해제되었습니다.', 'info');
      }
      await loadGallery();
    } catch (err: any) {
      notify(err.message || '선생님 픽 처리에 실패했습니다.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <section className="newsroom-double-rule bg-white px-5 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#78716C] mb-1">데이터 시각화 화보 섹션</p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-black text-[#1A1918]">
            오늘의 실습 갤러리
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            실습 결과물 등록 +5점(1일 1회) · 동료 이모지 반응 받으면 +1점 · 선생님 픽 +10점
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          실습 결과물 올리기
        </button>
      </section>

      {/* Composer Drawer / Form */}
      {composerOpen && (
        <section className="bg-white border border-[#1A1918] p-5 sm:p-6">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E2DDD3]">
            <h2 className="font-editorial text-lg font-bold text-[#1A1918]">
              {editingPost ? '실습 결과물 수정' : '오늘의 실습 결과물 올리기 (+5점)'}
            </h2>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="p-1 text-[#57534E] hover:text-[#1A1918] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#1A1918] mb-1">제목</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="예: 서울시 구별 카페 수와 유동인구 산점도 분석"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
                />
              </div>
              {!editingPost && (
                <div>
                  <label className="block text-xs font-semibold text-[#1A1918] mb-1">
                    실습 날짜
                  </label>
                  <input
                    type="date"
                    value={practiceDate}
                    onChange={(e) => setPracticeDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
                  />
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[#1A1918]">이미지 링크 (URL)</label>
                <button
                  type="button"
                  onClick={() => setImageUrl(SAMPLE_CHART_IMAGE)}
                  className="text-xs font-medium text-[#1B365D] hover:underline cursor-pointer"
                >
                  예시 차트 이미지 넣기
                </button>
              </div>
              <input
                type="text"
                required
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... (구글 드라이브 공개 이미지 링크, Imgur, GitHub 이미지 주소 등)"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1A1918] mb-1">
                실습 설명 및 발견한 인사이트
              </label>
              <textarea
                required
                rows={3}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="어떤 데이터를 분석했고, 그래프에서 무엇을 발견했는지 친근하게 적어 주세요."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#57534E] border border-[#D6D0C4] rounded cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded cursor-pointer disabled:opacity-50"
              >
                {submitting ? '저장 중...' : editingPost ? '수정 완료' : '갤러리에 게시'}
              </button>
            </div>
          </form>
        </section>
      )}

      {error && (
        <div className="bg-white border border-[#B91C1C] p-5 text-sm text-[#B91C1C]">{error}</div>
      )}

      {loading && (
        <div className="bg-white border border-[#E2DDD3] p-10 text-center text-sm text-[#78716C]">
          실습 갤러리를 불러오고 있습니다...
        </div>
      )}

      {!loading && posts.length === 0 && (
        <div className="bg-white border border-[#E2DDD3] p-12 text-center">
          <ImageIcon className="w-10 h-10 text-[#78716C] mx-auto mb-3" />
          <h2 className="font-editorial text-xl font-bold text-[#1A1918] mb-1">
            첫 번째 실습 결과물의 주인공이 되어 보세요
          </h2>
          <p className="text-sm text-[#57534E] mb-4">
            오늘 수업에서 만든 차트나 표의 이미지 링크와 간단한 설명을 올리면 +5점이 적립됩니다.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded cursor-pointer"
          >
            첫 실습 작품 올리기
          </button>
        </div>
      )}

      {/* Gallery Grid */}
      {!loading && posts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => {
            const canModify = post.isMine || profile?.isAdmin;
            return (
              <article
                key={post.id}
                className="bg-white border border-[#E2DDD3] flex flex-col justify-between"
              >
                <div>
                  <ResilientImage src={post.imageUrl} alt={post.title} title={post.title} />

                  <div className="p-5">
                    {/* Unboxed editorial metadata line */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#78716C] mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[#1A1918]">{post.authorNickname}</span>
                        {post.authorTeam && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{post.authorTeam}조</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{post.practiceDate}</span>
                      </div>

                      {post.isTeacherPick && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C]">
                          <Award className="w-3.5 h-3.5" />
                          선생님 픽
                        </span>
                      )}
                    </div>

                    <h3 className="font-editorial text-lg font-bold text-[#1A1918] mb-2 leading-snug">
                      {post.title}
                    </h3>
                    <p className="text-sm text-[#44403C] whitespace-pre-line leading-relaxed">
                      {post.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-[#EFECE6] space-y-3">
                  {/* Emoji Reactions Bar */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {EMOJIS.map((emoji) => {
                      const active = post.myEmojis.includes(emoji);
                      const count = post.emojiCounts[emoji] ?? 0;
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleToggleReaction(post.id, emoji)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1B365D] text-white border-[#1B365D] font-semibold'
                              : 'bg-[#F9F7F2] text-[#1A1918] border-[#D6D0C4] hover:border-[#1A1918]'
                          }`}
                        >
                          <span>{emoji}</span>
                          <span className="font-mono tabular-nums">{count}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Owner / Admin controls */}
                  {(canModify || profile?.isAdmin) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFECE6] text-xs">
                      {profile?.isAdmin ? (
                        <button
                          type="button"
                          onClick={() => handleTeacherPick(post.id)}
                          className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                            post.isTeacherPick
                              ? 'text-[#B91C1C] hover:underline'
                              : 'text-[#1B365D] hover:underline'
                          }`}
                        >
                          <Award className="w-3.5 h-3.5" />
                          {post.isTeacherPick ? '선생님 픽 해제' : '선생님 픽 선정 (+10점)'}
                        </button>
                      ) : (
                        <span />
                      )}

                      {canModify && (
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openEdit(post)}
                            className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#1A1918] cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            수정
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(post.id)}
                            className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            삭제
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
