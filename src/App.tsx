import React, { useEffect, useMemo, useState } from 'react';
import { Check, Moon, Plus, Sun } from 'lucide-react';
import {
  CATEGORY_TABS,
  INITIAL_ARTICLES,
  INITIAL_NOTIFICATIONS,
} from './data/articles';
import {
  NavTab,
  NewsCategory,
  NewsNotification,
  ReaderFont,
  ReaderTextSize,
  ThemeMode,
} from './types/news';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { FeaturedCarousel } from './components/FeaturedCarousel';
import { ArticleCard } from './components/ArticleCard';
import { ArticleReader } from './components/ArticleReader';
import { SearchModal } from './components/SearchModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { CategoriesView } from './components/CategoriesView';
import { SavedView } from './components/SavedView';
import { ProfileView } from './components/ProfileView';

const STORAGE_KEYS = {
  theme: 'newspro_theme_v1',
  saved: 'newspro_saved_v1',
  history: 'newspro_history_v1',
  followed: 'newspro_followed_v1',
  font: 'newspro_font_v1',
  textSize: 'newspro_text_size_v1',
};

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedCategory, setSelectedCategory] =
    useState<NewsCategory>('Trending');
  const [sortOrder, setSortOrder] = useState<'popular' | 'latest'>('popular');
  const [openArticleId, setOpenArticleId] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    readJsonStorage<ThemeMode>(STORAGE_KEYS.theme, 'light')
  );
  const [savedList, setSavedList] = useState<string[]>(() =>
    readJsonStorage<string[]>(STORAGE_KEYS.saved, ['art-1'])
  );
  const [historyList, setHistoryList] = useState<string[]>(() =>
    readJsonStorage<string[]>(STORAGE_KEYS.history, [])
  );
  const [followedList, setFollowedList] = useState<
    Exclude<NewsCategory, 'Trending'>[]
  >(() => {
    const stored = readJsonStorage<string[]>(STORAGE_KEYS.followed, [
      'Current Affairs',
      'Business',
      'Africa News',
      'Technology',
    ]);
    return stored.map((item) =>
      item === 'World' ? 'World News' : item
    ) as Exclude<NewsCategory, 'Trending'>[];
  });
  const [readerFont, setReaderFont] = useState<ReaderFont>(() =>
    readJsonStorage<ReaderFont>(STORAGE_KEYS.font, 'serif')
  );
  const [readerTextSize, setReaderTextSize] = useState<ReaderTextSize>(() =>
    readJsonStorage<ReaderTextSize>(STORAGE_KEYS.textSize, 'standard')
  );
  const [notifications, setNotifications] = useState<NewsNotification[]>(
    INITIAL_NOTIFICATIONS
  );

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = (dark: boolean) => {
      root.classList.toggle('dark', dark);
    };

    if (themeMode === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(mq.matches);
      const handler = (e: MediaQueryListEvent) => applyTheme(e.matches);
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }

    applyTheme(themeMode === 'dark');
  }, [themeMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(themeMode));
      window.localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(savedList));
      window.localStorage.setItem(
        STORAGE_KEYS.history,
        JSON.stringify(historyList)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.followed,
        JSON.stringify(followedList)
      );
      window.localStorage.setItem(STORAGE_KEYS.font, JSON.stringify(readerFont));
      window.localStorage.setItem(
        STORAGE_KEYS.textSize,
        JSON.stringify(readerTextSize)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    themeMode,
    savedList,
    historyList,
    followedList,
    readerFont,
    readerTextSize,
  ]);

  const savedIds = useMemo(() => new Set(savedList), [savedList]);
  const followedTopics = useMemo(() => new Set(followedList), [followedList]);
  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const featuredArticles = useMemo(
    () => INITIAL_ARTICLES.filter((a) => a.isFeatured),
    []
  );

  const briefingArticles = useMemo(
    () => INITIAL_ARTICLES.slice(1, 5),
    []
  );

  const feedArticles = useMemo(() => {
    const base =
      selectedCategory === 'Trending'
        ? INITIAL_ARTICLES
        : INITIAL_ARTICLES.filter((a) => a.category === selectedCategory);

    return [...base].sort((a, b) => {
      if (sortOrder === 'latest') {
        return b.publishedTimestamp - a.publishedTimestamp;
      }
      return b.viewsCount - a.viewsCount;
    });
  }, [selectedCategory, sortOrder]);

  const savedArticles = useMemo(
    () =>
      savedList
        .map((id) => INITIAL_ARTICLES.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [savedList]
  );

  const historyArticles = useMemo(
    () =>
      historyList
        .map((id) => INITIAL_ARTICLES.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [historyList]
  );

  const activeArticle = useMemo(
    () => INITIAL_ARTICLES.find((a) => a.id === openArticleId) ?? null,
    [openArticleId]
  );

  const relatedArticles = useMemo(() => {
    if (!activeArticle) return [];
    const sameCategory = INITIAL_ARTICLES.filter(
      (a) => a.id !== activeArticle.id && a.category === activeArticle.category
    );
    const others = INITIAL_ARTICLES.filter(
      (a) => a.id !== activeArticle.id && a.category !== activeArticle.category
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [activeArticle]);

  const handleOpenArticle = (articleId: string) => {
    setOpenArticleId(articleId);
    setHistoryList((prev) => [
      articleId,
      ...prev.filter((id) => id !== articleId),
    ]);
  };

  const handleToggleSave = (articleId: string) => {
    setSavedList((prev) =>
      prev.includes(articleId)
        ? prev.filter((id) => id !== articleId)
        : [articleId, ...prev]
    );
  };

  const handleToggleFollow = (topic: Exclude<NewsCategory, 'Trending'>) => {
    setFollowedList((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const handleSelectTab = (tab: NavTab) => {
    setOpenArticleId(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleLogoClick = () => {
    setOpenArticleId(null);
    setActiveTab('home');
    setSelectedCategory('Trending');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectCategory = (category: NewsCategory) => {
    setOpenArticleId(null);
    setActiveTab('home');
    setSelectedCategory(category);
  };

  const handleQuickToggleTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    setThemeMode(isCurrentlyDark ? 'light' : 'dark');
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleOpenNotification = (notif: NewsNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, unread: false } : n))
    );
    handleOpenArticle(notif.articleId);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Header
        activeTab={activeTab}
        unreadCount={unreadCount}
        onSelectTab={handleSelectTab}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onLogoClick={handleLogoClick}
      />

      <main className="flex-1 pb-20 md:pb-12">
        {activeArticle ? (
          <ArticleReader
            article={activeArticle}
            relatedArticles={relatedArticles}
            isSaved={savedIds.has(activeArticle.id)}
            savedIds={savedIds}
            readerFont={readerFont}
            readerTextSize={readerTextSize}
            onChangeFont={setReaderFont}
            onChangeTextSize={setReaderTextSize}
            onBack={() => setOpenArticleId(null)}
            onToggleSave={handleToggleSave}
            onOpenArticle={handleOpenArticle}
          />
        ) : activeTab === 'categories' ? (
          <CategoriesView
            articles={INITIAL_ARTICLES}
            followedTopics={followedTopics}
            onToggleFollow={handleToggleFollow}
            onBrowseCategory={handleSelectCategory}
          />
        ) : activeTab === 'saved' ? (
          <SavedView
            savedArticles={savedArticles}
            historyArticles={historyArticles}
            savedIds={savedIds}
            onOpenArticle={handleOpenArticle}
            onToggleSave={handleToggleSave}
            onExploreTrending={() => {
              setActiveTab('home');
              setSelectedCategory('Trending');
            }}
          />
        ) : activeTab === 'profile' ? (
          <ProfileView
            themeMode={themeMode}
            readerFont={readerFont}
            readerTextSize={readerTextSize}
            savedCount={savedList.length}
            historyCount={historyList.length}
            followedTopics={followedTopics}
            onChangeTheme={setThemeMode}
            onChangeFont={setReaderFont}
            onChangeTextSize={setReaderTextSize}
            onToggleFollow={handleToggleFollow}
            onClearHistory={() => setHistoryList([])}
          />
        ) : (
          <>
            {/* Horizontal Category Tabs + Quick Theme Toggle */}
            <div className="bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 transition-colors">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
                <div
                  className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar"
                  role="tablist"
                  aria-label="News categories"
                >
                  {CATEGORY_TABS.map((category) => {
                    const isActive = selectedCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setSelectedCategory(category)}
                        className={`relative py-3 text-sm whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-t ${
                          isActive
                            ? 'text-sky-600 dark:text-sky-400 font-semibold'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                        }`}
                      >
                        {category}
                        {isActive && (
                          <span
                            className="absolute inset-x-0 bottom-0 h-0.5 bg-sky-600 dark:bg-sky-400 rounded-full"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleQuickToggleTheme}
                  className="min-h-[36px] min-w-[36px] px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  aria-label="Toggle light or dark appearance"
                  title="Switch Light / Dark mode"
                >
                  <Sun className="w-4 h-4 hidden dark:block text-amber-400" />
                  <Moon className="w-4 h-4 block dark:hidden text-slate-600" />
                  <span className="hidden sm:inline">
                    {themeMode === 'dark' ? 'Light' : 'Dark'}
                  </span>
                </button>
              </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
              {selectedCategory === 'Trending' ? (
                <FeaturedCarousel
                  featuredArticles={featuredArticles}
                  briefingArticles={briefingArticles}
                  onOpenArticle={handleOpenArticle}
                />
              ) : (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
                      {selectedCategory}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      {feedArticles.length}{' '}
                      {feedArticles.length === 1 ? 'report' : 'reports'} in this desk
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleFollow(selectedCategory)}
                    aria-pressed={followedTopics.has(selectedCategory)}
                    className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      followedTopics.has(selectedCategory)
                        ? 'bg-sky-600 text-white hover:bg-sky-700'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    {followedTopics.has(selectedCategory) ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Following {selectedCategory}
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        Follow {selectedCategory}
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Popular Posts / Section Feed */}
              <section aria-label="Article feed">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="relative pb-1.5">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50">
                      {selectedCategory === 'Trending'
                        ? 'Popular Posts'
                        : `Latest in ${selectedCategory}`}
                    </h2>
                    <span
                      className="absolute left-0 bottom-0 w-10 h-0.5 bg-sky-600 dark:bg-sky-400 rounded-full"
                      aria-hidden="true"
                    />
                  </div>

                  <div
                    className="inline-flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg"
                    role="group"
                    aria-label="Sort articles"
                  >
                    <button
                      type="button"
                      onClick={() => setSortOrder('popular')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        sortOrder === 'popular'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      Popular
                    </button>
                    <button
                      type="button"
                      onClick={() => setSortOrder('latest')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        sortOrder === 'latest'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      Latest
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
                  {feedArticles.map((article) => (
                    <ArticleCard
                      key={article.id}
                      article={article}
                      isSaved={savedIds.has(article.id)}
                      onOpen={handleOpenArticle}
                      onToggleSave={handleToggleSave}
                    />
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </main>

      <footer className="hidden md:block border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>© 2027 NewsPro Editorial Network. Independent journalism and daily briefings.</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleSelectTab('home')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              Front Page
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('categories')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              Desks
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('saved')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              Saved Library
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('profile')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              Preferences
            </button>
          </div>
        </div>
      </footer>

      <BottomNav
        activeTab={activeTab}
        savedCount={savedList.length}
        onSelectTab={handleSelectTab}
      />

      <SearchModal
        isOpen={isSearchOpen}
        articles={INITIAL_ARTICLES}
        onClose={() => setIsSearchOpen(false)}
        onSelectArticle={handleOpenArticle}
        onSelectCategory={handleSelectCategory}
      />

      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        notifications={notifications}
        onClose={() => setIsNotificationsOpen(false)}
        onMarkAllRead={handleMarkAllRead}
        onOpenNotification={handleOpenNotification}
      />
    </div>
  );
}
