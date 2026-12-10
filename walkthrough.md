# Security Summary

**Reviewed Files**: 14 (`server.ts`, `src/middleware/auth.ts`, `src/db/index.ts`, `src/db/users.ts`, `src/db/schema.ts`, `src/db/seedDefaults.ts`, `src/lib/firebase-admin.ts`, `src/core/firebase.ts`, `src/core/AppContext.tsx`, `src/admin/IsolatedAdminPortal.tsx`, `src/core/AdminSecurityManager.tsx`, `src/core/AdminMemberInspectorModal.tsx`, `src/components/ResilientImage.tsx`, `src/core/DepositQrCard.tsx`)
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Client-Supplied Item Pricing & Commission | `server.ts` | 1094 | `POST /api/payments/create-intent` and `POST /api/orders/manual-utr` fell back to client-submitted `item.price` and `item.directCommission` when an item ID was not found in server catalog data. | High | Fixed | Removed client price/commission fallbacks and rejected unknown catalog item IDs with HTTP `400`. |
| Non-Atomic Wallet Debit & Concurrent Review | `server.ts` | 1834 | `POST /api/withdrawals` read `walletBalance` before updating without a balance condition, and admin deposit/withdrawal/franchise review endpoints checked `pending` status before updating without a conditional `WHERE status = 'pending'` clause. | High | Fixed | Switched withdrawal debit to an atomic conditional SQL update (`wallet_balance >= amount`) and added atomic `WHERE status = 'pending'` updates with `.returning()` on all three review routes. |
| Unverified Bootstrap Admin Email | `src/middleware/auth.ts` | 173 | Firebase ID tokens did not check `email_verified` before checking the bootstrap admin email address. | High | Fixed | Propagated `emailVerified` from verified Firebase ID tokens and required `emailVerified === true` for bootstrap Super Admin privileges and first-run master password setup. |
| Cross-User Genealogy Node Placement | `server.ts` | 2317 | `POST /api/genealogy/place` allowed any signed-in member to insert a pending node under any arbitrary `parentNodeId`. | Medium | Fixed | Added an ownership/downline tree traversal check so members can only place new entries under themselves or their verified downline (unless Super Admin). |
| Media URL Validation & Auth Rate Limits | `server.ts` | 199 | Uploaded proof/catalog/slide/QR image URLs were not validated against unsafe URI schemes, and partner registration/admin password setup routes lacked rate limiting. | Medium | Fixed | Added server and UI URL scheme filtering (`https://`, `http://`, relative `/`, and raster `data:image/*`), rate limiting on registration and admin credential routes, and safe security response headers. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Password Hashing & Exposure | `server.ts`, `src/db/users.ts` | All partner, Main Admin, and Sub-Admin passwords are salted and hashed with `scrypt` (`timingSafeEqual` verification), and `sanitizePublicUser()` strips `passwordHash` from every API response. |
| Database Queries | `server.ts`, `src/db/users.ts` | All PostgreSQL queries use Drizzle ORM parameterized bindings (`eq`, `and`, `ilike`, `inArray`, `sql` tagged templates), preventing SQL injection. |
| Session Cookies & Origin Checks | `src/middleware/auth.ts`, `server.ts` | Session tokens are HMAC-SHA256 signed with `HttpOnly; Secure; SameSite=None; Partitioned` cookies over HTTPS and verified `Origin`/`X-Forwarded-Host` or `X-Requested-With` on cookie-authenticated mutations. |
| Admin Isolation | `server.ts`, `src/admin/IsolatedAdminPortal.tsx` | All `/api/admin/*` routes verify a signed `sh_admin_session` claim scoped to `super_admin` or explicit Sub-Admin payment/withdrawal permissions, and `impersonate` clears the admin cookie before switching to a member session. |

## PoC Verification

### 1. Client-Supplied Price & Commission Tampering Blocked
#### Summary
| Field | Value |
|---|---|
| Issue Type | Price & Commission Manipulation |
| Impact | High |
| Affected File | `server.ts:1094` |
| Test Scenario | `POST /api/payments/create-intent` with `{ items: [{ id: "fake-item-999", title: "Tampered", price: 1, directCommission: 50000, quantity: 1 }] }` |

#### How It Was Fixed
Removed the fallback to `item.price` and `item.directCommission`; both `create-intent` and `manual-utr` now require every item ID to exist in the server catalog, Joint Care package map, or fixed fallback catalog map.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated request hits `POST /api/payments/create-intent` with `id: "fake-item-999"`. | Enters item validation loop |
| 2 | Server checks `dbPriceMap.get("fake-item-999")`, `JOINT_CARE_MAP.get(...)`, and `FALLBACK_PRICES[...]`. | All three return `undefined` |
| 3 | Guard at `server.ts:1094` returns `400 { error: "Unknown or unavailable catalog item in cart." }`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Attackers can no longer inject arbitrary item prices or inflate upline commissions through custom item IDs.

### 2. Concurrent Double-Withdrawal & Double-Review Blocked
#### Summary
| Field | Value |
|---|---|
| Issue Type | Concurrency / Double-Spend Race Condition |
| Impact | High |
| Affected File | `server.ts:1834` |
| Test Scenario | Two simultaneous `POST /api/withdrawals` requests for ₹1,000 when wallet balance is ₹1,000, or two simultaneous `POST /api/admin/deposits/:id/review` calls |

#### How It Was Fixed
Wallet debits in `POST /api/withdrawals` execute as a single atomic SQL update gated by `gte(users.walletBalance, amount)`, and all admin review endpoints transition `status = 'pending'` atomically inside a transaction with `.returning()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Two concurrent withdrawal transactions execute `UPDATE users SET wallet_balance = GREATEST(0, wallet_balance - 1000) WHERE uid = $1 AND wallet_balance >= 1000`. | PostgreSQL acquires row lock for TX1 |
| 2 | TX1 updates the row to `0` and commits; TX2 re-evaluates `wallet_balance >= 1000` (`0 >= 1000` is false) and updates `0` rows. | TX2 receives empty `.returning()` |
| 3 | Guard throws `'Insufficient wallet balance.'` and returns `400`, rolling back TX2. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Concurrent requests cannot overdraw wallet balances or process the same deposit, withdrawal, or franchise approval twice.

### 3. Unverified Firebase Email Spoofing Blocked
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unverified Email Privilege Check |
| Impact | High |
| Affected File | `src/middleware/auth.ts:173` |
| Test Scenario | Firebase ID token containing bootstrap admin email with `email_verified: false` sent to `GET /api/admin/auth-status` or `POST /api/admin/setup-master-password` |

#### How It Was Fixed
`resolveBearerUser` now captures `Boolean(decoded.email_verified)` into `req.user.emailVerified`, and `resolveAdminAccessFromDb` grants bootstrap admin privileges only when `emailVerified === true`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Firebase token with `email_verified: false` is decoded at `src/middleware/auth.ts:173`. | Sets `req.user.emailVerified = false` |
| 2 | `resolveAdminAccessFromDb(uid, email, false)` skips the bootstrap admin branch at `server.ts:218`. | Bootstrap match bypassed |
| 3 | `setup-master-password` rejects at `server.ts:2482` with HTTP `403`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Unverified Firebase email accounts cannot claim or unlock Main Admin privileges.
