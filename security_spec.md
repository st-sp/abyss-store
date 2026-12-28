# Abyss Store Security Specification

## 1. Data Invariants
1. User profiles (`/users/{userId}`) contain private PII (`email`) and are accessible only by `request.auth.uid == userId` or the verified store admin (`bloxfflorde@gmail.com`).
2. Orders (`/orders/{orderId}`) must always bind `userId == request.auth.uid` at creation with `status == 'pending'`, valid `robloxUsername` regex `^[a-zA-Z0-9_]+$`, bounded field lengths, and `request.time` timestamps.
3. Order owners may only cancel their own `pending` orders (`status` -> `'cancelled'`, `updatedAt` == `request.time`). Completed or cancelled orders are terminally locked except for the verified admin.
4. Customer reviews (`/reviews/{reviewId}`) contain no PII, are publicly readable, and may only be created by verified signed-in users with `rating` in `1..5` and `comment` length `5..500`. Setting `verifiedPurchase: true` requires a non-empty `orderId` owned by `request.auth.uid`.
5. Support messages (`/supportMessages/{messageId}`) are scoped to their creator (`userId == request.auth.uid`) or the verified admin.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Order**: Create `/orders/o1` with `userId: "victim_uid"` while authenticated as `"attacker_uid"`.
2. **Shadow Field Injection on Order**: Create `/orders/o2` with extra field `isPaid: true` or `discountPercent: 100`.
3. **Price / Status Forgery on Order Create**: Create `/orders/o3` with `status: "completed"` or `priceUsd: -5`.
4. **Client Timestamp Forgery**: Create `/orders/o4` with client-picked `createdAt` instead of `request.time`.
5. **Resource Exhaustion via Oversized ID**: Create `/orders/` with a 1500-char document ID or invalid characters (`../bad`).
6. **Unauthorized Cross-User Order List**: Query `/orders` without `where('userId', '==', auth.uid)` as a non-admin customer.
7. **Terminal State Overwrite**: Attempt to update a `completed` or `cancelled` order back to `pending` as a normal user.
8. **Invalid Update Value Poisoning**: Update `/orders/o1` with `status: true` (boolean) or `notes` exceeding 400 characters.
9. **Spoofed Verified Purchase Review**: Create `/reviews/r1` with `verifiedPurchase: true` and an `orderId` belonging to another user (or empty).
10. **PII Blanket Read on Users**: Attempt `get` or `list` on `/users/{otherUid}` as a non-owner customer.
11. **Unverified Admin Email Spoof**: Attempt admin write with `token.email == "bloxfflorde@gmail.com"` and `email_verified: false`.
12. **Oversized Support Message / Shadow Role**: Create `/supportMessages/m1` with `message.size() == 2000` or extra key `isAdmin: true`.
