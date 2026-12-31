# Voltra Security Specification (Phase 0 TDD)

## Data Invariants
1. A customer profile (`/users/{userId}`) can only be read or updated by its owner or a verified admin. Users can never elevate `role` or modify `isBlocked`.
2. Catalog collections (`/products`, `/categories`, `/brands`, `/heroSlides`, `/settings`) are publicly readable and writable only by verified administrators.
3. Orders (`/orders/{orderId}`) must carry `userId == request.auth.uid`, valid non-negative monetary totals, bounded item count (`<= 50`), and server-enforced creation timestamps or ISO strings within validation limits. Customers cannot self-mark orders as `delivered` or `refunded`.
4. All document IDs in single-document operations match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters.
5. List queries on `/orders`, `/returns`, and `/notifications` evaluate `resource.data.userId == request.auth.uid || isAdmin()`.
6. Personally identifiable information (`email`, `phone`, `address`) is never exposed to other customers.
7. Newsletter subscriptions only permit valid email strings `<= 200` chars on `create`; reads are restricted to verified admins.
8. Admin email checks strictly verify `request.auth.token.email_verified == true`.

## Dirty Dozen Rejection Scenarios
1. Self-promotion: customer writes `{ role: "admin" }` during profile create/update -> DENIED.
2. Unverified admin email spoof: `email == "mahendarreddykommidi82@gmail.com"` with `email_verified: false` -> DENIED.
3. Cross-user order read: user A calls `get` or `list` on user B's order -> DENIED.
4. Customer marks order refunded: user updates `status: "refunded"` or `paymentStatus: "refunded"` -> DENIED.
5. Shadow field injection: user adds `isVerified: true` on `/users/{uid}` update -> DENIED.
6. ID poisoning: creating `/products/` with 500-char or special-char document ID -> DENIED.
7. Negative price/total: creating order with `total: -100` -> DENIED.
8. Unauthorized catalog mutation: non-admin updates `/products/{id}` price -> DENIED.
9. Newsletter scraping: non-admin executes `list` on `/newsletter` -> DENIED.
10. Cross-user review impersonation: user A creates review with `userId: userB` -> DENIED.
11. Unauthorized inventory tampering: non-admin writes to `/inventoryLogs` -> DENIED.
12. Terminal order modification: non-admin mutates an order whose status is `delivered` or `refunded` -> DENIED.
