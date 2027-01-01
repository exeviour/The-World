import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Loader2,
  Share2,
  Trash2,
  Type,
} from 'lucide-react';
import { NewsArticle, ReaderFont, ReaderTextSize } from '../types/news';
import { ArticleMedia } from './ArticleMedia';
import { ArticleCard } from './ArticleCard';

interface ArticleReaderProps {
  article: NewsArticle;
  relatedArticles: NewsArticle[];
  isSaved: boolean;
  savedIds: Set<string>;
  canDelete?: boolean;
  readerFont: ReaderFont;
  readerTextSize: ReaderTextSize;
  onChangeFont: (font: ReaderFont) => void;
  onChangeTextSize: (size: ReaderTextSize) => void;
  onBack: () => void;
  onToggleSave: (articleId: string) => void;
  onDeleteArticle?: (articleId: string) => void;
  onOpenArticle: (articleId: string) => void;
  onArticleBodyLoaded?: (articleId: string, paragraphs: string[]) => void;
}

export const ArticleReader: React.FC<ArticleReaderProps> = ({
  article,
  relatedArticles,
  isSaved,
  savedIds,
  canDelete,
  readerFont,
  readerTextSize,
  onChangeFont,
  onChangeTextSize,
  onBack,
  onToggleSave,
  onDeleteArticle,
  onOpenArticle,
  onArticleBodyLoaded,
}) => {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [loadingFull, setLoadingFull] = useState(false);
  const [fullExtractedFailed, setFullExtractedFailed] = useState(false);
  const attemptedIdsRef = useRef<Set<string>>(new Set());

  const safeBody = Array.isArray(article.body)
    ? article.body.filter((p) => typeof p === 'string' && p.trim().length > 0)
    : [];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setScrollProgress(0);
    setFullExtractedFailed(false);
  }, [article.id]);

  // Automatically fetch full original article text into NewsPro without redirecting off-site
  useEffect(() => {
    const initialBody = Array.isArray(article.body) ? article.body : [];
    const totalChars = initialBody.join(' ').length;
    const isShortLiveStory =
      article.sourceType === 'live_rss' &&
      (initialBody.length <= 2 || totalChars < 800);

    if (!isShortLiveStory || attemptedIdsRef.current.has(article.id)) {
      setLoadingFull(false);
      return;
    }

    let active = true;
    attemptedIdsRef.current.add(article.id);
    setLoadingFull(true);
    setFullExtractedFailed(false);

    fetch('/api/live/article', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: article.id,
        fallbackUrl: article.sourceUrl || '',
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const incoming = Array.isArray(data?.paragraphs)
          ? (data.paragraphs as string[]).filter(
              (p) => typeof p === 'string' && p.trim().length > 0
            )
          : [];
        if (incoming.length >= 2) {
          onArticleBodyLoaded?.(article.id, incoming);
        } else {
          setFullExtractedFailed(true);
        }
      })
      .catch(() => {
        if (active) setFullExtractedFailed(true);
      })
      .finally(() => {
        if (active) setLoadingFull(false);
      });

    return () => {
      active = false;
    };
    // Intentionally omit article.body so hydrating the body never cancels the fetch or loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article.id, article.sourceType, article.sourceUrl, onArticleBodyLoaded]);

  useEffect(() => {
    const handleScroll = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        setScrollProgress(100);
        return;
      }
      const ratio = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
      setScrollProgress(ratio);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/#story/${article.id}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const sizeClass =
    readerTextSize === 'compact'
      ? 'text-[15px] leading-[1.7]'
      : readerTextSize === 'large'
        ? 'text-[19px] leading-[1.85]'
        : 'text-[17px] leading-[1.78]';

  const fontClass = readerFont === 'serif' ? 'font-editorial' : 'font-sans';
  const nextArticle = relatedArticles[0];
  const citationNames = (article.citations ?? [])
    .map((c) => String(c?.title ?? '').replace(/\s*—\s*Original Report$/i, '').trim())
    .filter((name, idx, arr) => name.length > 0 && arr.indexOf(name) === idx);

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 transition-colors pb-24 md:pb-16">
      {/* Reading Progress Hairline */}
      <div
        className="fixed top-[52px] md:top-16 left-0 right-0 z-20 h-0.5 bg-slate-100 dark:bg-slate-900"
        aria-hidden="true"
      >
        <div
          className="h-full bg-sky-600 dark:bg-sky-400 transition-[width] duration-75"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Reader Action Bar */}
      <div className="sticky top-[52px] md:top-16 z-10 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-2.5 -ml-2.5 inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Feed</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Serif / Sans Toggle */}
            <button
              type="button"
              onClick={() => onChangeFont(readerFont === 'serif' ? 'sans' : 'serif')}
              className="min-h-[38px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-400 dark:hover:border-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              aria-label={`Switch reading font to ${readerFont === 'serif' ? 'Sans' : 'Serif'}`}
            >
              <Type className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>{readerFont === 'serif' ? 'Serif' : 'Sans'}</span>
            </button>

            {/* Text Size Segmented Control */}
            <div
              className="hidden sm:flex items-center bg-slate-200/70 dark:bg-slate-800 rounded-lg p-0.5"
              role="group"
              aria-label="Reading text size"
            >
              {(['compact', 'standard', 'large'] as ReaderTextSize[]).map(
                (sz, idx) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onChangeTextSize(sz)}
                    className={`px-2 py-1 text-xs font-medium rounded-md transition-colors ${
                      readerTextSize === sz
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                    aria-label={`${sz} text size`}
                  >
                    {idx === 0 ? 'A-' : idx === 1 ? 'A' : 'A+'}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="min-h-[38px] min-w-[38px] px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-400 dark:hover:border-sky-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              aria-label="Copy article link"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Share</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(article.id)}
              className={`min-h-[38px] min-w-[38px] px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                isSaved
                  ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-400'
              }`}
              aria-pressed={isSaved}
              aria-label={isSaved ? 'Remove bookmark' : 'Bookmark article'}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
            </button>

            {canDelete && onDeleteArticle && (
              <button
                type="button"
                onClick={() => onDeleteArticle(article.id)}
                className="min-h-[38px] min-w-[38px] px-2.5 inline-flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                aria-label="Delete published story"
                title="Delete from cloud database"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Editorial Article Canvas */}
      <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
        <header className="mb-8">
          <div className="flex items-center flex-wrap gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-sky-600 dark:text-sky-400 font-semibold">
              {article.category}
            </span>
            {article.sourceType === 'live_rss' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Live RSS Wire</span>
              </>
            )}
            {article.sourceType === 'web_briefing' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Grounded Web Briefing</span>
              </>
            )}
            {article.subtopics.map((sub) => (
              <React.Fragment key={sub}>
                <span aria-hidden="true">·</span>
                <span>{sub}</span>
              </React.Fragment>
            ))}
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50 leading-tight [text-wrap:balance] mb-4">
            {article.title}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
            {article.dek}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 border-y border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {article.author.name}
              </span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>{article.author.role}</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <span>{article.publishedAt}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {article.readMinutes} min read
              </span>
            </div>
          </div>
        </header>

        <figure className="mb-8">
          <div className="rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 aspect-[16/9] border border-slate-200/80 dark:border-slate-800">
            <ArticleMedia
              imageUrl={article.imageUrl}
              imageAlt={article.imageAlt}
              title={article.title}
              category={article.category}
              editorialPlate={article.editorialPlate}
            />
          </div>
          <figcaption className="mt-2.5 text-xs font-editorial italic text-slate-500 dark:text-slate-400">
            {article.figureCaption}
          </figcaption>
        </figure>

        {/* Body Prose (constrained to optimal 65ch reading column) */}
        <div
          className={`max-w-2xl mx-auto space-y-5 text-slate-800 dark:text-slate-200 ${fontClass} ${sizeClass}`}
        >
          {(safeBody.length > 0 ? safeBody : [article.dek || 'Report details are loading.']).map((paragraph, idx) => (
            <React.Fragment key={idx}>
              <p
                className={
                  idx === 0
                    ? 'first-letter:text-5xl first-letter:font-editorial first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-[0.85] first-letter:text-slate-900 dark:first-letter:text-white'
                    : ''
                }
              >
                {paragraph}
              </p>
              {idx === 1 && article.pullQuote && (
                <blockquote className="my-8 py-6 border-y border-slate-200 dark:border-slate-800 text-center">
                  <p className="font-editorial italic text-xl sm:text-2xl text-slate-900 dark:text-slate-100 leading-snug [text-wrap:balance]">
                    “{article.pullQuote}”
                  </p>
                </blockquote>
              )}
            </React.Fragment>
          ))}
          {loadingFull && (
            <div
              role="status"
              className="flex items-center gap-2 pt-2 text-xs font-sans text-slate-500 dark:text-slate-400"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-sky-400" />
              <span>Loading full report from {article.sourceName || 'source'}...</span>
            </div>
          )}

          {!loadingFull && fullExtractedFailed && article.sourceType === 'live_rss' && (
            <p className="pt-2 text-xs font-sans text-slate-500 dark:text-slate-400">
              Showing the verified report summary from {article.sourceName || 'the original source'} directly in NewsPro.
            </p>
          )}
        </div>

        {/* Plain-text Source Attribution (stays inside NewsPro, no redirects) */}
        {(article.sourceName || citationNames.length > 0) && (
          <div className="max-w-2xl mx-auto mt-10 pt-6 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
              Source Attribution
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Reported by{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-200">
                {article.sourceName || citationNames[0]}
              </span>
              {citationNames.length > 1
                ? ` · Additional reporting: ${citationNames.slice(1, 5).join(', ')}`
                : ''}
              . Displayed directly in NewsPro Reader.
            </p>
          </div>
        )}

        {/* Story Metadata & Filing Details */}
        <dl className="max-w-2xl mx-auto mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Desk</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {article.category}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Byline</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {article.author.name}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Published</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {article.publishedAt}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Edition</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {article.isCloud ? 'Cloud Published' : article.sourceType === 'live_rss' ? 'Live RSS' : 'Curated'}
            </dd>
          </div>
        </dl>

        {/* Bottom Story Continuation Controls */}
        <div className="max-w-2xl mx-auto mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            All Stories
          </button>

          {nextArticle && (
            <button
              type="button"
              onClick={() => onOpenArticle(nextArticle.id)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>Next Story</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </article>

      {/* Related Stories */}
      {relatedArticles.length > 0 && (
        <section
          aria-label="Related stories"
          className="max-w-3xl mx-auto px-4 sm:px-6 mt-12 pt-8 border-t border-slate-200 dark:border-slate-800"
        >
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
            Continue Reading
          </h2>
          <div className="grid grid-cols-1 gap-4">
            {relatedArticles.map((rel) => (
              <ArticleCard
                key={rel.id}
                article={rel}
                isSaved={savedIds.has(rel.id)}
                onOpen={onOpenArticle}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
