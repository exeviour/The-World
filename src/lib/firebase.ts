import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  type ArticleCitation,
  type ArticleSourceType,
  type EditorialPlateVariant,
  type NewsArticle,
  type NewsCategory,
  type ReaderFont,
  type ReaderTextSize,
  type ThemeMode,
} from '../types/news';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAIL = 'zezayiexeviour83@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function isUserAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export function sanitizeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) return trimmed.slice(0, 1000);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `art-${Date.now().toString(36)}`;
}

const VALID_CATEGORIES = new Set<Exclude<NewsCategory, 'Trending'>>([
  'Current Affairs',
  'Presidential Affairs',
  'Business',
  'Hurumende Diaspora',
  'Sports',
  'Entertainment',
  'Africa News',
  'World News',
  'Crime & Courts',
  'Feature',
  'Stories',
  'Novels',
  'Poems',
  'Debates',
  'Public Speakings',
  'Technology',
  'Science',
  'Health',
]);

interface StoredArticleDoc {
  title: string;
  dek: string;
  category: Exclude<NewsCategory, 'Trending'>;
  subtopics: string[];
  authorName: string;
  authorRole: string;
  authorUid: string;
  publishedAt: string;
  publishedTimestamp: number;
  readMinutes: number;
  viewsCount: number;
  isFeatured: boolean;
  isTrending: boolean;
  isPublished: boolean;
  sourceType: ArticleSourceType;
  sourceName?: string;
  sourceUrl?: string;
  imageUrl?: string;
  imageAlt: string;
  figureCaption: string;
  editorialPlate?: EditorialPlateVariant;
  pullQuote?: string;
  body: string[];
  citations?: ArticleCitation[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export async function fetchPublishedArticles(): Promise<NewsArticle[]> {
  const path = 'articles';
  try {
    const q = query(
      collection(db, path),
      where('isPublished', '==', true),
      limit(60)
    );
    const snap = await getDocs(q);
    const list: NewsArticle[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as StoredArticleDoc;
      if (!data.title || !Array.isArray(data.body) || data.body.length === 0) {
        return;
      }
      const category = VALID_CATEGORIES.has(data.category)
        ? data.category
        : 'Current Affairs';
      list.push({
        id: docSnap.id,
        title: data.title,
        dek: data.dek ?? '',
        category,
        subtopics: Array.isArray(data.subtopics) ? data.subtopics.slice(0, 5) : [],
        author: {
          name: data.authorName || 'NewsPro Desk',
          role: data.authorRole || 'Contributor',
        },
        authorUid: data.authorUid,
        publishedAt: data.publishedAt || 'Today',
        publishedTimestamp:
          typeof data.publishedTimestamp === 'number'
            ? data.publishedTimestamp
            : Date.now(),
        readMinutes:
          typeof data.readMinutes === 'number' ? data.readMinutes : 3,
        viewsCount:
          typeof data.viewsCount === 'number' ? data.viewsCount : 1500,
        isFeatured: Boolean(data.isFeatured),
        isTrending: Boolean(data.isTrending),
        isPublished: Boolean(data.isPublished),
        sourceType: data.sourceType ?? 'original',
        sourceName: data.sourceName,
        sourceUrl: sanitizeUrl(data.sourceUrl),
        imageUrl: sanitizeUrl(data.imageUrl) || undefined,
        imageAlt: data.imageAlt || data.title,
        figureCaption: data.figureCaption || '',
        editorialPlate: data.editorialPlate,
        pullQuote: data.pullQuote,
        body: data.body.slice(0, 60),
        citations: Array.isArray(data.citations)
          ? data.citations
              .map((c) => ({
                title: String(c?.title ?? '').slice(0, 120),
                url: sanitizeUrl(c?.url),
              }))
              .filter((c) => c.url.length > 0)
              .slice(0, 12)
          : [],
        isCloud: true,
      });
    });
    return list.sort((a, b) => b.publishedTimestamp - a.publishedTimestamp);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishArticleToCloud(
  article: NewsArticle,
  user: User
): Promise<NewsArticle> {
  const docId = sanitizeDocId(article.id);
  const path = `articles/${docId}`;
  const title = article.title.trim().slice(0, 220);
  if (title.length < 3) {
    throw new Error('Title must be at least 3 characters.');
  }

  const body = article.body
    .map((p) => p.trim().slice(0, 6000))
    .filter((p) => p.length > 0)
    .slice(0, 60);

  if (body.length === 0) {
    throw new Error('Article body must contain at least one paragraph.');
  }

  const safeImageUrl = sanitizeUrl(article.imageUrl);
  const safeSourceUrl = sanitizeUrl(article.sourceUrl);
  const safeCitations = (article.citations ?? [])
    .map((c) => ({
      title: String(c.title ?? '').trim().slice(0, 120) || 'Source',
      url: sanitizeUrl(c.url),
    }))
    .filter((c) => c.url.length > 0)
    .slice(0, 12);

  const subtopics = (article.subtopics ?? [])
    .map((s) => s.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 5);

  const category = VALID_CATEGORIES.has(article.category)
    ? article.category
    : 'Current Affairs';

  const docPayload: Record<string, unknown> = {
    title,
    dek: (article.dek ?? '').trim().slice(0, 600),
    category,
    subtopics,
    authorName: (article.author.name || user.displayName || 'NewsPro Publisher')
      .trim()
      .slice(0, 120),
    authorRole: (article.author.role || 'Staff Contributor').trim().slice(0, 120),
    authorUid: user.uid,
    publishedAt: (article.publishedAt || 'Today').trim().slice(0, 40),
    publishedTimestamp:
      typeof article.publishedTimestamp === 'number' &&
      article.publishedTimestamp > 0
        ? article.publishedTimestamp
        : Date.now(),
    readMinutes: Math.max(1, Math.min(120, Math.round(article.readMinutes || 3))),
    viewsCount: Math.max(0, Math.min(100_000_000, Math.round(article.viewsCount || 1))),
    isFeatured: Boolean(article.isFeatured),
    isTrending: Boolean(article.isTrending),
    isPublished: article.isPublished !== false,
    sourceType: article.sourceType ?? 'original',
    imageAlt: (article.imageAlt || title).trim().slice(0, 300),
    figureCaption: (article.figureCaption || `Published to ${category}.`)
      .trim()
      .slice(0, 400),
    body,
    citations: safeCitations,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (article.sourceName) {
    docPayload.sourceName = article.sourceName.trim().slice(0, 120);
  }
  if (safeSourceUrl) {
    docPayload.sourceUrl = safeSourceUrl;
  }
  if (safeImageUrl) {
    docPayload.imageUrl = safeImageUrl;
  }
  if (article.editorialPlate) {
    docPayload.editorialPlate = article.editorialPlate.slice(0, 40);
  }
  if (article.pullQuote) {
    docPayload.pullQuote = article.pullQuote.trim().slice(0, 400);
  }

  try {
    await setDoc(doc(db, 'articles', docId), docPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...article,
    id: docId,
    title,
    body,
    category,
    subtopics,
    authorUid: user.uid,
    isCloud: true,
    isPublished: true,
    sourceUrl: safeSourceUrl,
    imageUrl: safeImageUrl || undefined,
    citations: safeCitations,
  };
}

export async function deleteCloudArticle(articleId: string): Promise<void> {
  const docId = sanitizeDocId(articleId);
  const path = `articles/${docId}`;
  try {
    await deleteDoc(doc(db, 'articles', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserSavedIds(userId: string): Promise<string[]> {
  const path = `users/${userId}/saved`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserBookmark(
  userId: string,
  article: NewsArticle,
  saved: boolean
): Promise<void> {
  const docId = sanitizeDocId(article.id);
  const path = `users/${userId}/saved/${docId}`;
  try {
    if (saved) {
      await setDoc(doc(db, `users/${userId}/saved`, docId), {
        articleId: docId,
        title: article.title.slice(0, 220),
        category: article.category.slice(0, 40),
        savedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, `users/${userId}/saved`, docId));
    }
  } catch (error) {
    handleFirestoreError(
      error,
      saved ? OperationType.WRITE : OperationType.DELETE,
      path
    );
  }
}

export interface StoredPreferences {
  themeMode: ThemeMode;
  readerFont: ReaderFont;
  readerTextSize: ReaderTextSize;
  followedTopics: Exclude<NewsCategory, 'Trending'>[];
}

export async function fetchUserPreferences(
  userId: string
): Promise<StoredPreferences | null> {
  const path = `users/${userId}/settings/preferences`;
  try {
    const snap = await getDoc(doc(db, `users/${userId}/settings`, 'preferences'));
    if (!snap.exists()) return null;
    const data = snap.data() as StoredPreferences;
    return {
      themeMode: data.themeMode,
      readerFont: data.readerFont,
      readerTextSize: data.readerTextSize,
      followedTopics: Array.isArray(data.followedTopics)
        ? data.followedTopics.slice(0, 20)
        : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPreferences(
  userId: string,
  prefs: StoredPreferences
): Promise<void> {
  const path = `users/${userId}/settings/preferences`;
  try {
    await setDoc(doc(db, `users/${userId}/settings`, 'preferences'), {
      themeMode: prefs.themeMode,
      readerFont: prefs.readerFont,
      readerTextSize: prefs.readerTextSize,
      followedTopics: prefs.followedTopics.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
