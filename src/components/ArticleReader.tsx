import { useEffect, useState } from 'react';
import { ArrowLeft, BookmarkCheck, CheckSquare, Edit3, Square, Trash2 } from 'lucide-react';
import type { BlogPost } from '../types.ts';
import { FamilyTreeDiagram } from './FamilyTreeDiagram.tsx';
import { ProseRenderer } from './ProseRenderer.tsx';

interface ArticleReaderProps {
  post: BlogPost;
  isReaderView?: boolean;
  onBack: () => void;
  onEdit: (post: BlogPost) => void;
  onDelete: (id: string) => Promise<void>;
  onHelpful: (id: string) => Promise<void>;
  onAddComment: (id: string, author: string, body: string) => Promise<void>;
  onUseAsTemplate: (post: BlogPost) => void;
}

function formatDateJa(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function ArticleReader({
  post,
  isReaderView = false,
  onBack,
  onEdit,
  onDelete,
  onHelpful,
  onAddComment,
  onUseAsTemplate,
}: ArticleReaderProps) {
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [hasVotedHelpful, setHasVotedHelpful] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [coverImageError, setCoverImageError] = useState(false);

  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    setCoverImageError(false);
  }, [post.id, post.coverImage]);

  useEffect(() => {
    const updateProgress = () => {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(0);
        return;
      }
      const ratio = Math.min(1, Math.max(0, window.scrollY / docHeight));
      setReadProgress(ratio);
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    return () => window.removeEventListener('scroll', updateProgress);
  }, [post.id]);

  const toggleChecklist = (idx: number) => {
    setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleHelpfulClick = async () => {
    if (hasVotedHelpful) return;
    setHasVotedHelpful(true);
    await onHelpful(post.id);
  };

  const handleDeleteConfirm = async () => {
    setIsDeleting(true);
    try {
      await onDelete(post.id);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError(null);
    if (!commentAuthor.trim() || !commentBody.trim()) {
      setCommentError('お名前とコメント内容の両方を入力してください。');
      return;
    }
    setCommentSubmitting(true);
    try {
      await onAddComment(post.id, commentAuthor.trim(), commentBody.trim());
      setCommentAuthor('');
      setCommentBody('');
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : 'コメントの投稿に失敗しました。'
      );
    } finally {
      setCommentSubmitting(false);
    }
  };

  return (
    <>
      {/* Subtle forest-and-gold reading progress bar */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-50 h-[2.5px] pointer-events-none origin-left bg-gradient-to-r from-[#14532D] via-[#926C2C] to-[#B68D40]"
        style={{ transform: `scaleX(${readProgress})` }}
      />
      <article className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-editorial-up">
        {/* Top Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E2DDD5]">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-[#57534E] hover:text-[#1C1917] transition-colors min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>記事一覧へ戻る</span>
          </button>

          {!isReaderView && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onEdit(post)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] bg-[#F2EFE9] hover:bg-[#E7E2D8] border border-[#E2DDD5] rounded-md transition-colors whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>編集する</span>
              </button>

              {!confirmingDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#7F1D1D] hover:bg-[#FEE2E2]/50 border border-[#E2DDD5] rounded-md transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>削除</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-md">
                  <span className="text-xs text-[#7F1D1D]">本当に削除しますか？</span>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleDeleteConfirm}
                    className="px-2.5 py-1 text-xs font-medium bg-[#991B1B] text-white rounded hover:bg-[#7F1D1D] disabled:opacity-50"
                  >
                    {isDeleting ? '削除中' : '確定'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="px-2 py-1 text-xs text-[#57534E] hover:text-[#1C1917]"
                  >
                    取消
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Cover Image Hero at Top with Black Translucent Scrim & Centered White Title */}
        {post.coverImage ? (
          <figure className="mt-8 mb-10">
            <div className="relative w-full min-h-[280px] sm:min-h-[380px] lg:min-h-[440px] rounded-xl overflow-hidden border border-[#DFD8CA] bg-[#1C1917] flex items-center justify-center">
              {!coverImageError && (
                <img
                  src={post.coverImage}
                  alt={post.title}
                  referrerPolicy="no-referrer"
                  onError={() => setCoverImageError(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-black/35"
              />
              <header className="relative z-10 w-full px-6 sm:px-12 py-12 sm:py-16 flex flex-col items-center justify-center text-center">
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-white/85 tabular-nums">
                  <span className="font-medium text-white">{post.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>公開 {formatDateJa(post.createdAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>読了目安 {post.readingTimeMinutes}分</span>
                </div>

                <h1 className="mt-4 font-editorial text-2xl sm:text-4xl lg:text-[42px] font-bold leading-[1.3] text-white max-w-3xl drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
                  {post.title}
                </h1>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm text-white/90">
                  <span>執筆：</span>
                  <span className="font-medium text-white">{post.author}</span>
                  {post.authorRole && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-white/80">{post.authorRole}</span>
                    </>
                  )}
                </div>
              </header>
            </div>
            {post.coverCaption && (
              <figcaption className="mt-2.5 text-xs font-editorial italic text-[#57534E] text-center">
                {post.coverCaption}
              </figcaption>
            )}
          </figure>
        ) : (
          <header className="mt-8 mb-10 pb-8 border-b border-[#E2DDD5] max-w-2xl mx-auto text-center">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#57534E] tabular-nums">
              <span className="font-medium text-[#14532D]">{post.category}</span>
              <span aria-hidden="true">·</span>
              <span>公開 {formatDateJa(post.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span>読了目安 {post.readingTimeMinutes}分</span>
            </div>

            <h1 className="mt-4 font-editorial text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.25] text-[#1C1917]">
              {post.title}
            </h1>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm text-[#57534E]">
              <span>執筆：</span>
              <span className="font-medium text-[#1C1917]">{post.author}</span>
              {post.authorRole && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{post.authorRole}</span>
                </>
              )}
            </div>
          </header>
        )}

        {/* Centered Main Article Column */}
        <div className="max-w-2xl mx-auto">
          <ProseRenderer content={post.content} />

          {post.treeDiagram && post.treeDiagram.nodes.length > 0 && (
            <div className="mt-10">
              <FamilyTreeDiagram diagram={post.treeDiagram} />
            </div>
          )}

          {/* Checklist & Sources (Centered below main prose when present) */}
          {(post.checklist.length > 0 || post.sources.length > 0) && (
            <div className="mt-12 space-y-6">
              {post.checklist.length > 0 && (
                <div className="bg-[#F2EFE9] border border-[#E2DDD5] rounded-lg p-5 sm:p-6">
                  <h2 className="font-editorial text-base font-semibold text-[#1C1917] pb-3 border-b border-[#E2DDD5]">
                    実践チェックリスト
                  </h2>
                  <ul className="mt-3 space-y-2.5">
                    {post.checklist.map((item, idx) => {
                      const checked = !!checkedItems[idx];
                      return (
                        <li key={idx}>
                          <button
                            type="button"
                            onClick={() => toggleChecklist(idx)}
                            className="w-full flex items-start gap-2.5 text-left text-sm leading-snug py-1 group"
                          >
                            {checked ? (
                              <CheckSquare className="w-4 h-4 text-[#14532D] shrink-0 mt-0.5" />
                            ) : (
                              <Square className="w-4 h-4 text-[#78716C] group-hover:text-[#1C1917] shrink-0 mt-0.5" />
                            )}
                            <span
                              className={
                                checked ? 'line-through text-[#78716C]' : 'text-[#292524]'
                              }
                            >
                              {item}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {post.sources.length > 0 && (
                <div className="border border-[#E2DDD5] bg-[#FBF9F5] rounded-lg p-5 sm:p-6">
                  <h2 className="font-editorial text-base font-semibold text-[#1C1917] pb-3 border-b border-[#E2DDD5]">
                    参照資料・典拠メモ
                  </h2>
                  <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#57534E] list-decimal pl-4">
                    {post.sources.map((src, idx) => (
                      <li key={idx}>{src}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}

          {/* Post Actions Footer */}
          <div className="mt-12 pt-6 border-t border-[#E2DDD5] flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={handleHelpfulClick}
              disabled={hasVotedHelpful}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium border transition-colors ${
                hasVotedHelpful
                  ? 'bg-[#14532D] text-[#FBF9F5] border-[#14532D]'
                  : 'bg-[#F2EFE9] text-[#1C1917] border-[#E2DDD5] hover:border-[#14532D]'
              }`}
            >
              <BookmarkCheck className="w-4 h-4" />
              <span>{hasVotedHelpful ? '参考になりました' : 'この記事が参考になった'}</span>
              <span className="font-mono tabular-nums ml-1">({post.helpfulCount})</span>
            </button>

            {!isReaderView && (
              <button
                type="button"
                onClick={() => onUseAsTemplate(post)}
                className="text-sm font-medium text-[#14532D] hover:underline underline-offset-4 py-2"
              >
                この構成をもとに自分の調査記録を書く
              </button>
            )}
          </div>

          {/* Comments Section */}
          <section className="mt-12 pt-8 border-t border-[#E2DDD5]">
            <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
              読者からの記録・質問（<span className="tabular-nums">{post.comments.length}</span>件）
            </h2>

            {post.comments.length > 0 ? (
              <div className="mt-6 divide-y divide-[#E2DDD5]">
                {post.comments.map((cmt) => (
                  <div key={cmt.id} className="py-5">
                    <div className="flex items-center gap-2 text-xs text-[#57534E] tabular-nums">
                      <span className="font-semibold text-[#1C1917] text-sm">
                        {cmt.author}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateJa(cmt.createdAt)}</span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#292524]">
                      {cmt.body}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[#78716C]">
                まだコメントはありません。調査上の疑問や実践した感想をお寄せください。
              </p>
            )}

            <form
              onSubmit={handleCommentSubmit}
              className="mt-8 bg-[#F2EFE9] border border-[#E2DDD5] rounded-lg p-5 space-y-4"
            >
              <h3 className="font-editorial text-base font-semibold text-[#1C1917]">
                コメント・調査メモを残す
              </h3>
              {commentError && (
                <p className="text-xs text-[#991B1B]" role="alert">
                  {commentError}
                </p>
              )}
              <div>
                <label
                  htmlFor="comment-author"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  お名前
                </label>
                <input
                  id="comment-author"
                  type="text"
                  value={commentAuthor}
                  onChange={(e) => setCommentAuthor(e.target.value)}
                  placeholder="例：田中 太郎"
                  className="w-full sm:max-w-xs px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md text-[#1C1917] focus:outline-none focus:border-[#14532D]"
                />
              </div>
              <div>
                <label
                  htmlFor="comment-body"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  コメント内容
                </label>
                <textarea
                  id="comment-body"
                  rows={3}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="記事の方法を試してみた結果や質問などを記入してください"
                  className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md text-[#1C1917] focus:outline-none focus:border-[#14532D]"
                />
              </div>
              <button
                type="submit"
                disabled={commentSubmitting}
                className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#14532D] hover:bg-[#166534] text-[#FBF9F5] rounded-md transition-colors disabled:opacity-50"
              >
                {commentSubmitting ? '送信中...' : 'コメントを投稿する'}
              </button>
            </form>
          </section>
        </div>
      </article>
    </>
  );
}
