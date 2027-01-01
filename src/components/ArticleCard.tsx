import React from 'react';
import { ArrowRight, Bookmark, Calendar, Clock } from 'lucide-react';
import { NewsArticle } from '../types/news';
import { ArticleMedia } from './ArticleMedia';

interface ArticleCardProps {
  article: NewsArticle;
  isSaved: boolean;
  onOpen: (articleId: string) => void;
  onToggleSave: (articleId: string) => void;
}

export const ArticleCard: React.FC<ArticleCardProps> = ({
  article,
  isSaved,
  onOpen,
  onToggleSave,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(article.id);
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(article.id)}
      onKeyDown={handleKeyDown}
      aria-label={`Read full story: ${article.title}`}
      className="group cursor-pointer bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700/80 p-3.5 sm:p-4 transition-colors duration-200 flex items-stretch gap-3.5 sm:gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
    >
      <div className="w-28 h-24 sm:w-32 sm:h-28 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
        <ArticleMedia
          imageUrl={article.imageUrl}
          imageAlt={article.imageAlt}
          title={article.title}
          category={article.category}
          editorialPlate={article.editorialPlate}
          className="transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[15px] sm:text-base font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors leading-snug line-clamp-2 [text-wrap:balance]">
              {article.title}
            </h3>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(article.id);
              }}
              className={`min-h-[36px] min-w-[36px] -mt-1 -mr-1 flex items-center justify-center rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                isSaved
                  ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60'
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              aria-label={isSaved ? 'Remove from saved stories' : 'Save story'}
              aria-pressed={isSaved}
            >
              <Bookmark
                className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`}
              />
            </button>
          </div>

          {/* Unboxed clean metadata (Zero-Pill Discipline) */}
          <div className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            <span className="font-medium text-sky-700 dark:text-sky-400">
              {article.category}
            </span>
            {article.subtopics.slice(0, 2).map((sub) => (
              <React.Fragment key={sub}>
                <span aria-hidden="true">·</span>
                <span>{sub}</span>
              </React.Fragment>
            ))}
          </div>

          <p className="hidden sm:line-clamp-1 text-xs text-slate-600 dark:text-slate-400 mt-1.5">
            {article.dek}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mt-2.5 tabular-nums">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {article.readMinutes} min
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap truncate">
              <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {article.publishedAt}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap shrink-0">
            Full story
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
};
