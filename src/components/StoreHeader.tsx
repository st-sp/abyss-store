import React from 'react';
import { Globe, LayoutDashboard, LogIn, Moon, Package, Search, Sun, User as UserIcon } from 'lucide-react';
import type { User } from 'firebase/auth';
import { COPY, type Lang } from '../data/translations';

interface StoreHeaderProps {
  lang: Lang;
  dark: boolean;
  user: User | null;
  ordersCount: number;
  activeView: 'home' | 'categories' | 'orders' | 'account' | 'admin';
  showDashboard?: boolean;
  onGoHome: () => void;
  onOpenServices?: () => void;
  onOpenSearch: () => void;
  onOpenOrders: () => void;
  onOpenDashboard?: () => void;
  onAuthAction: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}

export function StoreHeader({
  lang,
  dark,
  user,
  ordersCount,
  activeView,
  showDashboard = false,
  onGoHome,
  onOpenServices,
  onOpenSearch,
  onOpenOrders,
  onOpenDashboard,
  onAuthAction,
  onToggleLang,
  onToggleTheme,
}: StoreHeaderProps) {
  const t = COPY[lang];
  const [onLightArea, setOnLightArea] = React.useState(false);

  React.useEffect(() => {
    const check = () => {
      if (dark) {
        setOnLightArea(false);
        return;
      }
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const docHeight = document.documentElement.scrollHeight;
      // On tall pages in light mode, past ~42% of document height the gradient becomes light
      const headerDocY = window.scrollY + 32;
      setOnLightArea(docHeight > 900 && headerDocY / docHeight > 0.44 && maxScroll > 200);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [dark, activeView]);

  const useDarkText = !dark && onLightArea;

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-sm transition-colors duration-200 ${
        useDarkText
          ? 'border-[#0A1F5C]/10 bg-transparent text-[#0A1533]'
          : 'border-white/12 bg-transparent text-white'
      }`}
    >
      <div className="mx-auto flex h-[54px] max-w-6xl items-center justify-between gap-1.5 px-2.5 sm:h-[64px] sm:gap-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex min-w-0 shrink items-center gap-2 rounded-lg py-1 text-start whitespace-nowrap transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:shrink-0 sm:gap-2.5"
        >
          <img
            src="/abyss-anchor-icon.png"
            alt="Abyss Store"
            className={`h-8 w-8 shrink-0 rounded-lg bg-[#0A1F5C] object-contain ring-1 sm:h-9 sm:w-9 ${
              useDarkText ? 'ring-[#0A1F5C]/20' : 'ring-white/25'
            }`}
          />
          <span className="truncate text-sm font-bold tracking-tight sm:text-lg">
            {t.brand}
          </span>
        </button>

        {/* Actions */}
        <nav
          aria-label="Store actions"
          className="flex shrink-0 items-center gap-0.5 sm:gap-2"
        >
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={t.searchAria}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 sm:h-10 sm:w-auto sm:gap-2 sm:px-3 ${
              useDarkText
                ? 'text-[#0A1533]/85 hover:bg-[#0A1F5C]/10 hover:text-[#0A1533] focus-visible:outline-[#0A1F5C]'
                : 'text-white/90 hover:bg-white/12 hover:text-white focus-visible:outline-white'
            }`}
          >
            <Search className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" />
            <span className="hidden text-xs font-medium whitespace-nowrap lg:inline">
              {lang === 'ar' ? 'بحث' : 'Search'}
            </span>
          </button>

          {onOpenServices && (
            <button
              type="button"
              onClick={onOpenServices}
              className={`hidden h-10 shrink-0 items-center rounded-xl px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 sm:flex ${
                useDarkText
                  ? 'text-[#0A1533]/85 hover:bg-[#0A1F5C]/10 hover:text-[#0A1533] focus-visible:outline-[#0A1F5C]'
                  : 'text-white/90 hover:bg-white/12 hover:text-white focus-visible:outline-white'
              }`}
            >
              <span>{t.services}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenOrders}
            className={`hidden h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 sm:flex ${
              useDarkText
                ? activeView === 'orders'
                  ? 'bg-[#0A1F5C]/12 text-[#0A1533] focus-visible:outline-[#0A1F5C]'
                  : 'text-[#0A1533]/85 hover:bg-[#0A1F5C]/10 hover:text-[#0A1533] focus-visible:outline-[#0A1F5C]'
                : activeView === 'orders'
                  ? 'bg-white/20 text-white focus-visible:outline-white'
                  : 'text-white/90 hover:bg-white/12 hover:text-white focus-visible:outline-white'
            }`}
          >
            <Package className="h-[18px] w-[18px]" />
            <span>{t.myOrders}</span>
            {user && ordersCount > 0 && (
              <span className="tabular-nums opacity-85">({ordersCount})</span>
            )}
          </button>

          {showDashboard && onOpenDashboard && (
            <button
              type="button"
              onClick={onOpenDashboard}
              aria-label={lang === 'ar' ? 'لوحة التحكم' : 'Dashboard'}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 sm:h-10 sm:w-auto sm:gap-1.5 sm:px-3 ${
                useDarkText
                  ? activeView === 'admin'
                    ? 'bg-[#0A1F5C]/15 text-[#0A1533] focus-visible:outline-[#0A1F5C]'
                    : 'text-[#0A1533]/85 hover:bg-[#0A1F5C]/10 hover:text-[#0A1533] focus-visible:outline-[#0A1F5C]'
                  : activeView === 'admin'
                    ? 'bg-white/25 text-white focus-visible:outline-white'
                    : 'text-white/90 hover:bg-white/12 hover:text-white focus-visible:outline-white'
              }`}
            >
              <LayoutDashboard className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" />
              <span className="hidden text-xs font-medium whitespace-nowrap md:inline">
                {lang === 'ar' ? 'الإدارة' : 'Admin'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLang}
            aria-label="Switch language"
            className={`flex h-9 min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 sm:h-10 sm:min-w-[40px] sm:px-2 sm:text-xs ${
              useDarkText
                ? 'text-[#0A1533]/85 hover:bg-[#0A1F5C]/10 hover:text-[#0A1533] focus-visible:outline-[#0A1F5C]'
                : 'text-white/90 hover:bg-white/12 hover:text-white focus-visible:outline-white'
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span>{t.langSwitchLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={dark ? t.themeToLight : t.themeToDark}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 sm:h-10 sm:w-10 ${
              useDarkText
                ? 'text-[#0A1533]/85 hover:bg-[#0A1F5C]/10 hover:text-[#0A1533] focus-visible:outline-[#0A1F5C]'
                : 'text-white/90 hover:bg-white/12 hover:text-white focus-visible:outline-white'
            }`}
          >
            {dark ? <Sun className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" /> : <Moon className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" />}
          </button>

          <button
            type="button"
            onClick={onAuthAction}
            className={`flex h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold whitespace-nowrap transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 sm:h-10 sm:gap-1.5 sm:px-4 sm:text-xs ${
              useDarkText
                ? 'bg-[#0A1F5C] text-white hover:bg-[#13328A] focus-visible:outline-[#0A1F5C]'
                : 'bg-white text-[#0A1F5C] hover:bg-white/90 focus-visible:outline-white'
            }`}
          >
            {user ? (
              <>
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || t.account}
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="h-4 w-4" />
                )}
                <span className="hidden max-w-[60px] truncate min-[400px]:inline sm:max-w-[100px]">
                  {user.displayName?.split(' ')[0] || t.account}
                </span>
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{t.signIn}</span>
              </>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
