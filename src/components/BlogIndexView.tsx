import { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  Check,
  Copy,
  Search,
  X,
} from 'lucide-react';
import {
  BLOG_CATEGORIES,
  type BlogCategory,
  type BlogPost,
  type SortMode,
} from '../types.ts';
import { ArchivalImage } from './ArchivalImage.tsx';
import { getDisplaySummary, getPostThumbnail } from '../utils/postHelpers.ts';

interface BlogIndexViewProps {
  posts: BlogPost[];
  loading: boolean;
  error: string | null;
  isReaderView?: boolean;
  selectedCategory: 'すべて' | BlogCategory;
  searchQuery: string;
  sortBy: SortMode;
  onCategoryChange: (cat: 'すべて' | BlogCategory) => void;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: SortMode) => void;
  onReorderPosts: (orderedIds: string[]) => Promise<void>;
  onSelectPost: (post: BlogPost) => void;
  onNewPost: () => void;
  onOpenReaderSite?: () => void;
  onRetry: () => void;
}

function formatDateJa(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function CrestEmblem() {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="w-9 h-9 shrink-0 text-[#926C2C]"
      fill="none"
    >
      <circle cx="20" cy="20" r="18.5" stroke="currentColor" strokeWidth="1" strokeOpacity="0.45" />
      <circle cx="20" cy="20" r="15" stroke="#14532D" strokeWidth="1" strokeOpacity="0.65" />
      <path
        d="M20 8L27.5 20L20 32L12.5 20L20 8Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <circle cx="20" cy="20" r="3" fill="#14532D" />
    </svg>
  );
}

export function BlogIndexView({
  posts,
  loading,
  error,
  isReaderView = false,
  selectedCategory,
  searchQuery,
  sortBy,
  onCategoryChange,
  onSearchChange,
  onSortChange,
  onReorderPosts,
  onSelectPost,
  onNewPost,
  onOpenReaderSite,
  onRetry,
}: BlogIndexViewProps) {
  const [isReordering, setIsReordering] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [copiedReaderUrl, setCopiedReaderUrl] = useState(false);

  const handleCopyReaderUrl = async () => {
    const readerUrl = `${window.location.origin}/reader`;
    try {
      await navigator.clipboard.writeText(readerUrl);
      setCopiedReaderUrl(true);
      window.setTimeout(() => setCopiedReaderUrl(false), 2500);
    } catch {
      // Clipboard may be blocked in some contexts; fallback cleanly
    }
  };

  const isDefaultView =
    !isReordering &&
    selectedCategory === 'すべて' &&
    searchQuery.trim() === '' &&
    (sortBy === 'custom' || sortBy === 'newest');

  const leadPost =
    isDefaultView && posts.length > 0 ? posts[0] : null;

  const remainingPosts = leadPost
    ? posts.filter((p) => p.id !== leadPost.id)
    : posts;

  const featureCards = remainingPosts;

  const handleMovePost = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= posts.length || savingOrder) return;
    const next = [...posts];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setSavingOrder(true);
    try {
      await onReorderPosts(next.map((p) => p.id));
    } finally {
      setSavingOrder(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Editorial Masthead Banner (Default Home View) */}
      {isDefaultView && (
        <section
          aria-label="研究記録集の案内"
          className="mb-10 animate-editorial-up"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5">
            <div className="flex items-center gap-4">
              <CrestEmblem />
              <div>
                <p className="text-[11px] font-medium tracking-[0.18em] text-[#7D5B22]">
                  先祖の記憶と系譜を紡ぐ記録帖
                </p>
                <p className="mt-1 font-editorial text-xl sm:text-2xl font-bold text-[#1C1917]">
                  六右衛門/先祖の想いを繋いで系図研究
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#44403C] tabular-nums">
              <span>収録記録 {posts.length}編</span>
              <span aria-hidden="true">·</span>
              <a
                href="https://x.com/senzo116"
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D6CEBE] bg-[#FBF9F5]/92 hover:border-[#14532D] text-[#1C1917] font-medium transition-colors whitespace-nowrap"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="w-3.5 h-3.5 fill-current"
                >
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
                <span>X</span>
                <ArrowUpRight className="w-3 h-3 text-[#78716C] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
              <a
                href="https://note.com/rokuemon116"
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D6CEBE] bg-[#FBF9F5]/92 hover:border-[#14532D] text-[#1C1917] font-medium transition-colors whitespace-nowrap"
              >
                <span className="font-editorial font-bold text-[#14532D]">n</span>
                <span>note</span>
                <ArrowUpRight className="w-3 h-3 text-[#78716C] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>
          </div>

          {/* Double ornamental hairline rule */}
          <div className="space-y-1 animate-hairline">
            <div className="h-[1px] w-full bg-[#1C1917]/25" />
            <div className="h-[1px] w-full bg-gradient-to-r from-[#926C2C]/70 via-[#14532D]/40 to-transparent" />
          </div>

          {!isReaderView && onOpenReaderSite && (
            <div className="mt-4 px-4 py-3 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5]/88 backdrop-blur-[2px] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#44403C]">
                <span className="font-semibold text-[#14532D]">投稿者専用サイト</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>記事の作成・編集・並び替えが行えます</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyReaderUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FBF9F5] hover:bg-[#EFE9DE] border border-[#D6CEBE] rounded-md transition-colors whitespace-nowrap"
                >
                  {copiedReaderUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#14532D]" />
                      <span>URLをコピーしました</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#57534E]" />
                      <span>閲覧者用URLをコピー</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onOpenReaderSite}
                  className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#FBF9F5] bg-[#14532D] hover:bg-[#166534] rounded-md transition-colors whitespace-nowrap"
                >
                  <span>閲覧者用サイトへ飛ぶ</span>
                  <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tier 1: Lead Story Split Hero (when in default unfiltered view) */}
      {leadPost && (
        <section
          aria-label="特集記事"
          style={{ animationDelay: '70ms' }}
          className="animate-editorial-up mb-10 rounded-2xl border border-[#D6CEBE] bg-[#FBF9F5]/92 backdrop-blur-[2px] p-6 sm:p-8 lg:p-10 shadow-[0_18px_42px_-22px_rgba(48,36,20,0.22)] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch"
        >
          <div className="lg:col-span-6 flex flex-col justify-between py-1">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] tabular-nums">
                <span className="font-semibold text-[#926C2C] tracking-wide">
                  巻頭特集
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#14532D]">{leadPost.category}</span>
                {!isReaderView && leadPost.readerHidden && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#78716C]">閲覧用サイト非公開</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{formatDateJa(leadPost.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span>読了 {leadPost.readingTimeMinutes}分</span>
              </div>

              <h1 className="mt-4 font-editorial text-3xl sm:text-4xl lg:text-[40px] font-bold leading-[1.25] text-[#1C1917]">
                {leadPost.title}
              </h1>

              {getDisplaySummary(leadPost) && (
                <p className="mt-4 text-base leading-relaxed text-[#44403C]">
                  {getDisplaySummary(leadPost)}
                </p>
              )}
            </div>

            <div className="mt-8 pt-6 border-t border-[#DFD8CA] flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#57534E]">
                執筆：<span className="font-medium text-[#1C1917]">{leadPost.author}</span>
                {leadPost.authorRole ? ` · ${leadPost.authorRole}` : ''}
              </div>

              <button
                type="button"
                onClick={() => onSelectPost(leadPost)}
                className="group inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#14532D] hover:bg-[#166534] text-[#FBF9F5] rounded-md shadow-xs hover:shadow transition-all duration-200 active:scale-[0.98] whitespace-nowrap"
              >
                <span>この記事を読む</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <button
              type="button"
              onClick={() => onSelectPost(leadPost)}
              className="block w-full h-full text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-xl"
            >
              <ArchivalImage
                src={getPostThumbnail(leadPost)}
                alt={leadPost.title}
                fallbackTitle={leadPost.title}
                aspectClass="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[260px]"
                className="rounded-xl shadow-xs"
                zoomOnHover
              />
            </button>
          </div>
        </section>
      )}

      {/* Compact Editorial Intro Banner when Lead Story is filtered out */}
      {!leadPost && (
        <section className="pb-6 border-b border-[#E2DDD5] flex flex-col sm:flex-row sm:items-end justify-between gap-4 animate-editorial-up">
          <div>
            <p className="text-xs text-[#926C2C] font-medium tracking-wider">
              記事アーカイブ検索
            </p>
            <h1 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-[#1C1917]">
              家系図作成の知恵と実践記録
            </h1>
          </div>
          <p className="text-xs text-[#57534E] tabular-nums">
            該当記事 {posts.length}件
          </p>
        </section>
      )}

      {/* Filter, Search & Sort Toolbar */}
      <section
        aria-label="記事の絞り込みと検索"
        className="py-6 border-b border-[#D6CEBE] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div
          role="tablist"
          aria-label="カテゴリ絞り込み"
          className="flex items-center gap-1 p-1 bg-[#EFE8DA]/90 border border-[#D6CEBE] rounded-lg overflow-x-auto max-w-full"
        >
          {(['すべて', ...BLOG_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => onCategoryChange(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#FBF9F5] text-[#14532D] shadow-xs font-semibold'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="キーワードで記事を探す"
              aria-label="記事を検索"
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#14532D] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="検索をクリア"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="並び替え"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortMode)}
            className="px-3 py-2 text-xs sm:text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md text-[#1C1917] focus:outline-none focus:border-[#14532D] shrink-0"
          >
            <option value="custom">設定した投稿順</option>
            <option value="newest">新しい順</option>
            <option value="oldest">古い順</option>
            <option value="popular">参考になった順</option>
          </select>

          {!isReaderView && (
            <button
              type="button"
              onClick={() => {
                if (!isReordering && sortBy !== 'custom') {
                  onSortChange('custom');
                }
                setIsReordering((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                isReordering
                  ? 'bg-[#14532D] text-[#FBF9F5] border-[#14532D]'
                  : 'bg-[#F2EFE9] text-[#1C1917] border-[#D6CEBE] hover:border-[#14532D]'
              }`}
            >
              {isReordering ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>並べ替え完了</span>
                </>
              ) : (
                <>
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>投稿順を変更</span>
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {/* Manual Reorder Panel */}
      {!isReaderView && isReordering && !loading && !error && (
        <section
          aria-label="記事の投稿順を変更"
          className="my-6 bg-[#F2EFE9] border border-[#E2DDD5] rounded-lg p-5 animate-editorial-up"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2DDD5]">
            <div>
              <h2 className="font-editorial text-lg font-semibold text-[#1C1917]">
                記事の投稿順を変更する
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                「上へ」「下へ」ボタンで記事の表示順を入れ替えられます（先頭の記事が巻頭特集として表示されます）。
              </p>
            </div>
            {savingOrder && (
              <span className="text-xs text-[#14532D] font-medium">保存中...</span>
            )}
          </div>

          {posts.length === 0 ? (
            <p className="py-6 text-sm text-[#78716C]">
              並べ替えできる記事がありません。
            </p>
          ) : (
            <ol className="mt-4 divide-y divide-[#E2DDD5] bg-[#FBF9F5] border border-[#E2DDD5] rounded-md">
              {posts.map((post, idx) => (
                <li
                  key={post.id}
                  className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span className="font-mono text-xs text-[#78716C] tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <div className="min-w-0">
                      <p className="font-editorial text-sm sm:text-base font-semibold text-[#1C1917] truncate">
                        {post.title}
                      </p>
                      <p className="text-xs text-[#57534E] tabular-nums">
                        {post.category} · {formatDateJa(post.createdAt)} · {post.author}
                        {post.readerHidden ? ' · 閲覧用サイト非公開' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      disabled={idx === 0 || savingOrder}
                      onClick={() => handleMovePost(idx, -1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#F2EFE9] hover:bg-[#E7E2D8] border border-[#D6CEBE] rounded text-[#1C1917] disabled:opacity-40"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                      <span>上へ</span>
                    </button>
                    <button
                      type="button"
                      disabled={idx === posts.length - 1 || savingOrder}
                      onClick={() => handleMovePost(idx, 1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#F2EFE9] hover:bg-[#E7E2D8] border border-[#D6CEBE] rounded text-[#1C1917] disabled:opacity-40"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                      <span>下へ</span>
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {/* Error State */}
      {error && (
        <div className="my-10 p-6 bg-[#FEF2F2] border border-[#FCA5A5] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-[#991B1B]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 text-xs font-medium bg-[#991B1B] text-white rounded-md self-start"
          >
            再読み込み
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && !error && (
        <div className="py-16 grid grid-cols-1 md:grid-cols-3 gap-8">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="border border-[#E2DDD5] rounded-xl p-4 space-y-3 bg-[#F2EFE9]/50"
            >
              <div className="aspect-[4/3] bg-[#E7E2D8] rounded" />
              <div className="h-4 w-1/2 bg-[#E7E2D8] rounded" />
              <div className="h-6 w-5/6 bg-[#E7E2D8] rounded" />
              <div className="h-12 w-full bg-[#E7E2D8] rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && posts.length === 0 && (
        <div className="py-16 text-center border-b border-[#E2DDD5] animate-editorial-up">
          <p className="font-editorial text-xl font-semibold text-[#1C1917]">
            {isReaderView && selectedCategory === 'すべて' && searchQuery.trim() === ''
              ? '現在、閲覧者向けに公開されている記事はまだありません'
              : '条件に一致する記事が見つかりませんでした'}
          </p>
          <p className="mt-2 text-sm text-[#57534E]">
            {isReaderView && selectedCategory === 'すべて' && searchQuery.trim() === ''
              ? '新しい記事が公開されるまでしばらくお待ちください。'
              : '検索語句を変えるか、絞り込みを解除してお試しください。'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            {(selectedCategory !== 'すべて' || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('すべて');
                  onSearchChange('');
                }}
                className="px-4 py-2 text-xs sm:text-sm font-medium border border-[#D6CEBE] rounded-md text-[#1C1917] hover:bg-[#F2EFE9]"
              >
                絞り込みを解除
              </button>
            )}
            {!isReaderView && (
              <button
                type="button"
                onClick={onNewPost}
                className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#14532D] text-[#FBF9F5] rounded-md hover:bg-[#166534]"
              >
                記事を投稿する
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tier 2: Secondary Features Grid */}
      {!loading && !error && featureCards.length > 0 && (
        <section aria-label="注目・新着記事" className="py-10">
          <div className="flex items-baseline justify-between mb-6">
            <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1C1917]">
              {isDefaultView ? '収録された記事と記録' : '検索結果'}
            </h2>
            <span className="text-xs text-[#57534E] tabular-nums">
              全 {posts.length} 件の記録
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {featureCards.map((post, idx) => (
              <article
                key={post.id}
                style={{ animationDelay: `${120 + idx * 70}ms` }}
                className="animate-editorial-up editorial-card-lift group flex flex-col justify-between border border-[#D6CEBE] rounded-xl bg-[#FBF9F5]/94 backdrop-blur-[2px] p-5 shadow-[0_6px_20px_-14px_rgba(48,36,20,0.16)] hover:border-[#926C2C]/80"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectPost(post)}
                    className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-lg"
                  >
                    <ArchivalImage
                      src={getPostThumbnail(post)}
                      alt={post.title}
                      fallbackTitle={post.title}
                      aspectClass="aspect-[4/3]"
                      className="rounded-lg"
                      zoomOnHover
                    />
                  </button>

                  <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-[#57534E] tabular-nums">
                    <span className="font-medium text-[#14532D]">{post.category}</span>
                    {!isReaderView && post.readerHidden && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#78716C]">閲覧用サイト非公開</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatDateJa(post.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>読了 {post.readingTimeMinutes}分</span>
                  </div>

                  <h3 className="mt-2 font-editorial text-lg font-bold leading-snug text-[#1C1917]">
                    <button
                      type="button"
                      onClick={() => onSelectPost(post)}
                      className="text-left group-hover:text-[#14532D] transition-colors focus-visible:outline-none focus-visible:underline"
                    >
                      {post.title}
                    </button>
                  </h3>

                  {getDisplaySummary(post) && (
                    <p className="mt-2.5 text-sm leading-relaxed text-[#44403C] line-clamp-3">
                      {getDisplaySummary(post)}
                    </p>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-[#E2DDD5] flex items-center justify-between text-xs text-[#57534E] tabular-nums">
                  <span className="truncate pr-2">{post.author}</span>
                  <button
                    type="button"
                    onClick={() => onSelectPost(post)}
                    className="inline-flex items-center gap-1 font-medium text-[#14532D] shrink-0"
                  >
                    <span>読む</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
