# ZIHNORA Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default Deny:** Every path not explicitly matched under `/databases/{database}/documents` is denied (`allow read, write: if false`).
2. **Email Verification Gate:** All standard authenticated user writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Verified Admin Bootstrapping:** Admin/Creator privileges require `isSignedIn() && request.auth.token.email_verified == true && (request.auth.token.email == 'emmansibe123@gmail.com' || exists(/databases/$(database)/documents/admins/$(request.auth.uid)))`.
4. **PII Isolation:** User email & phone live exclusively in `/users/{userId}/private/info` and are readable ONLY by `isOwner(userId)` or `isAdmin()`. No blanket `isSignedIn()` reads on user profiles or private docs.
5. **Immutable Ownership & Timestamps:** `uid`/`authorUid` and `createdAt` cannot be modified on update; `createdAt`/`updatedAt` must equal `request.time`.
6. **Zero Client Role Escalation:** No user document includes a client-editable `role` or `isAdmin` field, and `/admins/{userId}` forbids all client writes.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Read/Write:** Unauthenticated request reading `/users/u1/private/info` or listing `/creatorPacks`.
2. **Shadow Ghost Field on Profile Create:** Writing `/users/u1` with `{ uid: "u1", displayName: "Ali", academicLevel: "hsc", updatedAt: SERVER_TIME, isAdmin: true }`.
3. **Cross-Owner Spoof:** User `u2` attempting to create/update `/users/u1/private/info` with `uid: "u1"`.
4. **Email Spoof Without Verification:** User with `{ email: "emmansibe123@gmail.com", email_verified: false }` trying to create `/creatorPacks/pack1`.
5. **Student Publishing Creator Pack:** Normal verified student `u2` attempting to `create`, `update`, or `delete` `/creatorPacks/pack1`.
6. **Self-Admin Escalation:** Normal user `u2` trying to write `/admins/u2`.
7. **PII Snooping:** Verified user `u2` attempting `get` on `/users/u1/private/info`.
8. **Client-Forged Timestamp:** Writing `/users/u1` with `updatedAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. **Path ID Poisoning:** Attempting to write `/creatorPacks/bad$$id` or a 200-char doc ID.
10. **Payload Size Exhaustion:** Writing `displayName` of 500 characters or `content` > 45000 characters.
11. **Immutable `createdAt` Tampering:** Updating `/users/u1/private/info` while mutating `createdAt`.
12. **Array Exhaustion:** Writing `unlockedBatches` in `/users/u1/workspace/state` with > 20 items or non-string element `[123]`.

## 3. ZIHNORA Community Security Invariants & Attack Prevention
1. **No Blanket List Reads:** `communityPosts`, `communityComments`, `communityQuestions`, and `communityAnswers` explicitly check `existing().moderationStatus == 'active' || isAdmin() || (isSignedIn() && existing().authorUid == request.auth.uid)` on both `get` and `list`.
2. **Community Profile Visibility Gate:** `communityProfiles/{userId}` evaluates `existing().showProfilePublicly == true || isOwner(userId) || isAdmin()` on `get`/`list`. Private bookmarks, blocked users, and notification preferences are split into `communityProfiles/{userId}/private/prefs` readable/writable ONLY by `isOwner(userId)`.
3. **Zero Unverified Spoofing or Self-Promotion:** Users cannot set `pinned: true` on posts, cannot forge another UID in `authorUid` or `reporterUid`, and cannot mutate `status` on `/communityReports/{reportId}` (Admin-only).
4. **Notification & Report Privacy:** `/communityNotifications/{notifId}` restricts `get`/`list` strictly to `existing().recipientUid == request.auth.uid || isAdmin()`. `/communityReports/{reportId}` restricts `get`/`list` strictly to `isAdmin() || existing().reporterUid == request.auth.uid`.
5. **Deterministic Reactions & Validated Counts:** `/communityReactions/{reactionId}` requires `id == targetType + '_' + targetId + '_' + uid` and `uid == request.auth.uid`, preventing duplicate vote inflation or impersonation.

## 4. ZIHNORA Social Network Security Invariants
1. **Post & Story Audience Enforcement:** `only_me` content is readable strictly by the author (`authorUid == request.auth.uid`) or Admin; `friends` content checks verified mutual friendship (`/socialFriendRequests`); `followers` content checks active follow (`/socialFollows`) or mutual friendship.
2. **Real-Time Messenger Isolation:** `/socialChats/{chatId}` and `/socialChats/{chatId}/messages/{msgId}` enforce `request.auth.uid in participantUids` on every `get`, `list`, and `create` via parent chat lookup (`Master Gate`).
3. **Friend Request & Follow Integrity:** Users can only create friend requests where `fromUid == request.auth.uid && status == 'pending'`, and only the recipient (`toUid == request.auth.uid`) can accept or reject. Follows are strictly self-initiated (`followerUid == request.auth.uid`).
4. **Media Isolation & Size Bounds:** Uploaded photos and videos live in dedicated `/socialMedia/{mediaId}` and `/chunks/{chunkId}` documents with strict size limits (`<= 750 KB` per chunk) and allowlisted MIME types (`image/jpeg`, `image/png`, `image/webp`, `video/mp4`, `video/webm`), keeping feed documents compact and fast.
5. **Suspended Accounts & Safe Links:** Admin suspension flags (`suspended: true`) block new posts/comments/stories/messages, and all shared URLs reject `javascript:` / `data:` schemes.

