# Security Specification — Kingdom of ABSaras Firestore Rules

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every path not explicitly matched is denied for all reads and writes.
2. **Zero PII in Firestore**: No email addresses, phone numbers, addresses, or auth tokens are stored in any collection. Public leaderboard entries store only a sanitized `displayName` (`1..40` chars matching `^[a-zA-Z0-9 _\-.' ]+$`), `ownerId`, and numeric game stats.
3. **Strict Private Cloud Saves (`/cloudSaves/{userId}`)**:
   - Listing (`/cloudSaves`) is unconditionally disabled (`allow list: if false`).
   - Only the authenticated owner (`userId == request.auth.uid`) may `get` their document.
   - Only a verified authenticated owner (`request.auth.token.email_verified == true`) may `create`, `update`, or `delete`.
   - `saveData` is stored as a native Firestore map (never a JSON string) with strictly bounded keys and list lengths.
   - `ownerId` and `createdAt` are immutable after creation; timestamps must equal `request.time`.
4. **Shared Leaderboards (`/speedrunRecords/{userId}`, `/empireRankings/{userId}`)**:
   - No anonymous/unauthenticated reads or writes.
   - `allow list` requires `isSignedIn()`, `request.query.limit <= 50`, and a `resource.data` lower-bound predicate (`bestFullRunMs >= 10000` or `empireScore >= 1`), preventing unbounded scraping and enforcing query-side filtering.
   - Only the verified owner (`userId == request.auth.uid && incoming().ownerId == request.auth.uid`) may `create`, `update`, or `delete`.
   - On `/speedrunRecords/{userId}` update, `bestFullRunMs` may only remain equal or decrease (`incoming().bestFullRunMs <= existing().bestFullRunMs`), preventing accidental regression.
   - Path variable `userId` is validated with `isValidId(userId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on every single-document operation (`get`, `create`, `update`, `delete`).
   - Every string field has explicit `.size()` bounds; every array field has explicit `.size()` bounds.
5. **No Admin Feature**: No `isAdmin()` helper or `admins` collection is exposed because the game has no admin panel or moderation role.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Cloud Save Read**: `GET /cloudSaves/alice` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-User Cloud Save Read**: `GET /cloudSaves/alice` as `bob` -> `PERMISSION_DENIED`.
3. **Cloud Save Collection Scraping**: `LIST /cloudSaves` as `alice` -> `PERMISSION_DENIED`.
4. **Unverified Email Write**: `CREATE /cloudSaves/alice` with `email_verified: false` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: `CREATE /cloudSaves/alice` with `ownerId: "bob"` as `alice` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: `CREATE /speedrunRecords/alice` with extra `"isVerified": true` -> `PERMISSION_DENIED`.
7. **Owner / Timestamp Mutation on Update**: `UPDATE /cloudSaves/alice` changing `createdAt` or `ownerId` -> `PERMISSION_DENIED`.
8. **Backdated Client Timestamp**: `CREATE /empireRankings/alice` with `createdAt: "2020-01-01T00:00:00Z"` (`!= request.time`) -> `PERMISSION_DENIED`.
9. **ID Poisoning**: `CREATE /cloudSaves/bad$id..150chars` -> `PERMISSION_DENIED`.
10. **JSON String / Value Poisoning in SaveData**: `CREATE /cloudSaves/alice` with `saveData: "{}"` (string instead of map) or `clearedStages` of length 500 -> `PERMISSION_DENIED`.
11. **Speedrun Time Regression / Impossible Time**: `CREATE /speedrunRecords/alice` with `bestFullRunMs: 500` or `UPDATE` raising `bestFullRunMs` from `120000` to `999999` -> `PERMISSION_DENIED`.
12. **Unbounded Leaderboard Scrape / Unauthenticated List**: `LIST /empireRankings` without `limit` or with `limit: 500` or `auth == null` -> `PERMISSION_DENIED`.

## 3. Red Team Audit & Delta Report
- **Shadow Update Test**: PASS — every collection validates exact `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.
- **Email Spoofing Test**: PASS — all writes require `request.auth.token.email_verified == true`; no email-string admin shortcuts exist.
- **PII Blanket Test**: PASS — zero email/phone/address fields stored in Firestore; `/cloudSaves/{userId}` restricts `get` to `isOwner(userId)` and blocks `list` completely.
- **Query Trust Test**: PASS — `allow list` on `/speedrunRecords` and `/empireRankings` enforces `isSignedIn()`, `request.query.limit != null && request.query.limit <= 50`, and `resource.data` lower-bound checks (`bestFullRunMs >= 10000`, `empireScore >= 1`).
- **Delta Fixes Applied from Draft -> Production**:
  1. Guarded `allow get` on `/speedrunRecords/{userId}` and `/empireRankings/{userId}` with `isOwner(userId) || (resource != null && ...)` so first-time existence checks (`getDoc`) on an absent document do not throw a null-resource error.
  2. Added explicit nested `.size()` bounds inside `isValidSaveDataMap` for `codex.chronicle` (`<= 60`), `conquest.kingdoms` (`<= 12`), `conquest.bounties` (`<= 12`), `kingdom.cities` (`<= 12`), `kingdom.officials` (`<= 12`), `kingdom.claimedQuests` (`<= 40`), `progression.unlockedSkills` (`<= 40`), `story.storyFlags` (`<= 60`), and `story.unlockedEndings` (`<= 10`).
  3. Normalized `displayName` RE2 regex to `^[a-zA-Z0-9 _.'-]+$` across `firebase-blueprint.json`, `firestore.rules`, and client validation for exact cross-layer parity.
