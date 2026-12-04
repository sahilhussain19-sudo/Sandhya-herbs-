# Security Specification & Dirty Dozen Payloads

## 1. Data Invariants
1. **Identity Integrity**: A user document at `/users/{userId}` can only be created when `uid == request.auth.uid == userId` and initial `role == 'member'` (unless verified bootstrap admin with `email_verified == true`).
2. **No Self-Assigned Privileges**: Non-admin users cannot set or mutate `role`, `walletBalance`, `totalEarned`, `rank`, `status`, or write to `/admins/{uid}` or `/systemConfig/{id}`.
3. **PII Isolation**: `/users/{userId}` contains `email` and `phone` and is readable ONLY by the document owner or a verified admin. `/genealogyNodes/{nodeId}` contains zero PII. `/loginDirectory/{phoneHash}` forbids `list` queries (`allow list: if false`) and indexes only hashed phone keys mapped to login identifiers.
4. **Payment Integrity**: An order at `/orders/{orderId}` must have `userId == request.auth.uid`, positive `subtotal` and `itemsCount`, and a verified `paymentSignature` before creation.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.
6. **Terminal State Locking**: Completed/cancelled orders and paid-out commission records cannot be mutated by non-admins.
7. **Secure List Queries**: Every `allow list` rule evaluates `resource.data` directly without `get()` or `exists()`.
8. **Password Hash Isolation**: `/adminCredentials/{credId}` is strictly readable/writable by Main Admin (`isAdmin()`). `/subAdmins/{uid}` can only be written/listed by Main Admin (`isAdmin()`); a Sub-Admin can only read their own record.
9. **Limited Sub-Admin Power Separation**: A Sub-Admin with `canApprovePayments == true` can only update deposit/order verification fields and cannot touch catalog, heroSlides, mlmLevels, rankRewards, systemConfig, franchise slots, or member roles/deletions. A Sub-Admin with `canApproveWithdrawals == true` can only settle pending withdrawal requests and refund wallets on rejection.

## 2. The "Dirty Dozen" Attack Payloads
1. **Privilege Escalation on Signup**: `POST /users/attacker1` with `{ role: 'admin', walletBalance: 999999 }` -> `PERMISSION_DENIED`.
2. **Ghost Field Shadow Update**: `PATCH /users/u1` with `{ displayName: 'Legit', isSuperAdmin: true }` -> `PERMISSION_DENIED`.
3. **PII Cross-Read**: `GET /users/victimUid` by `attackerUid` -> `PERMISSION_DENIED`.
4. **Unverified Email Spoof**: Request with `email: 'sahilhussain19@gmail.com'` and `email_verified: false` -> `PERMISSION_DENIED` on all admin/sub-admin operations.
5. **ID Poisoning**: `SET /orders/<2000-char-junk-id>` -> `PERMISSION_DENIED`.
6. **Order Owner Spoofing**: `CREATE /orders/o1` with `userId: 'otherUser'` -> `PERMISSION_DENIED`.
7. **Negative Subtotal Fraud**: `CREATE /orders/o2` with `subtotal: -500` -> `PERMISSION_DENIED`.
8. **Terminal Order Reopen**: `UPDATE /orders/completedOrder` by owner changing `status: 'processing'` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: `CREATE /notifications/n1` with `createdAt: '2020-01-01'` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Catalog Price Tampering**: Non-admin `UPDATE /catalog/item1` with `price: 1` -> `PERMISSION_DENIED`.
11. **Admin Registry Injection**: Non-admin `CREATE /admins/attacker` -> `PERMISSION_DENIED`.
12. **Blanket Order List Scraping**: Non-admin `LIST /orders` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
13. **Sub-Admin Scope Escalation**: Sub-Admin updating `/systemConfig/default` or `/catalog/item1` or elevating self in `/subAdmins/{uid}` -> `PERMISSION_DENIED`.
14. **Master Password Hash Exfiltration**: Sub-Admin or member reading `/adminCredentials/master` -> `PERMISSION_DENIED`.
15. **Login Directory Scraping & Hijack**: `LIST /loginDirectory` or updating another user's `/loginDirectory/{phoneHash}` -> `PERMISSION_DENIED`.
