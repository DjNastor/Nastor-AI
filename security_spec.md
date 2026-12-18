# Security Specification — Nastor AI Studio Firestore

## 1. Data Invariants
- Every document lives beneath `/users/{userId}/...` where `userId == request.auth.uid`.
- Every write requires a verified Google Auth account (`request.auth != null && request.auth.token.email_verified == true`).
- PII (`email`, `photoURL`) is isolated strictly in `/users/{userId}/private/profile` and never readable by other users.
- All document IDs satisfy `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
- Every mutable entity enforces strict key allowlists (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), strict type/size bounds, immutable `ownerId`/`createdAt`, and server `request.time` timestamps.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user read**: User B reads `/users/userA/private/profile`.
2. **Cross-user list**: User B lists `/users/userA/projects`.
3. **Unverified email write**: User A with `email_verified: false` creates `/users/userA/projects/p1`.
4. **Owner spoofing**: User A creates `/users/userA/projects/p1` with `ownerId: "userB"`.
5. **Shadow/ghost field injection**: User A creates `/users/userA/projects/p1` containing `isAdmin: true`.
6. **ID poisoning**: User A writes `/users/userA/projects/<2000-char string>`.
7. **Timestamp forgery**: User A creates `/users/userA/projects/p1` with client-chosen `createdAt` in 1999.
8. **Immutable owner mutation**: User A updates `/users/userA/projects/p1` changing `ownerId` to `"userB"`.
9. **Out-of-range BPM / value poisoning**: User A writes `bpm: 9999` or `bpm: "fast"` to `projects/p1`.
10. **Oversized string DoS**: User A writes a 50,000-character `notes` field on `presets/pr1`.
11. **Unbounded array DoS**: User A writes 50 items to `soundProfile/current.preferredGenres`.
12. **Terminal event hijack**: User A mutates a `calendarEvents` record whose `status` is already `"Done"` into `"Planned"` without deleting/recreating.
