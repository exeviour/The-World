import React from 'react';
import { Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import {
  NewsCategory,
  ReaderFont,
  ReaderTextSize,
  ThemeMode,
} from '../types/news';
import { TOPICS_CATALOG } from '../data/articles';

interface ProfileViewProps {
  themeMode: ThemeMode;
  readerFont: ReaderFont;
  readerTextSize: ReaderTextSize;
  savedCount: number;
  historyCount: number;
  followedTopics: Set<Exclude<NewsCategory, 'Trending'>>;
  onChangeTheme: (mode: ThemeMode) => void;
  onChangeFont: (font: ReaderFont) => void;
  onChangeTextSize: (size: ReaderTextSize) => void;
  onToggleFollow: (topic: Exclude<NewsCategory, 'Trending'>) => void;
  onClearHistory: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  themeMode,
  readerFont,
  readerTextSize,
  savedCount,
  historyCount,
  followedTopics,
  onChangeTheme,
  onChangeFont,
  onChangeTextSize,
  onToggleFollow,
  onClearHistory,
}) => {
  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
          Reader Preferences
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Customize NewsPro appearance, reading typography, and followed topics.
        </p>
      </div>

      {/* Summary Metrics Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stories Read
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {historyCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Saved Library
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {savedCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Desks Followed
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {followedTopics.size}
          </p>
        </div>
      </div>

      {/* Appearance & Typography */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Color Appearance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Switch between crisp daylight Light mode and low-glare Dark mode.
            </p>
          </div>
          <div
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start"
            role="radiogroup"
            aria-label="Color theme"
          >
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={themeMode === id}
                onClick={() => onChangeTheme(id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  themeMode === id
                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Article Typeface
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose modern geometric Sans or long-form editorial Serif prose.
            </p>
          </div>
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start">
            {(
              [
                { id: 'sans', label: 'Geometric Sans' },
                { id: 'serif', label: 'Editorial Serif' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeFont(opt.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  readerFont === opt.id
                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Reader Text Scale
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Adjust default body size inside the article view.
            </p>
          </div>
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start">
            {(
              [
                { id: 'compact', label: 'Compact' },
                { id: 'standard', label: 'Standard' },
                { id: 'large', label: 'Large' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeTextSize(opt.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  readerTextSize === opt.id
                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Followed Topics Management */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Followed Desks
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Prioritize stories from selected sections in your feed.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {TOPICS_CATALOG.map((topic) => {
            const active = followedTopics.has(topic.id);
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onToggleFollow(topic.id)}
                aria-pressed={active}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-sky-600 border-sky-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-400'
                }`}
              >
                {topic.label}
              </button>
            );
          })}
        </div>

        {historyCount > 0 && (
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Clear local reading history ({historyCount} entries)
            </span>
            <button
              type="button"
              onClick={onClearHistory}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear History
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
