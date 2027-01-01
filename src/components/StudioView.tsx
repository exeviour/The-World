import React, { useState } from 'react';
import {
  Check,
  CloudUpload,
  ExternalLink,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  Newspaper,
  PenSquare,
  Radio,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  type NewsArticle,
  type NewsCategory,
  type RssFeedInfo,
} from '../types/news';
import { CATEGORY_TABS } from '../data/articles';
import { isUserAdmin, sanitizeUrl } from '../lib/firebase';

interface StudioViewProps {
  user: User | null;
  authReady: boolean;
  feeds: RssFeedInfo[];
  enabledFeedIds: string[];
  autoRefreshEnabled: boolean;
  lastRssSyncAt: number | null;
  rssSyncing: boolean;
  rssError: string | null;
  liveRssArticles: NewsArticle[];
  newsApiConfigured: boolean;
  newsApiSyncing: boolean;
  newsApiError: string | null;
  lastNewsApiSyncAt: number | null;
  newsApiArticles: NewsArticle[];
  cloudArticles: NewsArticle[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onToggleFeed: (feedId: string) => void;
  onToggleAutoRefresh: (enabled: boolean) => void;
  onSyncRss: (force: boolean) => Promise<void>;
  onSyncNewsApi: (options?: {
    category?: NewsCategory;
    query?: string;
    pageSize?: number;
    force?: boolean;
  }) => Promise<number>;
  onPublishArticle: (article: NewsArticle) => Promise<NewsArticle>;
  onDeleteCloudArticle: (articleId: string) => Promise<void>;
  onOpenArticle: (articleId: string) => void;
  onMergeBriefingArticles: (articles: NewsArticle[]) => void;
}

const PUBLISH_CATEGORIES = CATEGORY_TABS.filter(
  (c): c is Exclude<NewsCategory, 'Trending'> => c !== 'Trending'
);

type StudioTab = 'rss' | 'newsapi' | 'briefings' | 'publish';

export const StudioView: React.FC<StudioViewProps> = ({
  user,
  authReady,
  feeds,
  enabledFeedIds,
  autoRefreshEnabled,
  lastRssSyncAt,
  rssSyncing,
  rssError,
  liveRssArticles,
  newsApiConfigured,
  newsApiSyncing,
  newsApiError,
  lastNewsApiSyncAt,
  newsApiArticles,
  cloudArticles,
  onSignIn,
  onSignOut,
  onToggleFeed,
  onToggleAutoRefresh,
  onSyncRss,
  onSyncNewsApi,
  onPublishArticle,
  onDeleteCloudArticle,
  onOpenArticle,
  onMergeBriefingArticles,
}) => {
  const [tab, setTab] = useState<StudioTab>('rss');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingBatch, setSavingBatch] = useState(false);

  // NewsAPI Sync state
  const [newsApiCategory, setNewsApiCategory] = useState<NewsCategory>('Trending');
  const [newsApiQuery, setNewsApiQuery] = useState('');
  const [newsApiCount, setNewsApiCount] = useState(12);

  // Live Web Briefing state
  const [briefingCategory, setBriefingCategory] =
    useState<Exclude<NewsCategory, 'Trending'>>('Current Affairs');
  const [briefingFocus, setBriefingFocus] = useState('');
  const [briefingCount, setBriefingCount] = useState(3);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingResults, setBriefingResults] = useState<NewsArticle[]>([]);

  // Original Publisher Form state
  const [title, setTitle] = useState('');
  const [dek, setDek] = useState('');
  const [category, setCategory] =
    useState<Exclude<NewsCategory, 'Trending'>>('Stories');
  const [authorName, setAuthorName] = useState(user?.displayName || '');
  const [authorRole, setAuthorRole] = useState('Contributor');
  const [tagsText, setTagsText] = useState('');
  const [pullQuote, setPullQuote] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const cloudIds = new Set(cloudArticles.map((a) => a.id));
  const isAdmin = isUserAdmin(user);

  const showNotice = (msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage((prev) => (prev === msg ? null : prev)), 5000);
  };

  const handleSaveSingleToCloud = async (article: NewsArticle) => {
    if (!user) {
      setErrorMessage('Please sign in with Google to save live stories to the cloud database.');
      return;
    }
    setSavingId(article.id);
    setErrorMessage(null);
    try {
      await onPublishArticle(article);
      showNotice(`Saved "${article.title.slice(0, 48)}" to NewsPro cloud feed.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save story.');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveBatchToCloud = async (items: NewsArticle[]) => {
    if (!user) {
      setErrorMessage('Please sign in with Google to save live stories to the cloud database.');
      return;
    }
    const unsaved = items.filter((a) => !cloudIds.has(a.id)).slice(0, 10);
    if (unsaved.length === 0) {
      showNotice('All stories in this batch are already saved to the cloud.');
      return;
    }
    setSavingBatch(true);
    setErrorMessage(null);
    let savedCount = 0;
    try {
      for (const art of unsaved) {
        await onPublishArticle(art);
        savedCount += 1;
      }
      showNotice(`Saved ${savedCount} live ${savedCount === 1 ? 'story' : 'stories'} to Firestore.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Batch save interrupted.');
    } finally {
      setSavingBatch(false);
    }
  };

  const handleGenerateBriefing = async (e: React.FormEvent) => {
    e.preventDefault();
    setBriefingLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch('/api/live/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: briefingCategory,
          focus: briefingFocus.trim(),
          count: briefingCount,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate live briefing.');
      }
      const received = Array.isArray(data.articles) ? (data.articles as NewsArticle[]) : [];
      setBriefingResults(received);
      onMergeBriefingArticles(received);
      showNotice(`Fetched ${received.length} live grounded stories for ${briefingCategory}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Live web search briefing failed.'
      );
    } finally {
      setBriefingLoading(false);
    }
  };

  const handleNewsApiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    const count = await onSyncNewsApi({
      category: newsApiCategory,
      query: newsApiQuery.trim(),
      pageSize: newsApiCount,
      force: true,
    });
    if (count > 0) {
      showNotice(`Synced ${count} live ${count === 1 ? 'story' : 'stories'} from NewsAPI.`);
    }
  };

  const handlePublishOriginal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setErrorMessage('Please sign in with Google to publish original works.');
      return;
    }
    const cleanTitle = title.trim();
    const paragraphs = bodyText
      .split(/\n{2,}|\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    if (cleanTitle.length < 3) {
      setErrorMessage('Please enter a title of at least 3 characters.');
      return;
    }
    if (paragraphs.length === 0) {
      setErrorMessage('Please enter the story body text.');
      return;
    }

    const safeImg = sanitizeUrl(imageUrl);
    if (imageUrl.trim() && !safeImg) {
      setErrorMessage('Cover image URL must start with https:// or http://.');
      return;
    }

    const now = Date.now();
    const plateByCategory: Partial<Record<Exclude<NewsCategory, 'Trending'>, NewsArticle['editorialPlate']>> = {
      Stories: 'literary-folio',
      Novels: 'literary-folio',
      Poems: 'literary-folio',
      Debates: 'debate-podium',
      'Public Speakings': 'debate-podium',
      'Current Affairs': 'civic-forum',
      'Presidential Affairs': 'civic-forum',
      'Crime & Courts': 'court-scales',
      'Hurumende Diaspora': 'diaspora-bridge',
      Sports: 'sports-arena',
      'Africa News': 'africa-continent',
      'World News': 'global-meridian',
      Business: 'market-horizon',
      Entertainment: 'cinema-grid',
      Technology: 'quantum-wave',
      Science: 'quantum-wave',
      Health: 'health-pulse',
    };

    const newArticle: NewsArticle = {
      id: `orig-${now.toString(36)}`,
      title: cleanTitle,
      dek: dek.trim() || paragraphs[0].slice(0, 220),
      category,
      subtopics: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 4),
      author: {
        name: authorName.trim() || user.displayName || 'NewsPro Contributor',
        role: authorRole.trim() || 'Contributor',
      },
      publishedAt: new Date(now).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      publishedTimestamp: now,
      readMinutes: Math.max(1, Math.ceil(paragraphs.join(' ').length / 950)),
      viewsCount: 1,
      isFeatured,
      isTrending: true,
      isPublished: true,
      sourceType: 'original',
      ...(safeImg ? { imageUrl: safeImg } : {}),
      imageAlt: `${cleanTitle} — ${category}`,
      figureCaption: `Original ${category} submission published to NewsPro.`,
      editorialPlate: plateByCategory[category] ?? 'literary-folio',
      ...(pullQuote.trim() ? { pullQuote: pullQuote.trim() } : {}),
      body: paragraphs.slice(0, 60),
      citations: [],
    };

    setPublishing(true);
    setErrorMessage(null);
    try {
      const saved = await onPublishArticle(newArticle);
      setTitle('');
      setDek('');
      setTagsText('');
      setPullQuote('');
      setImageUrl('');
      setBodyText('');
      setIsFeatured(false);
      showNotice(`Published "${saved.title.slice(0, 50)}" to ${saved.category}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to publish article.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Studio Header + Account Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
            Live Desk & Publishing Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Sync live RSS wires, generate grounded web briefings, and publish original stories to the cloud feed.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start md:self-auto">
          {!authReady ? (
            <span className="text-xs text-slate-500">Checking session...</span>
          ) : user ? (
            <div className="flex items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2">
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {user.displayName || user.email}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isAdmin ? 'Admin Publisher' : 'Verified Contributor'}
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Sign in with Google
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl"
        role="tablist"
        aria-label="Studio tools"
      >
        {(
          [
            { id: 'rss', label: 'Live RSS Feeds', icon: Radio },
            { id: 'newsapi', label: 'NewsAPI', icon: Newspaper },
            { id: 'briefings', label: 'Web Briefings', icon: Globe },
            { id: 'publish', label: 'Publish Original', icon: PenSquare },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              tab === id
                ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Inline Feedback Banner */}
      {statusMessage && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
        >
          {errorMessage}
        </div>
      )}

      {/* TAB 1: LIVE RSS FEEDS */}
      {tab === 'rss' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Connected News Wires
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lastRssSyncAt
                    ? `Last synced ${new Date(lastRssSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'Ready to sync public RSS feeds'}
                </p>
              </div>

              <button
                type="button"
                disabled={rssSyncing}
                onClick={() => onSyncRss(true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {rssSyncing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Sync Now
              </button>
            </div>

            <label className="flex items-center justify-between gap-3 py-3 border-y border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <span>Automatically refresh live headlines every 15 minutes</span>
              <input
                type="checkbox"
                checked={autoRefreshEnabled}
                onChange={(e) => onToggleAutoRefresh(e.target.checked)}
                className="w-4 h-4 accent-sky-600 rounded"
              />
            </label>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {feeds.map((feed) => {
                const checked = enabledFeedIds.includes(feed.id);
                return (
                  <label
                    key={feed.id}
                    className="flex items-center justify-between gap-3 py-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {feed.label}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {feed.sourceName} · {feed.category}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleFeed(feed.id)}
                      className="w-4 h-4 accent-sky-600 rounded shrink-0"
                    />
                  </label>
                );
              })}
            </div>

            {rssError && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                {rssError}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                Incoming Live Headlines ({liveRssArticles.length})
              </h2>
              <button
                type="button"
                disabled={savingBatch || liveRssArticles.length === 0}
                onClick={() => handleSaveBatchToCloud(liveRssArticles)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-sky-400 disabled:opacity-50 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                {savingBatch ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                )}
                Save Top 10 to Cloud
              </button>
            </div>

            {liveRssArticles.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {rssSyncing
                    ? 'Fetching latest live stories from news wires...'
                    : 'Click "Sync Now" to pull live headlines from your selected feeds.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {liveRssArticles.slice(0, 15).map((art) => {
                  const isSavedCloud = cloudIds.has(art.id);
                  return (
                    <div
                      key={art.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
                          <span className="font-semibold text-sky-600 dark:text-sky-400">
                            {art.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{art.sourceName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{art.publishedAt}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenArticle(art.id)}
                          className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 transition-colors line-clamp-2"
                        >
                          {art.title}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {art.sourceUrl && (
                          <a
                            href={sanitizeUrl(art.sourceUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-sky-600 dark:hover:text-sky-400"
                            aria-label="Open original source"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={isSavedCloud || savingId === art.id}
                          onClick={() => handleSaveSingleToCloud(art)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            isSavedCloud
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60'
                          }`}
                        >
                          {savingId === art.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isSavedCloud ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <CloudUpload className="w-3.5 h-3.5" />
                          )}
                          {isSavedCloud ? 'In Cloud' : 'Save'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: NEWSAPI SYNC */}
      {tab === 'newsapi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleNewsApiSubmit}
            className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                NewsAPI Headline Sync
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lastNewsApiSyncAt
                  ? `Last synced ${new Date(lastNewsApiSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'Pulls real-time headlines through your server using NEWS_API_KEY.'}
              </p>
            </div>

            {!newsApiConfigured && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                Add your NewsAPI key as <span className="font-semibold">NEWS_API_KEY</span> in{' '}
                <span className="font-semibold">Settings &gt; Secrets</span> to enable automatic server-side syncing. Keys stay private on the server.
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Category Desk
              </label>
              <select
                value={newsApiCategory}
                onChange={(e) => setNewsApiCategory(e.target.value as NewsCategory)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {CATEGORY_TABS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Optional Keyword Search
              </label>
              <input
                type="text"
                value={newsApiQuery}
                onChange={(e) => setNewsApiQuery(e.target.value)}
                maxLength={100}
                placeholder="e.g. Zimbabwe, technology, Africa economy"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Max Articles
              </label>
              <select
                value={newsApiCount}
                onChange={(e) => setNewsApiCount(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value={8}>8 stories</option>
                <option value={12}>12 stories</option>
                <option value={20}>20 stories</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={newsApiSyncing || !newsApiConfigured}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {newsApiSyncing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Syncing NewsAPI...
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  Sync NewsAPI Now
                </>
              )}
            </button>

            {newsApiError && (
              <p className="text-xs text-rose-700 dark:text-rose-400">
                {newsApiError}
              </p>
            )}
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                Synced NewsAPI Stories ({newsApiArticles.length})
              </h2>
              <button
                type="button"
                disabled={savingBatch || newsApiArticles.length === 0}
                onClick={() => handleSaveBatchToCloud(newsApiArticles)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-sky-400 disabled:opacity-50 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                {savingBatch ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                )}
                Save Top 10 to Cloud
              </button>
            </div>

            {newsApiArticles.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {newsApiSyncing
                    ? 'Fetching latest headlines from NewsAPI...'
                    : newsApiConfigured
                      ? 'Click "Sync NewsAPI Now" to load live stories.'
                      : 'Once NEWS_API_KEY is added in Settings > Secrets, synced stories will appear here automatically.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {newsApiArticles.slice(0, 15).map((art) => {
                  const isSavedCloud = cloudIds.has(art.id);
                  return (
                    <div
                      key={art.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
                          <span className="font-semibold text-sky-600 dark:text-sky-400">
                            {art.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{art.sourceName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{art.publishedAt}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenArticle(art.id)}
                          className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 transition-colors line-clamp-2"
                        >
                          {art.title}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {art.sourceUrl && (
                          <a
                            href={sanitizeUrl(art.sourceUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-sky-600 dark:hover:text-sky-400"
                            aria-label="Open original source"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={isSavedCloud || savingId === art.id}
                          onClick={() => handleSaveSingleToCloud(art)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            isSavedCloud
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60'
                          }`}
                        >
                          {savingId === art.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isSavedCloud ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <CloudUpload className="w-3.5 h-3.5" />
                          )}
                          {isSavedCloud ? 'In Cloud' : 'Save'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: GROUNDED WEB BRIEFINGS */}
      {tab === 'briefings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleGenerateBriefing}
            className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Fetch Live Web Briefings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Uses server-side web search to compile current, cited stories for any NewsPro desk—including Presidential Affairs, Hurumende Diaspora, and Crime & Courts.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Category
              </label>
              <select
                value={briefingCategory}
                onChange={(e) =>
                  setBriefingCategory(e.target.value as Exclude<NewsCategory, 'Trending'>)
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {PUBLISH_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Optional Focus Topic
              </label>
              <input
                type="text"
                value={briefingFocus}
                onChange={(e) => setBriefingFocus(e.target.value)}
                maxLength={120}
                placeholder="e.g. Zimbabwe economy, SADC summit, Premier League"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Number of Stories
              </label>
              <select
                value={briefingCount}
                onChange={(e) => setBriefingCount(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value={2}>2 stories</option>
                <option value={3}>3 stories</option>
                <option value={4}>4 stories</option>
                <option value={5}>5 stories</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={briefingLoading}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {briefingLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Searching live web...
                </>
              ) : (
                <>
                  <Globe className="w-4 h-4" />
                  Fetch Live Web Briefing
                </>
              )}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                Generated Briefings ({briefingResults.length})
              </h2>
              {briefingResults.length > 0 && (
                <button
                  type="button"
                  disabled={savingBatch}
                  onClick={() => handleSaveBatchToCloud(briefingResults)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {savingBatch ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-3.5 h-3.5" />
                  )}
                  Publish All to Cloud
                </button>
              )}
            </div>

            {briefingResults.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Choose a category on the left and fetch real-time grounded briefings with source citations.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {briefingResults.map((art) => {
                  const isSavedCloud = cloudIds.has(art.id);
                  return (
                    <div
                      key={art.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                            {art.category} · {art.sourceName}
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenArticle(art.id)}
                            className="text-left text-base font-bold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 mt-1"
                          >
                            {art.title}
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={isSavedCloud || savingId === art.id}
                          onClick={() => handleSaveSingleToCloud(art)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                            isSavedCloud
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 hover:bg-sky-100'
                          }`}
                        >
                          {isSavedCloud ? <Check className="w-3.5 h-3.5" /> : <CloudUpload className="w-3.5 h-3.5" />}
                          {isSavedCloud ? 'Published' : 'Save to Cloud'}
                        </button>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {art.dek}
                      </p>
                      {art.citations && art.citations.length > 0 && (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                          {art.citations.slice(0, 3).map((cite) => (
                            <a
                              key={cite.url}
                              href={sanitizeUrl(cite.url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline max-w-[220px] truncate"
                            >
                              <span className="truncate">{cite.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PUBLISH ORIGINAL WORK */}
      {tab === 'publish' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishOriginal}
            className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Upload Original Story, Novel, Poem, Debate, or Speech
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Published entries save permanently to Firestore and appear immediately in the matching NewsPro category.
              </p>
            </div>

            {!user && (
              <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium text-sky-900 dark:text-sky-200">
                  Sign in with Google to publish directly to your cloud database.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700"
                >
                  Sign in
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Title / Headline
                </label>
                <input
                  type="text"
                  required
                  maxLength={220}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter a clear title"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as Exclude<NewsCategory, 'Trending'>)
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {PUBLISH_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Author / Speaker Name
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder={user?.displayName || 'Your name'}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Author Role
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={authorRole}
                  onChange={(e) => setAuthorRole(e.target.value)}
                  placeholder="Poet, Novelist, Reporter..."
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="Chapter 1, Opinion, Harare"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Short Summary
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={dek}
                  onChange={(e) => setDek(e.target.value)}
                  placeholder="One or two sentences introducing this piece"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Full Content (separate paragraphs or stanzas with line breaks)
                </label>
                <textarea
                  required
                  rows={8}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder="Write or paste the full story, chapter, poem, debate transcript, or speech..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Optional Pull Quote
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={pullQuote}
                  onChange={(e) => setPullQuote(e.target.value)}
                  placeholder="Memorable highlight line"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Optional Cover Image URL
                </label>
                <input
                  type="url"
                  maxLength={1000}
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="w-4 h-4 accent-sky-600 rounded"
              />
              Feature this piece in the homepage hero carousel
            </label>

            <div className="pt-2">
              <button
                type="submit"
                disabled={publishing || !user}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                {publishing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Publishing...
                  </>
                ) : (
                  <>
                    <CloudUpload className="w-4 h-4" />
                    Publish to NewsPro
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Cloud Published Library */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              Cloud Published Library ({cloudArticles.length})
            </h2>

            {cloudArticles.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No stories uploaded to Firestore yet. Publish an original piece or save a live story to see it here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {cloudArticles.slice(0, 20).map((art) => {
                  const canRemove = Boolean(
                    user && (isAdmin || art.authorUid === user.uid)
                  );
                  return (
                    <div
                      key={art.id}
                      className="py-3 flex items-start justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenArticle(art.id)}
                        className="text-left min-w-0 flex-1"
                      >
                        <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                          {art.category} · {art.publishedAt}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 line-clamp-2 mt-0.5">
                          {art.title}
                        </p>
                      </button>

                      {canRemove && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onDeleteCloudArticle(art.id);
                              showNotice(`Removed "${art.title.slice(0, 40)}" from cloud.`);
                            } catch (err) {
                              setErrorMessage(
                                err instanceof Error ? err.message : 'Unable to delete.'
                              );
                            }
                          }}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                          aria-label={`Delete ${art.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
