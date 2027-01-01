import React from 'react';
import { Bell, Search } from 'lucide-react';
import { NavTab } from '../types/news';

interface HeaderProps {
  activeTab: NavTab;
  unreadCount: number;
  onSelectTab: (tab: NavTab) => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onLogoClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  unreadCount,
  onSelectTab,
  onOpenSearch,
  onOpenNotifications,
  onLogoClick,
}) => {
  const navItems: { id: NavTab; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'categories', label: 'Categories' },
    { id: 'saved', label: 'Saved' },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg py-1"
          aria-label="NewsPro Home"
        >
          <span
            className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-slate-100 flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4">
              <path
                d="M6 18V6h2.8l5.4 7.7V6H17v12h-2.8L8.8 10.3V18H6z"
                className="fill-white dark:fill-slate-900"
              />
              <rect x="16" y="6" width="2.5" height="5.5" className="fill-sky-500" />
            </svg>
          </span>
          <span className="text-lg sm:text-xl font-bold tracking-tight text-sky-600 dark:text-sky-400">
            NewsPro
          </span>
        </button>

        {/* Zone 2: Desktop Navigation Links (5 concise single-line links) */}
        <nav
          className="hidden md:flex items-center gap-7"
          aria-label="Primary navigation"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-t ${
                  isActive
                    ? 'border-sky-600 dark:border-sky-400 text-slate-900 dark:text-white font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenNotifications}
            className="relative text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
          >
            Alerts
            {unreadCount > 0 && (
              <span className="ml-1.5 text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                ({unreadCount})
              </span>
            )}
          </button>
        </nav>

        {/* Zone 3: Primary Action (Search on desktop, Search + Alerts on mobile) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="min-h-[44px] min-w-[44px] md:min-w-0 md:px-4 md:py-2 md:min-h-[40px] flex items-center justify-center gap-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 md:bg-slate-100 md:dark:bg-slate-800 md:hover:bg-slate-200 md:dark:hover:bg-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            aria-label="Search articles"
          >
            <Search className="w-5 h-5 md:w-4 md:h-4 text-sky-600 dark:text-sky-400" />
            <span className="hidden md:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            className="md:hidden relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
          >
            <Bell className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            {unreadCount > 0 && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-sky-600 dark:bg-sky-400 ring-2 ring-white dark:ring-slate-900" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
