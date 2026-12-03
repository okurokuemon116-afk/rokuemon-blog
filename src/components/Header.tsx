import { useEffect, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';

export type ActiveRoute = 'home' | 'compose' | 'read';
export type SiteMode = 'author' | 'reader';

interface HeaderProps {
  siteMode: SiteMode;
  activeRoute: ActiveRoute;
  isProfileActive?: boolean;
  onNavigate: (route: ActiveRoute) => void;
  onOpenProfile: () => void;
  onNewPost: () => void;
  onOpenReaderSite: () => void;
}

export function Header({
  siteMode,
  activeRoute,
  isProfileActive = false,
  onNavigate,
  onOpenProfile,
  onNewPost,
  onOpenReaderSite,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavClick = (route: ActiveRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const handleProfileClick = () => {
    onOpenProfile();
    setMobileMenuOpen(false);
  };

  const isProfileTabActive = activeRoute === 'read' && isProfileActive;
  const isHomeActive =
    activeRoute === 'home' || (activeRoute === 'read' && !isProfileActive);

  return (
    <header
      className={`sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-md border-b transition-shadow duration-300 ${
        isScrolled
          ? 'border-[#D6CEBE] shadow-[0_8px_24px_-16px_rgba(28,25,23,0.16)]'
          : 'border-[#E2DDD5]'
      }`}
    >
      {/* Subtle antique forest-and-gold binding line at top edge */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-[#14532D] via-[#B68D40] to-[#14532D]"
      />

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="font-editorial text-sm sm:text-lg lg:text-xl font-bold tracking-tight text-[#1C1917] hover:text-[#14532D] transition-colors truncate max-w-[260px] sm:max-w-none shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D]"
        >
          六右衛門/先祖の想いを繋いで系図研究
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="メインナビゲーション"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#57534E]"
        >
          <button
            type="button"
            onClick={handleProfileClick}
            className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] ${
              isProfileTabActive
                ? 'text-[#14532D] font-semibold'
                : 'hover:text-[#1C1917]'
            }`}
          >
            プロフィール
            <span
              className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-gradient-to-r from-[#14532D] to-[#B68D40] transition-transform duration-300 origin-left ${
                isProfileTabActive ? 'scale-x-100' : 'scale-x-0'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] ${
              isHomeActive
                ? 'text-[#14532D] font-semibold'
                : 'hover:text-[#1C1917]'
            }`}
          >
            記事一覧
            <span
              className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-gradient-to-r from-[#14532D] to-[#B68D40] transition-transform duration-300 origin-left ${
                isHomeActive ? 'scale-x-100' : 'scale-x-0'
              }`}
            />
          </button>

          {siteMode === 'author' && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenReaderSite();
              }}
              className="group relative py-1 inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-[#57534E] hover:text-[#14532D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D]"
            >
              <span>閲覧者用サイト</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#926C2C] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          )}
        </nav>

        {/* Zone 3: Primary action (Author site only) or Menu button */}
        <div className="flex items-center gap-3 shrink-0">
          {siteMode === 'author' && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNewPost();
              }}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs sm:text-sm font-medium text-[#FBF9F5] bg-[#14532D] hover:bg-[#166534] rounded-md shadow-xs hover:shadow transition-all duration-200 active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#14532D]"
            >
              記事を投稿する
            </button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'メニューを閉じる' : 'メニューを開く'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#1C1917] hover:bg-[#F2EFE9] rounded-md transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E2DDD5] bg-[#FBF9F5] px-4 py-4 space-y-2 animate-editorial-in">
          <button
            type="button"
            onClick={handleProfileClick}
            className={`block w-full text-left px-3 py-2.5 text-sm rounded-md transition-colors ${
              isProfileTabActive
                ? 'bg-[#F2EFE9] text-[#14532D] font-semibold'
                : 'text-[#1C1917] hover:bg-[#F2EFE9]'
            }`}
          >
            プロフィール
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className={`block w-full text-left px-3 py-2.5 text-sm rounded-md transition-colors ${
              isHomeActive
                ? 'bg-[#F2EFE9] text-[#14532D] font-semibold'
                : 'text-[#1C1917] hover:bg-[#F2EFE9]'
            }`}
          >
            記事一覧
          </button>

          {siteMode === 'author' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenReaderSite();
                }}
                className="flex items-center justify-between w-full text-left px-3 py-2.5 text-sm rounded-md text-[#1C1917] hover:bg-[#F2EFE9] transition-colors"
              >
                <span>閲覧者用サイトへ飛ぶ</span>
                <ArrowUpRight className="w-4 h-4 text-[#926C2C]" />
              </button>
              <div className="pt-2 border-t border-[#E2DDD5]">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNewPost();
                  }}
                  className="w-full px-4 py-2.5 text-sm font-medium text-[#FBF9F5] bg-[#14532D] hover:bg-[#166534] rounded-md transition-colors"
                >
                  記事を投稿する
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </header>
  );
}
