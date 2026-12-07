import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit2,
  ExternalLink,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { BoardPostItem, CommentItem } from '../types';

type CategoryTab = 'notice' | 'qna' | 'resource';

const CATEGORY_LABELS: Record<CategoryTab, { title: string; subtitle: string }> = {
  notice: {
    title: '편집국 공지',
    subtitle: '수업 일정, 과제 안내, 편집국 운영 공지를 확인하세요. (관리자 전용 작성)',
  },
  qna: {
    title: '질문 게시판',
    subtitle: '수업과 실습 중 궁금한 점을 묻고 답하세요. 답변이 채택되면 답변자에게 +5점!',
  },
  resource: {
    title: '자료 링크함',
    subtitle: '데이터셋, 시각화 팁, 좋은 기사 링크를 편집국 동료들과 함께 모아 둡니다.',
  },
};

function formatShortDate(iso: string): string {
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

export const BoardView: React.FC = () => {
  const { profile, notify } = useAuth();
  const [category, setCategory] = useState<CategoryTab>('notice');
  const [posts, setPosts] = useState<BoardPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Composer / edit post state
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<BoardPostItem | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [saving, setSaving] = useState(false);

  // Per-post comment inputs & inline comment editing
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [submittingCommentId, setSubmittingCommentId] = useState<number | null>(null);
  const [editingComment, setEditingComment] = useState<{ id: number; content: string } | null>(
    null
  );

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ posts: BoardPostItem[] }>(
        `/api/board?category=${encodeURIComponent(category)}`
      );
      setPosts(data.posts);
    } catch (err: any) {
      setError(err.message || '게시판을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    setComposerOpen(false);
    setEditingPost(null);
    loadPosts();
  }, [loadPosts]);

  const canWriteCurrentCategory = category !== 'notice' || Boolean(profile?.isAdmin);

  const openCreate = () => {
    setEditingPost(null);
    setTitle('');
    setContent('');
    setLinkUrl('');
    setComposerOpen(true);
  };

  const openEdit = (post: BoardPostItem) => {
    setEditingPost(post);
    setTitle(post.title);
    setContent(post.content);
    setLinkUrl(post.linkUrl || '');
    setComposerOpen(true);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingPost) {
        await apiFetch(`/api/board/${editingPost.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            title,
            content,
            linkUrl: linkUrl.trim() || null,
          }),
        });
        notify('게시글이 수정되었습니다.', 'success');
      } else {
        await apiFetch('/api/board', {
          method: 'POST',
          body: JSON.stringify({
            category,
            title,
            content,
            linkUrl: linkUrl.trim() || null,
          }),
        });
        notify('새 게시글이 등록되었습니다.', 'success');
      }
      setComposerOpen(false);
      setEditingPost(null);
      await loadPosts();
    } catch (err: any) {
      notify(err.message || '게시글 저장에 실패했습니다.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePost = async (postId: number) => {
    try {
      await apiFetch(`/api/board/${postId}`, { method: 'DELETE' });
      notify('게시글이 삭제되었습니다.', 'info');
      await loadPosts();
    } catch (err: any) {
      notify(err.message || '게시글 삭제에 실패했습니다.', 'error');
    }
  };

  const handleAddComment = async (postId: number) => {
    const draft = (commentDrafts[postId] || '').trim();
    if (!draft) return;
    setSubmittingCommentId(postId);
    try {
      await apiFetch(`/api/board/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: draft }),
      });
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      notify('댓글이 등록되었습니다.', 'success');
      await loadPosts();
    } catch (err: any) {
      notify(err.message || '댓글 등록에 실패했습니다.', 'error');
    } finally {
      setSubmittingCommentId(null);
    }
  };

  const handleSaveCommentEdit = async () => {
    if (!editingComment || !editingComment.content.trim()) return;
    try {
      await apiFetch(`/api/comments/${editingComment.id}`, {
        method: 'PUT',
        body: JSON.stringify({ content: editingComment.content.trim() }),
      });
      setEditingComment(null);
      notify('댓글이 수정되었습니다.', 'success');
      await loadPosts();
    } catch (err: any) {
      notify(err.message || '댓글 수정에 실패했습니다.', 'error');
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    try {
      await apiFetch(`/api/comments/${commentId}`, { method: 'DELETE' });
      notify('댓글이 삭제되었습니다.', 'info');
      await loadPosts();
    } catch (err: any) {
      notify(err.message || '댓글 삭제에 실패했습니다.', 'error');
    }
  };

  const handleAcceptComment = async (postId: number, comment: CommentItem) => {
    try {
      const res = await apiFetch<{ pointsAwarded: number }>(
        `/api/board/${postId}/comments/${comment.id}/accept`,
        { method: 'POST' }
      );
      notify(
        res.pointsAwarded > 0
          ? `${comment.authorNickname}님의 답변을 채택했습니다! 답변자에게 +5점이 지급되었습니다.`
          : '답변이 채택되었습니다!',
        'success'
      );
      await loadPosts();
    } catch (err: any) {
      notify(err.message || '답변 채택에 실패했습니다.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Category Tabs */}
      <section className="newsroom-double-rule bg-white px-5 sm:px-6 py-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#78716C] mb-1">편집국 소통 게시판</p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-black text-[#1A1918]">
              {CATEGORY_LABELS[category].title}
            </h1>
            <p className="text-sm text-[#57534E] mt-1">{CATEGORY_LABELS[category].subtitle}</p>
          </div>

          {canWriteCurrentCategory && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {category === 'notice'
                ? '공지 작성'
                : category === 'qna'
                  ? '질문 올리기'
                  : '자료 링크 등록'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F3EFE6] border border-[#D6D0C4] rounded w-fit">
          {(['notice', 'qna', 'resource'] as CategoryTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setCategory(tab)}
              className={`px-4 py-1.5 text-xs sm:text-sm font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                category === tab
                  ? 'bg-white text-[#1A1918] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1A1918]'
              }`}
            >
              {tab === 'notice' ? '공지' : tab === 'qna' ? '질문 게시판' : '자료 링크함'}
            </button>
          ))}
        </div>
      </section>

      {/* Post Composer */}
      {composerOpen && (
        <section className="bg-white border border-[#1A1918] p-5 sm:p-6">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E2DDD3]">
            <h2 className="font-editorial text-lg font-bold text-[#1A1918]">
              {editingPost ? '게시글 수정' : `${CATEGORY_LABELS[category].title} 새 글 쓰기`}
            </h2>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="p-1 text-[#57534E] hover:text-[#1A1918] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSavePost} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1A1918] mb-1">제목</label>
              <input
                type="text"
                required
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  category === 'qna'
                    ? '예: 결측치가 많을 때 평균 대신 중앙값을 쓰는 기준이 궁금해요'
                    : category === 'resource'
                      ? '예: 공공데이터포털 무료 데이터셋 모음'
                      : '공지 제목을 입력하세요'
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
              />
            </div>

            {category === 'resource' && (
              <div>
                <label className="block text-xs font-semibold text-[#1A1918] mb-1">
                  자료 링크 URL (필수)
                </label>
                <input
                  type="url"
                  required
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
                />
              </div>
            )}

            {category !== 'resource' && (
              <div>
                <label className="block text-xs font-semibold text-[#1A1918] mb-1">
                  참고 링크 (선택)
                </label>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://... (참고할 웹 페이지가 있다면 입력)"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#1A1918] mb-1">내용</label>
              <textarea
                required
                rows={5}
                maxLength={5000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="내용을 작성해 주세요."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#57534E] border border-[#D6D0C4] rounded cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded cursor-pointer disabled:opacity-50"
              >
                {saving ? '저장 중...' : editingPost ? '수정 저장' : '등록하기'}
              </button>
            </div>
          </form>
        </section>
      )}

      {error && (
        <div className="bg-white border border-[#B91C1C] p-5 text-sm text-[#B91C1C]">{error}</div>
      )}

      {loading && (
        <div className="bg-white border border-[#E2DDD3] p-8 text-center text-sm text-[#78716C]">
          게시글을 불러오고 있습니다...
        </div>
      )}

      {!loading && posts.length === 0 && (
        <div className="bg-white border border-[#E2DDD3] p-12 text-center">
          <MessageSquare className="w-9 h-9 text-[#78716C] mx-auto mb-3" />
          <p className="font-editorial text-lg font-bold text-[#1A1918] mb-1">
            아직 등록된 글이 없습니다
          </p>
          <p className="text-sm text-[#57534E]">
            {category === 'notice'
              ? '편집국장이 공지를 올리면 이곳에 표시됩니다.'
              : '첫 번째 글을 남겨 편집국 동료들과 이야기를 시작해 보세요.'}
          </p>
        </div>
      )}

      {/* Posts List */}
      {!loading && posts.length > 0 && (
        <div className="space-y-6">
          {posts.map((post) => {
            const canModifyPost = post.isMine || Boolean(profile?.isAdmin);
            const canAcceptInPost =
              post.category === 'qna' &&
              !post.acceptedCommentId &&
              (post.isMine || Boolean(profile?.isAdmin));

            return (
              <article key={post.id} className="bg-white border border-[#E2DDD3] p-5 sm:p-7">
                {/* Post metadata row */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#78716C] pb-3 mb-3 border-b border-[#EFECE6]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#1A1918]">
                      {post.authorIsAdmin ? `${post.authorNickname} (관리자)` : post.authorNickname}
                    </span>
                    {post.authorTeam && !post.authorIsAdmin && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{post.authorTeam}조</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatShortDate(post.createdAt)}
                    </span>
                    {post.category === 'qna' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            post.acceptedCommentId
                              ? 'font-semibold text-[#166534]'
                              : 'font-semibold text-[#1B365D]'
                          }
                        >
                          {post.acceptedCommentId ? '답변 채택 완료' : '답변 대기 중'}
                        </span>
                      </>
                    )}
                  </div>

                  {canModifyPost && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEdit(post)}
                        className="inline-flex items-center gap-1 hover:text-[#1A1918] cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        삭제
                      </button>
                    </div>
                  )}
                </div>

                {/* Post title & body */}
                <h2 className="font-editorial text-xl font-bold text-[#1A1918] mb-3 leading-snug">
                  {post.title}
                </h2>
                <p className="text-sm sm:text-[15px] text-[#292524] whitespace-pre-line leading-relaxed max-w-prose">
                  {post.content}
                </p>

                {post.linkUrl && (
                  <div className="mt-4 pt-3 border-t border-[#EFECE6]">
                    <a
                      href={post.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#1B365D] hover:underline break-all"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>{post.linkUrl}</span>
                    </a>
                  </div>
                )}

                {/* Comments Thread */}
                <div className="mt-6 pt-5 border-t border-[#E2DDD3] space-y-4">
                  <div className="text-xs font-semibold text-[#57534E] font-mono tabular-nums">
                    댓글 {post.comments.length}개
                  </div>

                  {post.comments.length > 0 && (
                    <ul className="divide-y divide-[#EFECE6]">
                      {post.comments.map((comment) => {
                        const canModifyComment = comment.isMine || Boolean(profile?.isAdmin);
                        const isEditingThis = editingComment?.id === comment.id;

                        return (
                          <li
                            key={comment.id}
                            className={`py-3.5 ${
                              comment.isAccepted ? 'bg-[#F0FDF4] px-4 -mx-1 border border-[#BBF7D0]' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#78716C] mb-1.5">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[#1A1918]">
                                  {comment.authorIsAdmin
                                    ? `${comment.authorNickname} (관리자)`
                                    : comment.authorNickname}
                                </span>
                                {comment.authorTeam && !comment.authorIsAdmin && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{comment.authorTeam}조</span>
                                  </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatShortDate(comment.createdAt)}
                                </span>
                                {comment.isAccepted && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 font-semibold text-[#166534]">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      채택된 답변 (+5점)
                                    </span>
                                  </>
                                )}
                              </div>

                              <div className="flex items-center gap-3">
                                {canAcceptInPost && comment.userId !== post.userId && (
                                  <button
                                    type="button"
                                    onClick={() => handleAcceptComment(post.id, comment)}
                                    className="font-semibold text-[#166534] hover:underline cursor-pointer"
                                  >
                                    답변 채택 (+5점)
                                  </button>
                                )}
                                {canModifyComment && !isEditingThis && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingComment({
                                          id: comment.id,
                                          content: comment.content,
                                        })
                                      }
                                      className="hover:text-[#1A1918] cursor-pointer"
                                    >
                                      수정
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(comment.id)}
                                      className="text-[#B91C1C] hover:underline cursor-pointer"
                                    >
                                      삭제
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {isEditingThis ? (
                              <div className="flex flex-col sm:flex-row gap-2 mt-2">
                                <input
                                  type="text"
                                  value={editingComment.content}
                                  onChange={(e) =>
                                    setEditingComment({
                                      ...editingComment,
                                      content: e.target.value,
                                    })
                                  }
                                  className="flex-1 px-3 py-1.5 text-sm bg-white border border-[#1B365D] rounded"
                                />
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={handleSaveCommentEdit}
                                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1B365D] rounded cursor-pointer"
                                  >
                                    저장
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingComment(null)}
                                    className="px-3 py-1.5 text-xs border border-[#D6D0C4] rounded cursor-pointer"
                                  >
                                    취소
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm text-[#292524] whitespace-pre-line leading-relaxed">
                                {comment.content}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {/* Add Comment Form */}
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleAddComment(post.id);
                        }
                      }}
                      placeholder={
                        post.category === 'qna'
                          ? '도움이 되는 답변을 남겨 주세요 (채택 시 +5점)'
                          : '댓글을 입력하세요'
                      }
                      className="flex-1 px-3.5 py-2 text-sm bg-[#F9F7F2] border border-[#D6D0C4] rounded focus:outline-none focus:border-[#1B365D]"
                    />
                    <button
                      type="button"
                      disabled={
                        submittingCommentId === post.id || !(commentDrafts[post.id] || '').trim()
                      }
                      onClick={() => handleAddComment(post.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1B365D] hover:bg-[#142947] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                    >
                      <Send className="w-3.5 h-3.5" />
                      등록
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
