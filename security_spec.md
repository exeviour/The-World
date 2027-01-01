# NewsPro Firestore Security Specification

## 1. Data Invariants
1. Every document in `/articles/{articleId}` must have a valid `articleId` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), an allowlisted `category`, a bounded `body` array (1–60 paragraphs), bounded `subtopics` (0–5 items), strict string length limits, and `authorUid == request.auth.uid` on creation.
2. Only verified signed-in users (`request.auth.token.email_verified == true`) can create `/articles/{articleId}` documents; only the article's `authorUid` or an admin (`zezayiexeviour83@gmail.com` verified or listed in `/admins/{uid}`) may update or delete an article.
3. Timestamps `createdAt` and `updatedAt` must equal `request.time` on create; `createdAt` and `authorUid` are immutable on update.
4. No PII (`email`, `phone`, `address`) is stored in `/articles` or `/rss_sources`. Reader bookmarks (`/users/{userId}/saved/{articleId}`) and settings (`/users/{userId}/settings/{settingId}`) are strictly owner-only.
5. `/rss_sources/{sourceId}` is writable only by verified admins.
6. `/admins/{uid}` is read-only to the matching user and never writable by clients.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated `create` to `/articles/art-bad-1` with `{ title: "Anon", isPublished: true }`.
2. Unverified email user `create` to `/articles/art-bad-2` (`email_verified: false`).
3. Identity spoofing `create` to `/articles/art-bad-3` setting `authorUid: "someone-else"`.
4. Shadow field injection `create` to `/articles/art-bad-4` adding `{ isOfficial: true }`.
5. Invalid document ID `create` to `/articles/bad$id%20space`.
6. Oversized title `create` to `/articles/art-bad-6` with 500-char `title`.
7. Unbounded `body` array `create` to `/articles/art-bad-7` with 80 paragraphs.
8. Client-spoofed `createdAt` timestamp on `create` to `/articles/art-bad-8`.
9. Non-owner, non-admin `update` changing `title` on another user's `/articles/art-owned`.
10. Owner `update` attempting to mutate immutable `authorUid` or `createdAt` on `/articles/art-owned`.
11. Cross-user `get` or `list` on `/users/alice/saved/art-1` signed in as `bob`.
12. Non-admin `write` to `/rss_sources/bbc-africa` or `/admins/bob`.

## 3. Rules Architecture Verification
- Default-deny catch-all at the top of `match /databases/{database}/documents`.
- Standalone `isValidArticle`, `isValidSavedEntry`, `isValidUserPreferences`, `isValidRssSource` helpers called on both `create` and `update`.
- Explicit `affectedKeys().hasOnly(...)` action-based updates.
- List queries strictly evaluate `resource.data` (no blanket `allow list: if isSignedIn()`).
