import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { NewsArticle } from '../types/news';
import { ArticleMedia } from './ArticleMedia';

interface FeaturedCarouselProps {
  featuredArticles: NewsArticle[];
  briefingArticles: NewsArticle[];
  onOpenArticle: (articleId: string) => void;
}

export const FeaturedCarousel: React.FC<FeaturedCarouselProps> = ({
  featuredArticles,
  briefingArticles,
  onOpenArticle,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (featuredArticles.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % featuredArticles.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [featuredArticles.length]);

  useEffect(() => {
    if (activeIndex >= featuredArticles.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, featuredArticles.length]);

  if (featuredArticles.length === 0) return null;

  const current = featuredArticles[activeIndex];

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) =>
      prev === 0 ? featuredArticles.length - 1 : prev - 1
    );
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev + 1) % featuredArticles.length);
  };

  return (
    <section aria-label="Featured stories" className="mb-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Main Hero Carousel */}
        <div className="lg:col-span-8 flex flex-col">
          <div className="relative group rounded-2xl overflow-hidden bg-slate-900 aspect-[16/10] sm:aspect-[16/9] lg:flex-1 lg:min-h-[380px] shadow-sm">
            <button
              type="button"
              onClick={() => onOpenArticle(current.id)}
              className="absolute inset-0 w-full h-full block text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              aria-label={`Read featured story: ${current.title}`}
            >
              <ArticleMedia
                imageUrl={current.imageUrl}
                imageAlt={current.imageAlt}
                title={current.title}
                category={current.category}
                editorialPlate={current.editorialPlate}
                className="transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 flex flex-col gap-2">
                <p className="text-xs font-medium text-sky-300 tracking-wide">
                  {current.category}
                </p>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-tight [text-wrap:balance] max-w-2xl">
                  {current.title}
                </h1>
                <p className="hidden sm:block text-sm text-slate-200/90 line-clamp-2 max-w-xl">
                  {current.dek}
                </p>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2 text-xs text-slate-300 tabular-nums">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{current.readMinutes} Minute Read</span>
                    <span aria-hidden="true">·</span>
                    <span>{current.publishedAt}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 group-hover:text-sky-200 whitespace-nowrap shrink-0">
                    Read story
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </button>

            {featuredArticles.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrev}
                  className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 items-center justify-center rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  aria-label="Previous featured story"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 items-center justify-center rounded-full bg-slate-950/55 hover:bg-slate-950/80 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  aria-label="Next featured story"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {/* Pagination Indicator Dots matching NewsPro reference */}
          {featuredArticles.length > 1 && (
            <div
              className="flex items-center justify-center gap-1.5 mt-3"
              role="tablist"
              aria-label="Featured story slides"
            >
              {featuredArticles.map((art, index) => {
                const isActive = index === activeIndex;
                return (
                  <button
                    key={art.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Slide ${index + 1}: ${art.title}`}
                    onClick={() => setActiveIndex(index)}
                    className="min-h-[28px] px-1 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
                  >
                    <span
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        isActive
                          ? 'w-5 bg-sky-600 dark:bg-sky-400'
                          : 'w-1.5 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400 dark:hover:bg-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Editorial Sidebar: Top Briefings */}
        <aside className="hidden lg:flex lg:col-span-4 flex-col justify-between bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5">
          <div>
            <div className="flex items-baseline justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Top Briefings
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Morning Edition
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {briefingArticles.slice(0, 4).map((article, idx) => (
                <button
                  key={article.id}
                  type="button"
                  onClick={() => onOpenArticle(article.id)}
                  className="w-full py-3.5 text-left group flex items-start gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg"
                >
                  <span className="text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400 pt-0.5 shrink-0">
                    0{idx + 1}.
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
                      <span>{article.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{article.readMinutes} min</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors line-clamp-2 leading-snug">
                      {article.title}
                    </h3>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Curated by NewsPro Desk</span>
            <span className="tabular-nums">Jan 1, 2027</span>
          </div>
        </aside>
      </div>
    </section>
  );
};
