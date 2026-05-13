# Post & Category Model Design

**Date:** 2026-05-13  
**Status:** Approved

## Overview

Add `Category` and `Post` models to the SilentSleep admin backend. Posts are long-form blog/educational articles authored by the admin, with a draft/published lifecycle. Categories are a separate collection; posts reference them by ObjectId.

---

## Data Models

### Category (`src/models/category.model.ts`)

| Field | Type | Constraints |
|---|---|---|
| `name` | String | required, unique, trimmed |
| `slug` | String | required, unique, lowercase — auto-generated from `name` on pre-save |
| `description` | String | optional |
| `createdAt` / `updatedAt` | Date | auto via `timestamps: true` |

### ImageObject (embedded subdocument, shared)

| Field | Type | Constraints |
|---|---|---|
| `url` | String | required |
| `alt` | String | optional |
| `caption` | String | optional |

### Post (`src/models/post.model.ts`)

| Field | Type | Constraints |
|---|---|---|
| `title` | String | required, trimmed |
| `slug` | String | required, unique, lowercase — auto-generated from `title` on pre-save |
| `content` | String | required — raw markdown |
| `excerpt` | String | required — short summary for cards/feed |
| `coverImage` | ImageObject | optional |
| `images` | ImageObject[] | default `[]` — additional embedded images |
| `tags` | String[] | default `[]` |
| `readTimeMinutes` | Number | required, min 1 |
| `category` | ObjectId | required, ref `Category` |
| `status` | `draft` \| `published` | default `draft` |
| `publishedAt` | Date | null until published; auto-set by service when status → `published` |
| `featuredAt` | Date | null by default; set when admin features/pins a post |
| `createdAt` / `updatedAt` | Date | auto via `timestamps: true` |

---

## Zod Schemas (`src/types/index.ts`)

```ts
imageSchema = { url: string (url), alt?: string, caption?: string }

createCategorySchema = { name: string, description?: string }
updateCategorySchema = partial(createCategorySchema)

createPostSchema = {
  title: string,
  excerpt: string,
  content: string,
  readTimeMinutes: number (min 1),
  category: string (ObjectId),
  coverImage?: imageSchema,
  images?: imageSchema[] (default []),
  tags?: string[] (default []),
  status?: "draft" | "published" (default "draft"),
  featuredAt?: ISO date string | null,
}
updatePostSchema = partial(createPostSchema)
```

`publishedAt` is never accepted from the client — set automatically by the service layer.

---

## API Routes

### Category (`src/routes/category.routes.ts`) — all protected

| Method | Path | Action |
|---|---|---|
| GET | `/api/categories` | List all categories |
| POST | `/api/categories` | Create category |
| PATCH | `/api/categories/:id` | Update category |
| DELETE | `/api/categories/:id` | Delete category (blocked if posts exist) |

### Post (`src/routes/post.routes.ts`) — all protected

| Method | Path | Action |
|---|---|---|
| GET | `/api/posts` | List posts (filter by `status`, `category`, `tags`) |
| GET | `/api/posts/:id` | Get single post (category populated) |
| POST | `/api/posts` | Create post |
| PATCH | `/api/posts/:id` | Update post |
| DELETE | `/api/posts/:id` | Delete post |

---

## Service Layer Logic

- `publishedAt` auto-set in `updatePost` when `status` transitions to `"published"` and `publishedAt` is currently null
- `featuredAt` set to `new Date()` when client sends a truthy value; cleared to `null` when client sends `null`
- Deleting a category with existing posts throws `AppError(400)` — no orphaning
- Duplicate slug on create/update caught from MongoDB and re-thrown as `AppError(400, "Slug already exists")`
- Invalid ObjectId for `category` field throws `AppError(400)`

---

## Error Handling

| Scenario | HTTP Status |
|---|---|
| Post/Category not found | 404 |
| Slug already exists | 400 |
| Delete category with existing posts | 400 |
| Invalid ObjectId format | 400 |
| Zod validation failure | 400 (via existing `validate` middleware) |

---

## Testing

- `tests/post.service.test.ts` — service unit tests: create, update, publish lifecycle, `publishedAt` auto-set, slug conflict
- `tests/category.service.test.ts` — service unit tests: create, delete-with-posts guard
- `tests/post.routes.test.ts` — supertest integration: auth guard, validation, CRUD happy paths

All tests use `mongodb-memory-server` with existing `connectTestDB` / `disconnectTestDB` / `clearTestDB` helpers.
