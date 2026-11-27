# Security Specification — Bengkel Garahan Jati Firestore Rules

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every unspecified path in Firestore MUST be denied (`allow read, write: if false;`).
2. **Public Showcase Read Only for Published Items**: Unauthenticated visitors may `get` and `list` `/repairCases/{caseId}` ONLY when `resource.data.isPublished == true`. Unpublished drafts are readable ONLY by verified admins.
3. **Strict Admin-Only Mutations**: Only verified admins (`request.auth.token.email_verified == true` AND either bootstrapped owner email `buat.ini2111@gmail.com` or verified `/admins/{uid}` membership) may `create`, `update`, or `delete` documents in `/repairCases` and `/workshopSettings/profile`.
4. **No Self-Assigned Admin Escalation**: Non-owner users CANNOT create, modify, or delete documents under `/admins/{adminUid}`.
5. **Identity & Temporal Integrity**:
   - `authorUid` on `/repairCases` must strictly match `request.auth.uid` on create and remain immutable on update.
   - `createdAt` must equal `request.time` on create and remain immutable on update.
   - `updatedAt` must equal `request.time` on every create and update.
6. **Strict Schema & Volumetric Guards**: Every string has bounded `.size()`, URLs must match `^https://.+`, `machinesUsed` is bounded to `1..5` elements from the exact 5-machine allowlist, document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and shadow fields are rejected via `hasOnly()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Anonymous client attempts to create a `/repairCases/fake-1` document -> `PERMISSION_DENIED`.
2. **Non-Admin Authenticated Write**: Regular signed-in Google user (not owner, not in `/admins`) attempts to create a `/repairCases/case-2` -> `PERMISSION_DENIED`.
3. **Unverified Email Spoof**: Request carries owner email `buat.ini2111@gmail.com` with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Self-Assigned Admin Escalation**: Signed-in non-admin attempts to create `/admins/{theirUid}` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: Verified admin creates `/repairCases/case-3` including extra field `isFeaturedOverride: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Admin attempts to create `/repairCases/bad$id/../../../x` or >128-char ID -> `PERMISSION_DENIED`.
7. **Author UID Spoofing**: Admin sets `authorUid: "someone-else"` instead of `request.auth.uid` -> `PERMISSION_DENIED`.
8. **Invalid / Non-HTTPS Image URL**: Admin submits `beforeImageUrl: "javascript:alert(1)"` or `"data:image/png;base64,..."` -> `PERMISSION_DENIED`.
9. **Array Overflow / Invalid Machine ID**: Admin sends `machinesUsed: ["unknown-machine"]` or 6 elements -> `PERMISSION_DENIED`.
10. **Immortal Field Tampering**: Admin updates `/repairCases/case-1` attempting to mutate `createdAt` or `authorUid` -> `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: Admin submits a backdated `createdAt` or `updatedAt` != `request.time` -> `PERMISSION_DENIED`.
12. **Unauthorized Profile Tampering & Draft Scraping**: Non-admin attempts to update `/workshopSettings/profile` WhatsApp number OR list unpublished `/repairCases` where `isPublished == false` -> `PERMISSION_DENIED`.
