export type NewsCategory =
  | 'Trending'
  | 'Current Affairs'
  | 'Presidential Affairs'
  | 'Business'
  | 'Hurumende Diaspora'
  | 'Sports'
  | 'Entertainment'
  | 'Africa News'
  | 'World News'
  | 'Crime & Courts'
  | 'Feature'
  | 'Stories'
  | 'Novels'
  | 'Poems'
  | 'Debates'
  | 'Public Speakings'
  | 'Technology'
  | 'Science'
  | 'Health';

export type NavTab = 'home' | 'categories' | 'studio' | 'saved' | 'profile';

export type ThemeMode = 'light' | 'dark' | 'system';

export type ReaderFont = 'sans' | 'serif';
export type ReaderTextSize = 'compact' | 'standard' | 'large';

export type ArticleSourceType = 'original' | 'live_rss' | 'web_briefing';

export interface ArticleCitation {
  title: string;
  url: string;
}

export type EditorialPlateVariant =
  | 'cinema-grid'
  | 'quantum-wave'
  | 'health-pulse'
  | 'global-meridian'
  | 'market-horizon'
  | 'civic-forum'
  | 'court-scales'
  | 'diaspora-bridge'
  | 'sports-arena'
  | 'africa-continent'
  | 'literary-folio'
  | 'debate-podium';

export type TopicIconName =
  | 'newspaper'
  | 'flag'
  | 'trending'
  | 'plane'
  | 'trophy'
  | 'music'
  | 'globe'
  | 'world'
  | 'scale'
  | 'star'
  | 'book'
  | 'bookOpen'
  | 'feather'
  | 'messages'
  | 'mic'
  | 'cpu'
  | 'atom'
  | 'heart';

export interface NewsArticle {
  id: string;
  title: string;
  dek: string;
  category: Exclude<NewsCategory, 'Trending'>;
  subtopics: string[];
  author: {
    name: string;
    role: string;
  };
  authorUid?: string;
  publishedAt: string;
  publishedTimestamp: number;
  readMinutes: number;
  viewsCount: number;
  isFeatured: boolean;
  isTrending: boolean;
  isPublished?: boolean;
  sourceType?: ArticleSourceType;
  sourceName?: string;
  sourceUrl?: string;
  imageUrl?: string;
  imageAlt: string;
  figureCaption: string;
  editorialPlate?: EditorialPlateVariant;
  pullQuote?: string;
  body: string[];
  citations?: ArticleCitation[];
  isCloud?: boolean;
}

export interface RssFeedInfo {
  id: string;
  label: string;
  category: Exclude<NewsCategory, 'Trending'>;
  sourceName: string;
  defaultEnabled: boolean;
}

export interface NewsNotification {
  id: string;
  articleId: string;
  title: string;
  category: Exclude<NewsCategory, 'Trending'>;
  timeAgo: string;
  unread: boolean;
}

export interface TopicInfo {
  id: Exclude<NewsCategory, 'Trending'>;
  label: string;
  description: string;
  accentClass: string;
  icon: TopicIconName;
}
