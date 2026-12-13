# Security Specification & Payload-First TDD — SERAI NAURANG DELIVERY

## 1. Data Invariants
1. **Privilege Escalation Prevention**: Only the bootstrapped Super Admin (`business767875@gmail.com` with `email_verified == true`) can create, update, or delete `/riders/{riderId}` and `/riderEmails/{email}`. Customers can never self-register as riders or admins.
2. **Customer Rider Location Isolation**: Customers can NEVER read `/riders/{riderId}` directly. Customers can only read their own `/orders/{orderId}` where `customerUid == request.auth.uid`, which contains `riderLat`/`riderLng` strictly for the rider assigned to that specific order.
3. **Rider Fleet Visibility**: Verified Riders (`exists(/databases/$(database)/documents/riderEmails/$(request.auth.token.email.lower()))`) can read all `/riders/{riderId}` documents so every rider sees every rider's live GPS location on the map.
4. **Order Integrity & Terminal State Locking**: Orders are created with `customerUid == request.auth.uid`, `status in ['pending', 'scheduled_daytime']`, and server `createdAt == request.time`. Once `status` is `'completed'` or `'cancelled'`, non-admins cannot mutate the order.
5. **Chat Isolation & Role Authenticity**: `senderUid` must equal `request.auth.uid`, `senderRole` must match the caller's actual role, and `rider_fleet` messages are strictly inaccessible to customers.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Profile Escalation**: Customer writes `/users/{uid}` with `role: "admin"`.
2. **Self-Rider Registration**: Customer attempts `create` on `/riders/fakeRider` or `/riderEmails/attacker@gmail.com`.
3. **Unassigned Rider Location Snooping**: Customer calls `get` or `list` on `/riders`.
4. **Unverified Email Admin Spoof**: Token has `email: "business767875@gmail.com"` with `email_verified: false`.
5. **Order Spoofing**: Customer creates `/orders/o1` with `customerUid: "someone_else"` or `status: "completed"`.
6. **Ghost Field Injection (Shadow Update)**: User adds `"isAdmin": true` or `"discount": 999` to `/orders/o1`.
7. **Post-Completion Order Tampering**: Rider attempts to update `/orders/o1` after `status == "completed"`.
8. **Unassigned Rider Hijack**: Rider A attempts to update or complete `/orders/o2` assigned to Rider B.
9. **Resource Exhaustion (1MB ID / String)**: Attacker writes `/orders/${'a'.repeat(500)}` or `itemsText` > 1000 chars.
10. **Client-Side Timestamp Forgery**: Order created with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
11. **Fleet Chat Spying**: Customer calls `list` on `/chatMessages` with `channelType == "rider_fleet"`.
12. **Chat Role Spoofing**: Customer sends message in `/chatMessages` claiming `senderRole: "admin"` or `senderUid: "other"`.
