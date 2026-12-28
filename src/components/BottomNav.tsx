import React from 'react';
import { Grid2X2, Home, Package, User } from 'lucide-react';
import { COPY, type Lang } from '../data/translations';

export type MobileView = 'home' | 'categories' | 'orders' | 'account';

interface BottomNavProps {
  lang: Lang;
  activeView: MobileView;
  onChange: (view: MobileView) => void;
}

export function BottomNav({ lang, activeView, onChange }: BottomNavProps) {
  const t = COPY[lang];

  const tabs: { id: MobileView; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'home', label: t.home, icon: Home },
    { id: 'categories', label: t.categories, icon: Grid2X2 },
    { id: 'orders', label: t.myOrders, icon: Package },
    { id: 'account', label: t.account, icon: User },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#0A1F5C]/10 bg-white/75 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-white/10 dark:bg-black/60"
    >
      <div className="grid h-[58px] grid-cols-4 items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-[#0A1F5C] dark:text-white'
                  : 'text-slate-500 hover:text-[#0A1F5C] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Icon className={`h-[20px] w-[20px] ${active ? 'stroke-[2.4]' : 'stroke-[1.75]'}`} />
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
