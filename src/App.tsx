import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ArticleReader } from './components/ArticleReader.tsx';
import { BlogIndexView } from './components/BlogIndexView.tsx';
import { Header, type ActiveRoute, type SiteMode } from './components/Header.tsx';
import { PostComposer } from './components/PostComposer.tsx';
import { PostStartChoiceModal } from './components/PostStartChoiceModal.tsx';
import {
  reconcileAndRestoreWithServer,
  recordDeletedPostBackup,
  saveCustomOrderBackup,
  savePostBackup,
} from './utils/localBackup.ts';
import type {
  BlogCategory,
  BlogPost,
  PostDraftPayload,
  SortMode,
} from './types.ts';

function detectSiteModeFromLocation(): SiteMode {
  if (typeof window === 'undefined') return 'author';
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  if (path === '/reader' || path.startsWith('/reader/') || params.get('mode') === 'reader') {
    return 'reader';
  }
  return 'author';
}

function getPostIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('post');
}

export default function App() {
  const [siteMode, setSiteMode] = useState<SiteMode>(() =>
    detectSiteModeFromLocation()
  );
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('home');

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<'すべて' | BlogCategory>('すべて');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('custom');

  const [activePostId, setActivePostId] = useState<string | null>(() =>
    getPostIdFromLocation()
  );
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);
  const [importedDraft, setImportedDraft] = useState<PostDraftPayload | null>(null);
  const [importedFileName, setImportedFileName] = useState<string | null>(null);
  const [choiceModalOpen, setChoiceModalOpen] = useState(false);

  const isReaderView = siteMode === 'reader';
  const hasReconciledRef = useRef(false);

  const fetchPosts = useCallback(
    async (
      cat: 'すべて' | BlogCategory,
      q: string,
      sort: SortMode,
      mode: SiteMode
    ) => {
      setLoading(true);
      setError(null);
      try {
        if (!hasReconciledRef.current) {
          hasReconciledRef.current = true;
          const fullRes = await fetch('/api/posts?sort=custom');
          if (fullRes.ok) {
            const fullData = (await fullRes.json()) as { posts: BlogPost[] };
            await reconcileAndRestoreWithServer(
              Array.isArray(fullData.posts) ? fullData.posts : [],
              mode === 'reader'
            );
          }
        }

        const params = new URLSearchParams();
        if (cat !== 'すべて') params.set('category', cat);
        if (q.trim()) params.set('q', q.trim());
        params.set('sort', sort);
        if (mode === 'reader') params.set('audience', 'reader');

        const res = await fetch(`/api/posts?${params.toString()}`);
        if (!res.ok) {
          throw new Error('記事一覧の読み込みに失敗しました。');
        }
        const data = (await res.json()) as { posts: BlogPost[] };
        setPosts(Array.isArray(data.posts) ? data.posts : []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : '記事データの取得中にエラーが発生しました。'
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchPosts(selectedCategory, searchQuery, sortBy, siteMode);
  }, [selectedCategory, searchQuery, sortBy, siteMode, fetchPosts]);

  // Sync browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const nextMode = detectSiteModeFromLocation();
      const nextPostId = getPostIdFromLocation();
      setSiteMode(nextMode);
      setActivePostId(nextPostId);
      setActiveRoute(nextPostId ? 'read' : 'home');
      setEditingPost(null);
      setImportedDraft(null);
      setImportedFileName(null);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Open initial post if URL has ?post=...
  useEffect(() => {
    if (!loading && activePostId && activeRoute === 'home') {
      const exists = posts.some((p) => p.id === activePostId);
      if (exists) {
        setActiveRoute('read');
      } else {
        setActivePostId(null);
      }
    }
  }, [loading, activePostId, activeRoute, posts]);

  const activePost = useMemo(
    () => posts.find((p) => p.id === activePostId) ?? null,
    [posts, activePostId]
  );

  const profilePost = useMemo(
    () =>
      posts.find((p) => p.id === 'post-jikoshoukai' || p.title === '自己紹介') ??
      null,
    [posts]
  );

  const isProfileActive = Boolean(
    activeRoute === 'read' &&
      activePost &&
      (activePost.id === 'post-jikoshoukai' || activePost.title === '自己紹介')
  );

  const updateUrl = (mode: SiteMode, postId: string | null) => {
    const basePath = mode === 'reader' ? '/reader' : '/';
    const url = postId ? `${basePath}?post=${encodeURIComponent(postId)}` : basePath;
    window.history.pushState({}, '', url);
  };

  const handleNavigate = (route: ActiveRoute) => {
    if (route === 'home') {
      setActiveRoute('home');
      setActivePostId(null);
      setEditingPost(null);
      setImportedDraft(null);
      setImportedFileName(null);
      updateUrl(siteMode, null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (route === 'compose' && !isReaderView) {
      setChoiceModalOpen(true);
    }
  };

  const handleOpenProfile = async () => {
    if (profilePost) {
      setActivePostId(profilePost.id);
      setActiveRoute('read');
      updateUrl(siteMode, profilePost.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Fetch unfiltered if current filter hid the profile post
    try {
      const audienceParam = isReaderView ? '?audience=reader' : '';
      const res = await fetch(`/api/posts/post-jikoshoukai${audienceParam}`);
      if (res.ok) {
        const data = (await res.json()) as { post?: BlogPost };
        if (data.post) {
          setSelectedCategory('すべて');
          setSearchQuery('');
          setActivePostId(data.post.id);
          setActiveRoute('read');
          updateUrl(siteMode, data.post.id);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }
    } catch {
      // Fall back to home if unavailable
    }

    handleNavigate('home');
  };

  const handleSelectPost = (post: BlogPost) => {
    setActivePostId(post.id);
    setActiveRoute('read');
    updateUrl(siteMode, post.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReaderSite = () => {
    setSiteMode('reader');
    setActiveRoute('home');
    setActivePostId(null);
    setEditingPost(null);
    setImportedDraft(null);
    setImportedFileName(null);
    updateUrl('reader', null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToAuthorSite = () => {
    setSiteMode('author');
    setActiveRoute('home');
    setActivePostId(null);
    updateUrl('author', null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewPost = () => {
    if (isReaderView) return;
    setChoiceModalOpen(true);
  };

  const handleCreateFreshPost = () => {
    setChoiceModalOpen(false);
    setEditingPost(null);
    setImportedDraft(null);
    setImportedFileName(null);
    setActiveRoute('compose');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleImportDraftFromFile = (draft: PostDraftPayload, filename: string) => {
    setChoiceModalOpen(false);
    setEditingPost(null);
    setImportedDraft(draft);
    setImportedFileName(filename);
    setActiveRoute('compose');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditPost = (post: BlogPost) => {
    if (isReaderView) return;
    setEditingPost(post);
    setImportedDraft(null);
    setImportedFileName(null);
    setActiveRoute('compose');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUseAsTemplate = (post: BlogPost) => {
    if (isReaderView) return;
    setEditingPost(null);
    setImportedDraft({
      title: `${post.title}（改訂メモ）`,
      category: post.category,
      author: post.author,
      authorRole: post.authorRole,
      summary: post.summary,
      content: post.content,
      coverImage: post.coverImage,
      coverCaption: post.coverCaption,
      checklist: [...post.checklist],
      sources: [...post.sources],
      treeDiagram: post.treeDiagram
        ? {
            ...post.treeDiagram,
            nodes: post.treeDiagram.nodes.map((n) => ({ ...n })),
          }
        : null,
      readerHidden: false,
    });
    setImportedFileName(null);
    setActiveRoute('compose');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitPost = async (payload: PostDraftPayload, editingId?: string) => {
    const url = editingId ? `/api/posts/${encodeURIComponent(editingId)}` : '/api/posts';
    const method = editingId ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || '記事の保存に失敗しました。');
    }

    const data = (await res.json()) as { post: BlogPost };
    await savePostBackup(data.post);
    if (!editingId) {
      const nextOrder = [data.post.id, ...posts.filter((p) => p.id !== data.post.id).map((p) => p.id)];
      await saveCustomOrderBackup(nextOrder);
    }
    await fetchPosts(selectedCategory, searchQuery, sortBy, siteMode);

    setEditingPost(null);
    setImportedDraft(null);
    setImportedFileName(null);
    setActivePostId(data.post.id);
    setActiveRoute('read');
    updateUrl(siteMode, data.post.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeletePost = async (id: string) => {
    const res = await fetch(`/api/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw new Error('記事の削除に失敗しました。');
    }
    await recordDeletedPostBackup(id);
    await saveCustomOrderBackup(posts.filter((p) => p.id !== id).map((p) => p.id));
    await fetchPosts(selectedCategory, searchQuery, sortBy, siteMode);
    setActivePostId(null);
    setActiveRoute('home');
    updateUrl(siteMode, null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHelpful = async (id: string) => {
    const res = await fetch(`/api/posts/${encodeURIComponent(id)}/helpful`, {
      method: 'POST',
    });
    if (!res.ok) return;
    const data = (await res.json()) as { helpfulCount: number };
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const updated = { ...p, helpfulCount: data.helpfulCount };
        void savePostBackup(updated);
        return updated;
      })
    );
  };

  const handleAddComment = async (id: string, author: string, body: string) => {
    const res = await fetch(`/api/posts/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author, body }),
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || 'コメントの投稿に失敗しました。');
    }
    const data = (await res.json()) as { comments: BlogPost['comments'] };
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const updated = { ...p, comments: data.comments };
        void savePostBackup(updated);
        return updated;
      })
    );
  };

  const handleReorderPosts = async (orderedIds: string[]) => {
    const res = await fetch('/api/posts/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds }),
    });
    if (!res.ok) {
      throw new Error('並び順の保存に失敗しました。');
    }
    const data = (await res.json()) as { posts: BlogPost[] };
    await saveCustomOrderBackup(orderedIds);
    if (Array.isArray(data.posts)) {
      setPosts(data.posts);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        siteMode={siteMode}
        activeRoute={activeRoute}
        isProfileActive={isProfileActive}
        onNavigate={handleNavigate}
        onOpenProfile={handleOpenProfile}
        onNewPost={handleStartNewPost}
        onOpenReaderSite={handleOpenReaderSite}
      />

      <main className="flex-1">
        {activeRoute === 'compose' && !isReaderView ? (
          <PostComposer
            key={
              editingPost?.id ??
              (importedFileName ? `import-${importedFileName}` : 'new-post')
            }
            initialPost={editingPost}
            importedDraft={importedDraft}
            importedFileName={importedFileName}
            onCancel={() => {
              if (editingPost) {
                setActivePostId(editingPost.id);
                setActiveRoute('read');
                updateUrl(siteMode, editingPost.id);
              } else {
                handleNavigate('home');
              }
            }}
            onSubmit={handleSubmitPost}
          />
        ) : activeRoute === 'read' && activePost ? (
          <ArticleReader
            post={activePost}
            isReaderView={isReaderView}
            onBack={() => handleNavigate('home')}
            onEdit={handleEditPost}
            onDelete={handleDeletePost}
            onHelpful={handleHelpful}
            onAddComment={handleAddComment}
            onUseAsTemplate={handleUseAsTemplate}
          />
        ) : (
          <BlogIndexView
            posts={posts}
            loading={loading}
            error={error}
            isReaderView={isReaderView}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            sortBy={sortBy}
            onCategoryChange={setSelectedCategory}
            onSearchChange={setSearchQuery}
            onSortChange={setSortBy}
            onReorderPosts={handleReorderPosts}
            onSelectPost={handleSelectPost}
            onNewPost={handleStartNewPost}
            onOpenReaderSite={handleOpenReaderSite}
            onRetry={() => fetchPosts(selectedCategory, searchQuery, sortBy, siteMode)}
          />
        )}
      </main>

      <footer className="border-t border-[#D6CEBE] bg-[#FBF9F5]/90 backdrop-blur-xs mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#57534E]">
          <div>
            <p className="font-editorial text-sm font-semibold text-[#1C1917]">
              六右衛門/先祖の想いを繋いで系図研究
            </p>
            <p className="mt-1">
              戸籍調査・お墓参り・聞き取りを通じて先祖の記録を未来へ繋ぐ研究ノート
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleOpenProfile}
              className="hover:text-[#14532D] transition-colors"
            >
              プロフィール
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="hover:text-[#14532D] transition-colors"
            >
              記事一覧
            </button>
            <a
              href="https://x.com/senzo116"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#14532D] transition-colors"
            >
              <span>X</span>
              <ArrowUpRight className="w-3 h-3" />
            </a>
            <a
              href="https://note.com/rokuemon116"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#14532D] transition-colors"
            >
              <span>note</span>
              <ArrowUpRight className="w-3 h-3" />
            </a>
            {isReaderView && (
              <button
                type="button"
                onClick={handleBackToAuthorSite}
                className="text-[#78716C] hover:text-[#14532D] underline underline-offset-4 transition-colors"
              >
                投稿者サイトへ
              </button>
            )}
          </div>
        </div>
      </footer>

      <PostStartChoiceModal
        open={choiceModalOpen}
        onClose={() => setChoiceModalOpen(false)}
        onCreateNew={handleCreateFreshPost}
        onImportFromFile={handleImportDraftFromFile}
      />
    </div>
  );
}
