# Security Specification — Hearth & Pantry Firestore Rules

## 1. Data Invariants
1. **Owner-Only PII Isolation**: `/users/{userId}` contains `email` (PII). Only `request.auth.uid == userId` may read or write this document; `allow list` is denied globally on `/users`.
2. **Scoped User Subcollections**: `/users/{userId}/groceryItems/{itemId}`, `/users/{userId}/nutritionLogs/{logId}`, `/users/{userId}/recipeCollections/{collectionId}`, and `/users/{userId}/recipeRatings/{recipeId}` strictly require `request.auth.uid == userId` AND `data.userId == request.auth.uid`, with `userId` immutable after creation.
3. **Verified Identity on All Writes**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Strict Server Timestamps**: `createdAt` and `updatedAt` MUST equal `request.time` on creation; `updatedAt` MUST equal `request.time` on update, and `createdAt` MUST remain immutable.
5. **Master Gate Relational Sync**: Every access to `/mealCircles/{circleId}/plans/{weekId}` and `/mealCircles/{circleId}/recipeRatings/{recipeId}` requires authoritative membership via `exists(/databases/$(database)/documents/mealCircles/$(circleId)/members/$(request.auth.uid))`.
6. **Atomicity Guarantee**: Creating a `MealCircle` atomically creates the owner's `/members/{uid}` document (`existsAfter`); joining a `MealCircle` atomically appends `request.auth.uid` to `memberIds` (bounded `<= 12`) AND creates `/members/{uid}` with `role == 'member'` (`existsAfter` / `getAfter`).
7. **Zero Unverified List Queries**: Every `allow list` checks `resource.data` directly without `get()` or `exists()` calls.
8. **Path Variable & Payload Size Hardening**: Every single-doc rule validates `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and every string and array enforces explicit `.size()` bounds.
9. **Per-Member Rating Isolation**: On `/mealCircles/{circleId}/recipeRatings/{recipeId}`, a circle member may only create, update, or remove their own `request.auth.uid` entry inside `ratingsByUser` (enforced via `ratingsByUser.diff(...).affectedKeys().hasOnly([request.auth.uid])`), with integer star scores strictly bounded to `1..5`.

## 2. Adversarial Payloads (All Must Return PERMISSION_DENIED)

1. **PII Cross-User Read**: Authenticated user `bob` attempts `get` on `/users/alice`.
2. **Users Collection Scrape**: Authenticated user `bob` attempts `list` on `/users`.
3. **Shadow Ghost Field Injection**: Owner `alice` creates `/users/alice` with extra field `isAdmin: true`.
4. **Identity Spoofing on Grocery Item**: User `alice` creates `/users/alice/groceryItems/item1` with `userId: "bob"`.
5. **Client Timestamp Forgery**: User `alice` creates `/users/alice/nutritionLogs/log1` with a backdated client timestamp instead of `request.time`.
6. **Immutable Field Tampering**: User `alice` updates `/sharedRecipes/rec1` attempting to mutate `authorId` or `createdAt`.
7. **Unverified Email Write**: User with `email_verified: false` attempts to create a `SharedRecipe`.
8. **Self-Assigned Circle Owner Escalation**: User `bob` joins `/mealCircles/circle_ABC123` and creates `/mealCircles/circle_ABC123/members/bob` with `role: "owner"`.
9. **Orphaned Circle Creation (Atomicity Bypass)**: User `alice` creates `/mealCircles/circle_XYZ789` without atomically creating `/mealCircles/circle_XYZ789/members/alice`.
10. **Non-Member Plan Read/Write (Master Gate Bypass)**: Non-member `eve` attempts to `get` or `update` `/mealCircles/circle_ABC123/plans/week_2026_11_30`.
11. **ID Poisoning Attack**: User `alice` attempts to write `/sharedRecipes/../../bad$id!with*invalidchars` or a 200-char document ID.
12. **Denial-of-Wallet Oversized Payload**: User `alice` attempts to create a `SharedRecipe` with a 10,000-char `summary` or 150 `dietaryTags`.
13. **Cross-User Collection Access**: Authenticated user `bob` attempts to read or create `/users/alice/recipeCollections/col_holiday`.
14. **RecipeCollection Oversized List & Ghost Field**: Owner `alice` attempts to create `/users/alice/recipeCollections/col_1` with 150 `recipeIds` or an undeclared `isPublic: true` field.
15. **Out-of-Range Star Rating Value Poisoning**: Owner `alice` attempts to create `/users/alice/recipeRatings/herb-salmon` with `rating: 99` or non-integer `rating: 4.5`.
16. **Cross-Member Family Rating Tampering**: Circle member `bob` attempts to overwrite `ratingsByUser.alice` on `/mealCircles/circle_ABC123/recipeRatings/herb-salmon`.
17. **Non-Member Family Rating Access (Master Gate Bypass)**: Non-member `eve` attempts to `get` or `update` `/mealCircles/circle_ABC123/recipeRatings/herb-salmon`.
