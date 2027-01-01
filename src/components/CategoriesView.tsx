import React from 'react';
import {
  ArrowRight,
  Atom,
  BookOpen,
  BookText,
  Check,
  Cpu,
  Feather,
  Flag,
  Globe,
  Globe2,
  HeartPulse,
  MessagesSquare,
  Mic,
  Music,
  Newspaper,
  Plane,
  Plus,
  Scale,
  Star,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { NewsArticle, NewsCategory, TopicIconName } from '../types/news';
import { TOPICS_CATALOG } from '../data/articles';

interface CategoriesViewProps {
  articles: NewsArticle[];
  followedTopics: Set<Exclude<NewsCategory, 'Trending'>>;
  onToggleFollow: (topic: Exclude<NewsCategory, 'Trending'>) => void;
  onBrowseCategory: (category: NewsCategory) => void;
}

const TOPIC_ICON_MAP: Record<
  TopicIconName,
  React.ComponentType<{ className?: string }>
> = {
  newspaper: Newspaper,
  flag: Flag,
  trending: TrendingUp,
  plane: Plane,
  trophy: Trophy,
  music: Music,
  globe: Globe2,
  world: Globe,
  scale: Scale,
  star: Star,
  book: BookText,
  bookOpen: BookOpen,
  feather: Feather,
  messages: MessagesSquare,
  mic: Mic,
  cpu: Cpu,
  atom: Atom,
  heart: HeartPulse,
};

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  articles,
  followedTopics,
  onToggleFollow,
  onBrowseCategory,
}) => {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
          Explore Desks & Categories
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Follow desks to tailor your morning briefings, or jump straight into any section.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {TOPICS_CATALOG.map((topic) => {
          const count = articles.filter((a) => a.category === topic.id).length;
          const isFollowed = followedTopics.has(topic.id);
          const Icon = TOPIC_ICON_MAP[topic.icon];

          return (
            <div
              key={topic.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 ${topic.accentClass}`}
                      aria-hidden="true"
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className={`text-base sm:text-lg font-bold ${topic.accentClass}`}>
                        {topic.label}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {count} {count === 1 ? 'story' : 'stories'} published
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleFollow(topic.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      isFollowed
                        ? 'bg-sky-600 text-white hover:bg-sky-700'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                    aria-pressed={isFollowed}
                  >
                    {isFollowed ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Following
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        Follow
                      </>
                    )}
                  </button>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
                  {topic.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onBrowseCategory(topic.id)}
                className="min-h-[40px] pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-sm font-semibold text-slate-800 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
              >
                <span>Open {topic.label} feed</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
