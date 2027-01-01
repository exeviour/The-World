import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Moon, Plus, RefreshCw, Sun } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  CATEGORY_TABS,
  INITIAL_ARTICLES,
  INITIAL_NOTIFICATIONS,
} from './data/articles';
import {
  NavTab,
  NewsArticle,
  NewsCategory,
  NewsNotification,
  ReaderFont,
  ReaderTextSize,
  RssFeedInfo,
  ThemeMode,
} from './types/news';
import {
  auth,
  deleteCloudArticle,
  fetchPublishedArticles,
  fetchUserPreferences,
  fetchUserSavedIds,
  isUserAdmin,
  publishArticleToCloud,
  saveUserBookmark,
  saveUserPreferences,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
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
import { StudioView } from './components/StudioView';

const STORAGE_KEYS = {
  theme: 'newspro_theme_v1',
  saved: 'newspro_saved_v1',
  history: 'newspro_history_v1',
  followed: 'newspro_followed_v1',
  font: 'newspro_font_v1',
  textSize: 'newspro_text_size_v1',
  enabledFeeds: 'newspro_enabled_feeds_v1',
  autoRefresh: 'newspro_auto_refresh_v1',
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
  const [sortOrder, setSortOrder] = useState<'popular' | 'latest'>('latest');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'live' | 'cloud'>('all');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  // Firebase Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Dynamic articles layers: Firestore cloud + NewsAPI + live RSS + live web briefings + curated editorial
  const [cloudArticles, setCloudArticles] = useState<NewsArticle[]>([]);
  const [liveRssArticles, setLiveRssArticles] = useState<NewsArticle[]>([]);
  const [newsApiArticles, setNewsApiArticles] = useState<NewsArticle[]>([]);
  const [briefingArticlesCache, setBriefingArticlesCache] = useState<NewsArticle[]>([]);
  const [hydratedBodies, setHydratedBodies] = useState<Record<string, string[]>>({});

  // Live RSS feed configuration
  const [feedsCatalog, setFeedsCatalog] = useState<RssFeedInfo[]>([]);
  const [enabledFeedIds, setEnabledFeedIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(STORAGE_KEYS.enabledFeeds, [
      'bbc-africa',
      'bbc-world',
      'bbc-business',
      'bbc-tech',
      'bbc-sport',
      'allafrica-zimbabwe',
    ])
  );
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(() =>
    readJsonStorage<boolean>(STORAGE_KEYS.autoRefresh, true)
  );
  const [rssSyncing, setRssSyncing] = useState(false);
  const [rssError, setRssError] = useState<string | null>(null);
  const [lastRssSyncAt, setLastRssSyncAt] = useState<number | null>(null);

  // NewsAPI sync state (configured strictly via server env NEWS_API_KEY)
  const [newsApiConfigured, setNewsApiConfigured] = useState(false);
  const [newsApiSyncing, setNewsApiSyncing] = useState(false);
  const [newsApiError, setNewsApiError] = useState<string | null>(null);
  const [lastNewsApiSyncAt, setLastNewsApiSyncAt] = useState<number | null>(null);

  const [openArticleId, setOpenArticleId] = useState<string | null>(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#story/')) {
      return hash.slice('#story/'.length) || null;
    }
    return null;
  });

  // Preferences & Library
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

  // Merge all articles cleanly (deduped by id, preferring cloud -> briefing -> NewsAPI -> live RSS -> curated)
  const allArticles = useMemo(() => {
    const map = new Map<string, NewsArticle>();
    for (const a of INITIAL_ARTICLES) map.set(a.id, a);
    for (const a of liveRssArticles) map.set(a.id, a);
    for (const a of newsApiArticles) map.set(a.id, a);
    for (const a of briefingArticlesCache) map.set(a.id, a);
    for (const a of cloudArticles) map.set(a.id, a);
    return Array.from(map.values()).map((art) => {
      const fullBody = hydratedBodies[art.id];
      if (fullBody && fullBody.length >= 2) {
        return {
          ...art,
          body: fullBody,
          readMinutes: Math.max(
            2,
            Math.min(20, Math.ceil(fullBody.join(' ').length / 900) + 1)
          ),
        };
      }
      return art;
    });
  }, [cloudArticles, liveRssArticles, newsApiArticles, briefingArticlesCache, hydratedBodies]);

  // Sync URL hash for browser Back/Forward
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#story/')) {
        setOpenArticleId(hash.slice('#story/'.length) || null);
      } else {
        setOpenArticleId(null);
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const navigateToArticle = (articleId: string | null) => {
    setOpenArticleId(articleId);
    const targetHash = articleId ? `#story/${articleId}` : '';
    if (window.location.hash !== targetHash) {
      if (targetHash) {
        window.location.hash = targetHash;
      } else {
        window.history.pushState(
          null,
          '',
          window.location.pathname + window.location.search
        );
      }
    }
  };

  // Startup Firestore connection check + Auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        try {
          const [cloudSaved, cloudPrefs] = await Promise.all([
            fetchUserSavedIds(nextUser.uid),
            fetchUserPreferences(nextUser.uid),
          ]);
          if (cloudSaved.length > 0) {
            setSavedList((prev) => Array.from(new Set([...cloudSaved, ...prev])));
          }
          if (cloudPrefs) {
            setThemeMode(cloudPrefs.themeMode);
            setReaderFont(cloudPrefs.readerFont);
            setReaderTextSize(cloudPrefs.readerTextSize);
            if (cloudPrefs.followedTopics.length > 0) {
              setFollowedList(cloudPrefs.followedTopics);
            }
          }
        } catch (err) {
          console.error('Could not sync user profile:', err);
        }
      }
    });
    return () => unsub();
  }, []);

  // Load published cloud articles from Firestore once on startup
  useEffect(() => {
    let active = true;
    fetchPublishedArticles()
      .then((items) => {
        if (active) setCloudArticles(items);
      })
      .catch((err) => {
        console.error('Could not load cloud articles:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load RSS feed catalog & NewsAPI availability from Express backend
  useEffect(() => {
    let active = true;
    fetch('/api/live/feeds')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.feeds)) {
          setFeedsCatalog(data.feeds as RssFeedInfo[]);
        }
        setNewsApiConfigured(Boolean(data.newsApiConfigured));
      })
      .catch(() => {
        // Non-fatal; app remains usable with curated & cloud stories
      });
    return () => {
      active = false;
    };
  }, []);

  const syncLiveRss = useCallback(
    async (force = false) => {
      setRssSyncing(true);
      setRssError(null);
      try {
        const res = await fetch('/api/live/rss', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            feedIds: enabledFeedIds,
            force,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not sync live news feeds.');
        }
        const incoming = Array.isArray(data.articles)
          ? (data.articles as NewsArticle[])
          : [];
        setLiveRssArticles(incoming);
        setLastRssSyncAt(typeof data.fetchedAt === 'number' ? data.fetchedAt : Date.now());
        if (Array.isArray(data.failedFeeds) && data.failedFeeds.length > 0) {
          setRssError(`Some wires did not respond: ${data.failedFeeds.join(', ')}`);
        }
        if (incoming.length > 0) {
          setNotifications((prev) => {
            const top = incoming[0];
            if (prev.some((n) => n.articleId === top.id)) return prev;
            return [
              {
                id: `live-${top.id}`,
                articleId: top.id,
                title: `${top.sourceName || 'Live Wire'}: ${top.title}`,
                category: top.category,
                timeAgo: 'Just now',
                unread: true,
              },
              ...prev.slice(0, 6),
            ];
          });
        }
      } catch (err) {
        setRssError(err instanceof Error ? err.message : 'Unable to reach live feed server.');
      } finally {
        setRssSyncing(false);
      }
    },
    [enabledFeedIds]
  );

  const syncNewsApi = useCallback(
    async (options?: {
      category?: NewsCategory;
      query?: string;
      pageSize?: number;
      force?: boolean;
    }): Promise<number> => {
      setNewsApiSyncing(true);
      setNewsApiError(null);
      try {
        const res = await fetch('/api/live/newsapi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: options?.category ?? 'Trending',
            query: options?.query ?? '',
            pageSize: options?.pageSize ?? 12,
            force: Boolean(options?.force),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not sync headlines from NewsAPI.');
        }
        const incoming = Array.isArray(data.articles)
          ? (data.articles as NewsArticle[])
          : [];
        setNewsApiArticles((prev) => {
          if (options?.query || (options?.category && options.category !== 'Trending')) {
            const map = new Map<string, NewsArticle>();
            for (const a of prev) map.set(a.id, a);
            for (const a of incoming) map.set(a.id, a);
            return Array.from(map.values()).sort(
              (a, b) => b.publishedTimestamp - a.publishedTimestamp
            );
          }
          return incoming;
        });
        setLastNewsApiSyncAt(
          typeof data.fetchedAt === 'number' ? data.fetchedAt : Date.now()
        );
        if (incoming.length > 0) {
          setNotifications((prev) => {
            const top = incoming[0];
            if (prev.some((n) => n.articleId === top.id)) return prev;
            return [
              {
                id: `newsapi-${top.id}`,
                articleId: top.id,
                title: `${top.sourceName || 'NewsAPI'}: ${top.title}`,
                category: top.category,
                timeAgo: 'Just now',
                unread: true,
              },
              ...prev.slice(0, 6),
            ];
          });
        }
        return incoming.length;
      } catch (err) {
        setNewsApiError(
          err instanceof Error ? err.message : 'Unable to reach NewsAPI sync endpoint.'
        );
        return 0;
      } finally {
        setNewsApiSyncing(false);
      }
    },
    []
  );

  // Automatic initial live RSS sync + 15-minute background refresh
  useEffect(() => {
    syncLiveRss(false);
    if (!autoRefreshEnabled) return;
    const interval = window.setInterval(() => {
      syncLiveRss(false);
    }, 15 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [autoRefreshEnabled, syncLiveRss]);

  // Automatic NewsAPI sync + 15-minute background refresh when configured on server
  useEffect(() => {
    if (!newsApiConfigured) return;
    syncNewsApi({ category: 'Trending', pageSize: 12, force: false });
    if (!autoRefreshEnabled) return;
    const interval = window.setInterval(() => {
      syncNewsApi({ category: 'Trending', pageSize: 12, force: false });
    }, 15 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [autoRefreshEnabled, newsApiConfigured, syncNewsApi]);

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

  // Persist local preferences & feed toggles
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
      window.localStorage.setItem(
        STORAGE_KEYS.enabledFeeds,
        JSON.stringify(enabledFeedIds)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.autoRefresh,
        JSON.stringify(autoRefreshEnabled)
      );
    } catch {
      // Ignore quota errors
    }
  }, [
    themeMode,
    savedList,
    historyList,
    followedList,
    readerFont,
    readerTextSize,
    enabledFeedIds,
    autoRefreshEnabled,
  ]);

  // Persist signed-in user preferences to Firestore (debounced)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    const timer = window.setTimeout(() => {
      saveUserPreferences(user.uid, {
        themeMode,
        readerFont,
        readerTextSize,
        followedTopics: followedList,
      }).catch(() => {
        // Logged via handleFirestoreError
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [authReady, user, themeMode, readerFont, readerTextSize, followedList]);

  const savedIds = useMemo(() => new Set(savedList), [savedList]);
  const followedTopics = useMemo(() => new Set(followedList), [followedList]);
  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const featuredArticles = useMemo(() => {
    const featured = allArticles.filter((a) => a.isFeatured);
    return featured.length > 0 ? featured.slice(0, 6) : INITIAL_ARTICLES.slice(0, 5);
  }, [allArticles]);

  const briefingSidebarArticles = useMemo(() => {
    const fresh = allArticles.filter(
      (a) => a.isCloud || a.sourceType === 'live_rss' || a.sourceType === 'web_briefing'
    );
    return (fresh.length >= 4 ? fresh : allArticles).slice(0, 4);
  }, [allArticles]);

  const feedArticles = useMemo(() => {
    let base =
      selectedCategory === 'Trending'
        ? allArticles
        : allArticles.filter((a) => a.category === selectedCategory);

    if (sourceFilter === 'live') {
      base = base.filter(
        (a) => a.sourceType === 'live_rss' || a.sourceType === 'web_briefing'
      );
    } else if (sourceFilter === 'cloud') {
      base = base.filter((a) => Boolean(a.isCloud));
    }

    return [...base].sort((a, b) => {
      if (sortOrder === 'latest') {
        return b.publishedTimestamp - a.publishedTimestamp;
      }
      return b.viewsCount - a.viewsCount;
    });
  }, [allArticles, selectedCategory, sortOrder, sourceFilter]);

  const savedArticles = useMemo(
    () =>
      savedList
        .map((id) => allArticles.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [savedList, allArticles]
  );

  const historyArticles = useMemo(
    () =>
      historyList
        .map((id) => allArticles.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [historyList, allArticles]
  );

  const activeArticle = useMemo(
    () => allArticles.find((a) => a.id === openArticleId) ?? null,
    [allArticles, openArticleId]
  );

  const relatedArticles = useMemo(() => {
    if (!activeArticle) return [];
    const sameCategory = allArticles.filter(
      (a) => a.id !== activeArticle.id && a.category === activeArticle.category
    );
    const others = allArticles.filter(
      (a) => a.id !== activeArticle.id && a.category !== activeArticle.category
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [activeArticle, allArticles]);

  const handleOpenArticle = (articleId: string) => {
    navigateToArticle(articleId);
    setHistoryList((prev) => [
      articleId,
      ...prev.filter((id) => id !== articleId),
    ]);
  };

  const handleToggleSave = (articleId: string) => {
    const isCurrentlySaved = savedList.includes(articleId);
    setSavedList((prev) =>
      isCurrentlySaved
        ? prev.filter((id) => id !== articleId)
        : [articleId, ...prev]
    );
    const targetArticle = allArticles.find((a) => a.id === articleId);
    if (user && user.emailVerified && targetArticle) {
      saveUserBookmark(user.uid, targetArticle, !isCurrentlySaved).catch(() => {
        // Error logged by helper
      });
    }
  };

  const handleToggleFollow = (topic: Exclude<NewsCategory, 'Trending'>) => {
    setFollowedList((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const handleToggleFeed = (feedId: string) => {
    setEnabledFeedIds((prev) =>
      prev.includes(feedId)
        ? prev.length > 1
          ? prev.filter((id) => id !== feedId)
          : prev
        : [...prev, feedId]
    );
  };

  const handlePublishArticle = async (article: NewsArticle): Promise<NewsArticle> => {
    if (!user) {
      throw new Error('Please sign in with Google to publish.');
    }
    const saved = await publishArticleToCloud(article, user);
    setCloudArticles((prev) => [saved, ...prev.filter((a) => a.id !== saved.id)]);
    return saved;
  };

  const handleDeleteCloudArticle = async (articleId: string): Promise<void> => {
    await deleteCloudArticle(articleId);
    setCloudArticles((prev) => prev.filter((a) => a.id !== articleId));
    if (openArticleId === articleId) {
      navigateToArticle(null);
    }
  };

  const handleArticleBodyLoaded = useCallback(
    (articleId: string, paragraphs: string[]) => {
      setHydratedBodies((prev) => ({
        ...prev,
        [articleId]: paragraphs,
      }));
    },
    []
  );

  const handleMergeBriefingArticles = (articles: NewsArticle[]) => {
    setBriefingArticlesCache((prev) => {
      const map = new Map<string, NewsArticle>();
      for (const a of prev) map.set(a.id, a);
      for (const a of articles) map.set(a.id, a);
      return Array.from(map.values()).sort(
        (a, b) => b.publishedTimestamp - a.publishedTimestamp
      );
    });
  };

  const handleSelectTab = (tab: NavTab) => {
    navigateToArticle(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleLogoClick = () => {
    navigateToArticle(null);
    setActiveTab('home');
    setSelectedCategory('Trending');
    setSourceFilter('all');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectCategory = (category: NewsCategory) => {
    navigateToArticle(null);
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

  const canDeleteActive = Boolean(
    activeArticle?.isCloud &&
      user &&
      (isUserAdmin(user) || activeArticle.authorUid === user.uid)
  );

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
            canDelete={canDeleteActive}
            readerFont={readerFont}
            readerTextSize={readerTextSize}
            onChangeFont={setReaderFont}
            onChangeTextSize={setReaderTextSize}
            onBack={() => navigateToArticle(null)}
            onToggleSave={handleToggleSave}
            onDeleteArticle={handleDeleteCloudArticle}
            onOpenArticle={handleOpenArticle}
            onArticleBodyLoaded={handleArticleBodyLoaded}
          />
        ) : activeTab === 'categories' ? (
          <CategoriesView
            articles={allArticles}
            followedTopics={followedTopics}
            onToggleFollow={handleToggleFollow}
            onBrowseCategory={handleSelectCategory}
          />
        ) : activeTab === 'studio' ? (
          <StudioView
            user={user}
            authReady={authReady}
            feeds={feedsCatalog}
            enabledFeedIds={enabledFeedIds}
            autoRefreshEnabled={autoRefreshEnabled}
            lastRssSyncAt={lastRssSyncAt}
            rssSyncing={rssSyncing}
            rssError={rssError}
            liveRssArticles={liveRssArticles}
            newsApiConfigured={newsApiConfigured}
            newsApiSyncing={newsApiSyncing}
            newsApiError={newsApiError}
            lastNewsApiSyncAt={lastNewsApiSyncAt}
            newsApiArticles={newsApiArticles}
            cloudArticles={cloudArticles}
            onSignIn={async () => {
              await signInWithGoogle();
            }}
            onSignOut={async () => {
              await signOutUser();
            }}
            onToggleFeed={handleToggleFeed}
            onToggleAutoRefresh={setAutoRefreshEnabled}
            onSyncRss={syncLiveRss}
            onSyncNewsApi={syncNewsApi}
            onPublishArticle={handlePublishArticle}
            onDeleteCloudArticle={handleDeleteCloudArticle}
            onOpenArticle={handleOpenArticle}
            onMergeBriefingArticles={handleMergeBriefingArticles}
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
            user={user}
            themeMode={themeMode}
            readerFont={readerFont}
            readerTextSize={readerTextSize}
            savedCount={savedList.length}
            historyCount={historyList.length}
            followedTopics={followedTopics}
            onSignIn={async () => {
              await signInWithGoogle();
            }}
            onSignOut={async () => {
              await signOutUser();
            }}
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
                  briefingArticles={briefingSidebarArticles}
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
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-4">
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

                    <button
                      type="button"
                      disabled={rssSyncing || newsApiSyncing}
                      onClick={() => {
                        syncLiveRss(true);
                        if (newsApiConfigured) {
                          syncNewsApi({
                            category: selectedCategory,
                            pageSize: 12,
                            force: true,
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 disabled:opacity-60 whitespace-nowrap"
                      title="Fetch latest headlines from connected live sources"
                    >
                      {rssSyncing || newsApiSyncing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {rssSyncing || newsApiSyncing
                          ? 'Syncing...'
                          : lastRssSyncAt || lastNewsApiSyncAt
                            ? 'Refresh Live'
                            : 'Load Live'}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <div
                      className="inline-flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg"
                      role="group"
                      aria-label="Filter by source"
                    >
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'live', label: 'Live Wire' },
                          { id: 'cloud', label: 'Published' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSourceFilter(opt.id)}
                          className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                            sourceFilter === opt.id
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div
                      className="inline-flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg"
                      role="group"
                      aria-label="Sort articles"
                    >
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
                    </div>
                  </div>
                </div>

                {feedArticles.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      No stories match this filter yet.
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                      Try switching back to All sources or open Studio to fetch live briefings or publish original work.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSelectTab('studio')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                    >
                      Open Live Studio
                    </button>
                  </div>
                ) : (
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
                )}
              </section>
            </div>
          </>
        )}
      </main>

      <footer className="hidden md:block border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>© 2027 NewsPro Editorial Network. Live wires, grounded briefings, and original publishing.</p>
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
              onClick={() => handleSelectTab('studio')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              Live Studio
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
        articles={allArticles}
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
