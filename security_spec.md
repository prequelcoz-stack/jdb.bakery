# Security Specification – JDB Bakery and Fruits Stall

## 1. Data Invariants
1. Every document in `/products/{productId}` must match the strict `Product` schema with required keys `['title', 'description', 'price', 'imageUrl', 'published', 'authorUid', 'createdAt', 'updatedAt']` and no extra shadow fields.
2. Only a verified admin (`request.auth.token.email_verified == true` with email matching the store owner `prequel.coz@gmail.com` or an existing `/admins/{uid}` marker) may create, update, or delete products.
3. Unauthenticated visitors and non-admin users may only read/list products where `published == true`.
4. `authorUid` and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
5. `imageUrl` must be an HTTPS URL or a safe compressed `data:image/(jpeg|png|webp);base64,...` string bounded to `250000` characters.
6. Document IDs must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
7. `/admins/{adminId}` forbids all client writes and list queries; users may only `get` their own marker document.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated create** on `/products/p1` -> `PERMISSION_DENIED`.
2. **Non-admin verified user create** on `/products/p2` -> `PERMISSION_DENIED`.
3. **Email-spoofed unverified admin** (`email_verified: false`, `email: 'prequel.coz@gmail.com'`) create -> `PERMISSION_DENIED`.
4. **Shadow field injection** (`isFeatured: true`) on create -> `PERMISSION_DENIED`.
5. **Identity spoofing** (`authorUid: 'other-uid'`) on create -> `PERMISSION_DENIED`.
6. **Client-forged timestamp** (`createdAt: '2020-01-01T00:00:00Z'`) on create -> `PERMISSION_DENIED`.
7. **Malicious image scheme** (`imageUrl: 'javascript:alert(1)'`) -> `PERMISSION_DENIED`.
8. **XSS HTML data URL** (`imageUrl: 'data:text/html;base64,PHNjcmlwdD4='`) -> `PERMISSION_DENIED`.
9. **Oversized document ID poisoning** (150-char ID) -> `PERMISSION_DENIED`.
10. **Mutation of immutable `createdAt` or `authorUid`** on update -> `PERMISSION_DENIED`.
11. **Value poisoning** (`title: 12345` or 500-char title) on update -> `PERMISSION_DENIED`.
12. **Self-assigned admin escalation** (client write to `/admins/{uid}`) -> `PERMISSION_DENIED`.

## 3. Red Team Audit Summary
- Global default-deny rule placed first inside `match /databases/{database}/documents`.
- All `list` queries enforce `resource.data.published == true || isAdmin()`.
- `isValidProduct(incoming())` wraps both `create` and `update` with strict size/type/regex checks.
- No PII is stored in public collections.
