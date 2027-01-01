import React, { useState } from 'react';
import { Bookmark, Clock } from 'lucide-react';
import { NewsArticle } from '../types/news';
import { ArticleCard } from './ArticleCard';

interface SavedViewProps {
  savedArticles: NewsArticle[];
  historyArticles: NewsArticle[];
  savedIds: Set<string>;
  onOpenArticle: (articleId: string) => void;
  onToggleSave: (articleId: string) => void;
  onExploreTrending: () => void;
}

export const SavedView: React.FC<SavedViewProps> = ({
  savedArticles,
  historyArticles,
  savedIds,
  onOpenArticle,
  onToggleSave,
  onExploreTrending,
}) => {
  const [subTab, setSubTab] = useState<'saved' | 'history'>('saved');
  const activeList = subTab === 'saved' ? savedArticles : historyArticles;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
            Reading Library
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Your bookmarked briefings and recently opened articles.
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start"
          role="tablist"
          aria-label="Library sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'saved'}
            onClick={() => setSubTab('saved')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
              subTab === 'saved'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Saved ({savedArticles.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'history'}
            onClick={() => setSubTab('history')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
              subTab === 'history'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Recently Read ({historyArticles.length})
          </button>
        </div>
      </div>

      {activeList.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 py-14 px-6 text-center max-w-xl mx-auto mt-6">
          <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center mx-auto mb-3">
            {subTab === 'saved' ? (
              <Bookmark className="w-5 h-5" />
            ) : (
              <Clock className="w-5 h-5" />
            )}
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {subTab === 'saved'
              ? 'No saved stories yet'
              : 'No reading history yet'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 mb-5">
            {subTab === 'saved'
              ? 'Tap the bookmark icon on any story card to keep it handy for offline reading.'
              : 'Stories you open from the feed will appear here for quick reference.'}
          </p>
          <button
            type="button"
            onClick={onExploreTrending}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            Explore Trending Stories
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
          {activeList.map((article) => (
            <ArticleCard
              key={article.id}
              article={article}
              isSaved={savedIds.has(article.id)}
              onOpen={onOpenArticle}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      )}
    </section>
  );
};
