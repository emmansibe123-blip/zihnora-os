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
