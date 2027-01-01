import React from 'react';
import { Bookmark, Home, LayoutGrid, Radio, User } from 'lucide-react';
import { NavTab } from '../types/news';

interface BottomNavProps {
  activeTab: NavTab;
  savedCount: number;
  onSelectTab: (tab: NavTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  savedCount,
  onSelectTab,
}) => {
  const tabs: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'categories', label: 'Desks', icon: LayoutGrid },
    { id: 'studio', label: 'Studio', icon: Radio },
    { id: 'saved', label: 'Saved', icon: Bookmark },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 transition-colors"
      aria-label="Mobile bottom navigation"
    >
      <div className="h-full max-w-md mx-auto grid grid-cols-5 items-center gap-0.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center rounded-xl px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                isActive
                  ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="text-[10px] leading-tight mt-0.5 whitespace-nowrap">
                {tab.id === 'saved' && savedCount > 0 && !isActive
                  ? `Saved (${savedCount})`
                  : tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
