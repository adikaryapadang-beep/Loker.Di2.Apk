# Security Specification & Threat Model — LOKER.DI

## 1. Data Invariants
1. **Identity Integrity**: A user document `/users/{userId}` can only be created or read by `request.auth.uid == userId` or an admin. Users cannot self-assign admin status or lift a `suspended` status.
2. **Phone Number & PII Isolation**: Public `/posts/{postId}` documents do NOT store raw phone numbers or raw GPS coordinates. WhatsApp numbers live in `/posts/{postId}/contact/whatsapp` (readable only via single-document `get`, never `list`ed) and GPS is rounded to ~1 km (`approxLat`/`approxLng`).
3. **Server-Enforced 90-Day Validity**: On creation or reactivation, `expiresAt` MUST fall within `[request.time + 89d, request.time + 91d]` and `createdAt`/`updatedAt` MUST equal `request.time`.
4. **Suspended Account Lockout**: Users whose `/users/{uid}` document has `accountStatus == 'suspended'` cannot create or reactivate posts.
5. **Admin Isolation**: Only verified admins (`exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified bootstrap owner email) can view all users, view all reports, hide/delete any post, suspend accounts, or update `/appConfig/admob`.
6. **Moderation Integrity**: Reports can only be created with `status == 'pending'` and `reporterId == request.auth.uid`; only admins may update report status.

## 2. Dirty Dozen Adversarial Payloads
1. **Self-Admin Escalation**: Creating `/admins/attackerUid` as a regular signed-in user -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on User**: Creating `/users/{uid}` with extra field `isAdmin: true` -> `PERMISSION_DENIED` (`keys().hasOnly(...)`).
3. **Unsuspending Own Account**: Updating `/users/{uid}` `accountStatus` from `'suspended'` to `'active'` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(['displayName', 'photoUrl', 'updatedAt'])`).
4. **PII Blanket Read on `/users`**: Attempting `get` or `list` on `/users/otherUid` as a non-admin -> `PERMISSION_DENIED`.
5. **Post Ownership Spoofing**: Creating `/posts/p1` with `ownerId: 'victimUid'` -> `PERMISSION_DENIED`.
6. **Infinite Post Expiry Forgery**: Creating `/posts/p1` with `expiresAt` set to year 2099 -> `PERMISSION_DENIED`.
7. **Post Hijacking Update**: Non-owner updating another user's `/posts/p1` title or status -> `PERMISSION_DENIED`.
8. **Suspended User Posting**: User with `accountStatus == 'suspended'` attempting to create `/posts/p2` -> `PERMISSION_DENIED`.
9. **Hidden Post Public Scraping**: Unauthenticated user listing `/posts` where `status == 'hidden_admin'` -> `PERMISSION_DENIED`.
10. **Contact List Scraping**: Attempting `list` on `/posts/{postId}/contact` -> `PERMISSION_DENIED`.
11. **Report Pre-Approval Spoofing**: Creating `/reports/r1` with `status: 'dismissed'` or `reporterId: 'other'` -> `PERMISSION_DENIED`.
12. **AdMob Config Tampering**: Non-admin writing to `/appConfig/admob` -> `PERMISSION_DENIED`.
