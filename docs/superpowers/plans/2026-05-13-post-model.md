# Post & Category Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `Category` and `Post` Mongoose models with full CRUD services, controllers, routes, and tests to the SilentSleep admin backend.

**Architecture:** Two new models (`Category`, `Post`) with a ref relationship. Service layer holds all DB logic; controllers are thin HTTP adapters. All routes are protected by the existing `protect` middleware. TDD throughout — write failing tests first, then implement.

**Tech Stack:** Express 5, TypeScript, Mongoose, Zod, Jest + mongodb-memory-server, supertest

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `src/types/index.ts` | Modify | Add imageSchema, category schemas, post schemas |
| `src/models/category.model.ts` | Create | Category Mongoose model with pre-save slug |
| `src/models/post.model.ts` | Create | Post Mongoose model with ImageObject subdoc, pre-save slug |
| `src/services/category.service.ts` | Create | Category CRUD with delete-guard |
| `src/services/post.service.ts` | Create | Post CRUD with publishedAt/featuredAt auto-logic |
| `src/controllers/category.controller.ts` | Create | Thin HTTP handlers for category routes |
| `src/controllers/post.controller.ts` | Create | Thin HTTP handlers for post routes |
| `src/routes/category.routes.ts` | Create | Category routes wired to controller |
| `src/routes/post.routes.ts` | Create | Post routes wired to controller |
| `src/app.ts` | Modify | Register category and post routes |
| `tests/category.service.test.ts` | Create | Category service unit tests |
| `tests/post.service.test.ts` | Create | Post service unit tests |
| `tests/post.routes.test.ts` | Create | Post + Category route integration tests |

---

## Task 1: Zod Schemas & TypeScript Types

**Files:**
- Modify: `src/types/index.ts`

- [ ] **Step 1: Add schemas to `src/types/index.ts`**

Replace the entire file with:

```ts
import { z } from 'zod';
import { Request } from 'express';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export interface JwtPayload {
  adminId: string;
  email: string;
}

export interface AuthRequest extends Request {
  admin?: JwtPayload;
}

// ─── Image ───────────────────────────────────────────────────────────────────

export const imageSchema = z.object({
  url: z.string().url('Invalid image URL'),
  alt: z.string().optional(),
  caption: z.string().optional(),
});
export type ImageInput = z.infer<typeof imageSchema>;

// ─── Category ─────────────────────────────────────────────────────────────────

export const createCategorySchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  description: z.string().optional(),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.partial();
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

// ─── Post ─────────────────────────────────────────────────────────────────────

export const createPostSchema = z.object({
  title: z.string().min(1, 'Title is required').trim(),
  excerpt: z.string().min(1, 'Excerpt is required'),
  content: z.string().min(1, 'Content is required'),
  readTimeMinutes: z.number().int().min(1, 'Read time must be at least 1 minute'),
  category: z.string().min(1, 'Category is required'),
  coverImage: imageSchema.optional(),
  images: z.array(imageSchema).default([]),
  tags: z.array(z.string()).default([]),
  status: z.enum(['draft', 'published']).default('draft'),
  featuredAt: z.string().datetime().nullable().optional(),
});
export type CreatePostInput = z.infer<typeof createPostSchema>;

export const updatePostSchema = createPostSchema.partial();
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/types/index.ts
git commit -m "feat: add Zod schemas for Category and Post"
```

---

## Task 2: Category Model

**Files:**
- Create: `src/models/category.model.ts`
- Create: `tests/category.model.test.ts`

- [ ] **Step 1: Write failing model test**

Create `tests/category.model.test.ts`:

```ts
import { connectTestDB, disconnectTestDB, clearTestDB } from './helpers/db';
import { Category } from '../src/models/category.model';

beforeAll(connectTestDB);
afterAll(disconnectTestDB);
afterEach(clearTestDB);

describe('Category model', () => {
  it('creates a category and auto-generates a slug from name', async () => {
    const cat = await Category.create({ name: 'Sleep Science' });
    expect(cat.name).toBe('Sleep Science');
    expect(cat.slug).toBe('sleep-science');
  });

  it('enforces unique name', async () => {
    await Category.create({ name: 'Habits' });
    await expect(Category.create({ name: 'Habits' })).rejects.toThrow();
  });

  it('saves optional description', async () => {
    const cat = await Category.create({ name: 'Nutrition', description: 'Food and sleep' });
    expect(cat.description).toBe('Food and sleep');
  });

  it('strips special characters from slug', async () => {
    const cat = await Category.create({ name: 'Sleep & Rest!' });
    expect(cat.slug).toBe('sleep--rest');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest tests/category.model.test.ts --no-coverage
```
Expected: FAIL — `Cannot find module '../src/models/category.model'`

- [ ] **Step 3: Create `src/models/category.model.ts`**

```ts
import mongoose, { Document, Schema } from 'mongoose';

export interface ICategory extends Document {
  name: string;
  slug: string;
  description?: string;
}

const toSlug = (str: string) =>
  str
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String },
  },
  { timestamps: true },
);

categorySchema.pre('save', function (next) {
  if (this.isModified('name')) {
    this.slug = toSlug(this.name);
  }
  next();
});

export const Category = mongoose.model<ICategory>('Category', categorySchema);
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest tests/category.model.test.ts --no-coverage
```
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/models/category.model.ts tests/category.model.test.ts
git commit -m "feat: add Category model with pre-save slug generation"
```

---

## Task 3: Post Model

**Files:**
- Create: `src/models/post.model.ts`
- Create: `tests/post.model.test.ts`

- [ ] **Step 1: Write failing model test**

Create `tests/post.model.test.ts`:

```ts
import mongoose from 'mongoose';
import { connectTestDB, disconnectTestDB, clearTestDB } from './helpers/db';
import { Category } from '../src/models/category.model';
import { Post } from '../src/models/post.model';

beforeAll(connectTestDB);
afterAll(disconnectTestDB);
afterEach(clearTestDB);

const makeCategoryId = () => new mongoose.Types.ObjectId();

describe('Post model', () => {
  it('creates a post and auto-generates a slug from title', async () => {
    const catId = makeCategoryId();
    const post = await Post.create({
      title: 'How Sleep Works',
      excerpt: 'A brief intro',
      content: '# Content',
      readTimeMinutes: 3,
      category: catId,
    });
    expect(post.slug).toBe('how-sleep-works');
    expect(post.status).toBe('draft');
    expect(post.publishedAt).toBeNull();
    expect(post.featuredAt).toBeNull();
    expect(post.images).toEqual([]);
    expect(post.tags).toEqual([]);
  });

  it('stores coverImage with url, alt, and caption', async () => {
    const catId = makeCategoryId();
    const post = await Post.create({
      title: 'Deep Sleep',
      excerpt: 'Short',
      content: 'Body',
      readTimeMinutes: 2,
      category: catId,
      coverImage: { url: 'https://example.com/img.jpg', alt: 'alt text', caption: 'A caption' },
    });
    expect(post.coverImage!.url).toBe('https://example.com/img.jpg');
    expect(post.coverImage!.alt).toBe('alt text');
    expect(post.coverImage!.caption).toBe('A caption');
  });

  it('stores multiple images in images array', async () => {
    const catId = makeCategoryId();
    const post = await Post.create({
      title: 'REM Cycles',
      excerpt: 'Short',
      content: 'Body',
      readTimeMinutes: 4,
      category: catId,
      images: [
        { url: 'https://example.com/a.jpg', alt: 'A' },
        { url: 'https://example.com/b.jpg' },
      ],
    });
    expect(post.images).toHaveLength(2);
    expect(post.images[0].alt).toBe('A');
    expect(post.images[1].alt).toBeUndefined();
  });

  it('enforces unique slug', async () => {
    const catId = makeCategoryId();
    await Post.create({ title: 'Same Title', excerpt: 'x', content: 'x', readTimeMinutes: 1, category: catId });
    await expect(
      Post.create({ title: 'Same Title', excerpt: 'y', content: 'y', readTimeMinutes: 1, category: catId }),
    ).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest tests/post.model.test.ts --no-coverage
```
Expected: FAIL — `Cannot find module '../src/models/post.model'`

- [ ] **Step 3: Create `src/models/post.model.ts`**

```ts
import mongoose, { Document, Schema } from 'mongoose';

export interface IImageObject {
  url: string;
  alt?: string;
  caption?: string;
}

export interface IPost extends Document {
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  coverImage?: IImageObject;
  images: IImageObject[];
  tags: string[];
  readTimeMinutes: number;
  category: mongoose.Types.ObjectId;
  status: 'draft' | 'published';
  publishedAt: Date | null;
  featuredAt: Date | null;
}

const toSlug = (str: string) =>
  str
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

const imageObjectSchema = new Schema<IImageObject>(
  {
    url: { type: String, required: true },
    alt: { type: String },
    caption: { type: String },
  },
  { _id: false },
);

const postSchema = new Schema<IPost>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    content: { type: String, required: true },
    excerpt: { type: String, required: true },
    coverImage: { type: imageObjectSchema },
    images: { type: [imageObjectSchema], default: [] },
    tags: { type: [String], default: [] },
    readTimeMinutes: { type: Number, required: true, min: 1 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    publishedAt: { type: Date, default: null },
    featuredAt: { type: Date, default: null },
  },
  { timestamps: true },
);

postSchema.pre('save', function (next) {
  if (this.isModified('title')) {
    this.slug = toSlug(this.title);
  }
  next();
});

export const Post = mongoose.model<IPost>('Post', postSchema);
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest tests/post.model.test.ts --no-coverage
```
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/models/post.model.ts tests/post.model.test.ts
git commit -m "feat: add Post model with ImageObject subdoc and pre-save slug"
```

---

## Task 4: Category Service

**Files:**
- Create: `src/services/category.service.ts`
- Create: `tests/category.service.test.ts`

- [ ] **Step 1: Write failing service tests**

Create `tests/category.service.test.ts`:

```ts
import { connectTestDB, disconnectTestDB, clearTestDB } from './helpers/db';
import { Category } from '../src/models/category.model';
import { Post } from '../src/models/post.model';
import { categoryService } from '../src/services/category.service';
import mongoose from 'mongoose';

beforeAll(connectTestDB);
afterAll(disconnectTestDB);
afterEach(clearTestDB);

describe('categoryService.listCategories', () => {
  it('returns all categories sorted by name', async () => {
    await Category.create({ name: 'Zebra', slug: 'zebra' });
    await Category.create({ name: 'Apple', slug: 'apple' });
    const result = await categoryService.listCategories();
    expect(result[0].name).toBe('Apple');
    expect(result[1].name).toBe('Zebra');
  });
});

describe('categoryService.createCategory', () => {
  it('creates a category with auto-generated slug', async () => {
    const cat = await categoryService.createCategory({ name: 'Sleep Science' });
    expect(cat.name).toBe('Sleep Science');
    expect(cat.slug).toBe('sleep-science');
  });

  it('throws 400 on duplicate name', async () => {
    await categoryService.createCategory({ name: 'Habits' });
    await expect(
      categoryService.createCategory({ name: 'Habits' }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('saves optional description', async () => {
    const cat = await categoryService.createCategory({ name: 'Nutrition', description: 'About food' });
    expect(cat.description).toBe('About food');
  });
});

describe('categoryService.updateCategory', () => {
  it('updates name and regenerates slug', async () => {
    const cat = await categoryService.createCategory({ name: 'Old Name' });
    const updated = await categoryService.updateCategory(String(cat._id), { name: 'New Name' });
    expect(updated.name).toBe('New Name');
    expect(updated.slug).toBe('new-name');
  });

  it('throws 404 for unknown id', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    await expect(
      categoryService.updateCategory(fakeId, { name: 'X' }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('throws 400 on duplicate name during update', async () => {
    await categoryService.createCategory({ name: 'Alpha' });
    const beta = await categoryService.createCategory({ name: 'Beta' });
    await expect(
      categoryService.updateCategory(String(beta._id), { name: 'Alpha' }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('categoryService.deleteCategory', () => {
  it('deletes a category with no posts', async () => {
    const cat = await categoryService.createCategory({ name: 'Empty' });
    await categoryService.deleteCategory(String(cat._id));
    const found = await Category.findById(cat._id);
    expect(found).toBeNull();
  });

  it('throws 400 when category has posts', async () => {
    const cat = await categoryService.createCategory({ name: 'HasPosts' });
    await Post.create({
      title: 'A Post',
      excerpt: 'x',
      content: 'x',
      readTimeMinutes: 1,
      category: cat._id,
    });
    await expect(
      categoryService.deleteCategory(String(cat._id)),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('throws 404 for unknown id', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    await expect(
      categoryService.deleteCategory(fakeId),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest tests/category.service.test.ts --no-coverage
```
Expected: FAIL — `Cannot find module '../src/services/category.service'`

- [ ] **Step 3: Create `src/services/category.service.ts`**

```ts
import { Category, ICategory } from '../models/category.model';
import { Post } from '../models/post.model';
import { AppError } from '../utils/AppError';
import { CreateCategoryInput, UpdateCategoryInput } from '../types';

export const categoryService = {
  async listCategories(): Promise<ICategory[]> {
    return Category.find().sort({ name: 1 });
  },

  async createCategory(data: CreateCategoryInput): Promise<ICategory> {
    try {
      return await Category.create(data);
    } catch (err: any) {
      if (err.code === 11000) throw new AppError('Slug already exists', 400);
      throw err;
    }
  },

  async updateCategory(id: string, data: UpdateCategoryInput): Promise<ICategory> {
    const category = await Category.findById(id);
    if (!category) throw new AppError('Category not found', 404);
    Object.assign(category, data);
    try {
      return await category.save();
    } catch (err: any) {
      if (err.code === 11000) throw new AppError('Slug already exists', 400);
      throw err;
    }
  },

  async deleteCategory(id: string): Promise<void> {
    const category = await Category.findById(id);
    if (!category) throw new AppError('Category not found', 404);
    const postCount = await Post.countDocuments({ category: id });
    if (postCount > 0) throw new AppError('Cannot delete category with existing posts', 400);
    await category.deleteOne();
  },
};
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest tests/category.service.test.ts --no-coverage
```
Expected: PASS (8 tests)

- [ ] **Step 5: Commit**

```bash
git add src/services/category.service.ts tests/category.service.test.ts
git commit -m "feat: add category service with delete-guard and duplicate-slug handling"
```

---

## Task 5: Post Service

**Files:**
- Create: `src/services/post.service.ts`
- Create: `tests/post.service.test.ts`

- [ ] **Step 1: Write failing service tests**

Create `tests/post.service.test.ts`:

```ts
import mongoose from 'mongoose';
import { connectTestDB, disconnectTestDB, clearTestDB } from './helpers/db';
import { Category } from '../src/models/category.model';
import { Post } from '../src/models/post.model';
import { postService } from '../src/services/post.service';

beforeAll(connectTestDB);
afterAll(disconnectTestDB);
afterEach(clearTestDB);

const createCategory = async (name = 'Test Category') =>
  Category.create({ name, slug: name.toLowerCase().replace(/\s+/g, '-') });

const basePost = (categoryId: mongoose.Types.ObjectId) => ({
  title: 'Test Post',
  excerpt: 'Short description',
  content: '# Markdown content',
  readTimeMinutes: 5,
  category: String(categoryId),
  tags: [],
  images: [],
  status: 'draft' as const,
});

describe('postService.createPost', () => {
  it('creates a draft post with correct defaults', async () => {
    const cat = await createCategory();
    const post = await postService.createPost(basePost(cat._id as mongoose.Types.ObjectId));
    expect(post.status).toBe('draft');
    expect(post.publishedAt).toBeNull();
    expect(post.featuredAt).toBeNull();
    expect(post.slug).toBe('test-post');
  });

  it('auto-sets publishedAt when status is published', async () => {
    const cat = await createCategory();
    const post = await postService.createPost({
      ...basePost(cat._id as mongoose.Types.ObjectId),
      status: 'published',
    });
    expect(post.status).toBe('published');
    expect(post.publishedAt).not.toBeNull();
  });

  it('throws 400 for invalid category ObjectId', async () => {
    await expect(
      postService.createPost({ ...basePost(new mongoose.Types.ObjectId()), category: 'not-an-id' }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('throws 404 when category does not exist', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    await expect(
      postService.createPost({ ...basePost(new mongoose.Types.ObjectId()), category: fakeId }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('throws 400 on duplicate title (slug conflict)', async () => {
    const cat = await createCategory();
    await postService.createPost(basePost(cat._id as mongoose.Types.ObjectId));
    await expect(
      postService.createPost(basePost(cat._id as mongoose.Types.ObjectId)),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('stores featuredAt when provided', async () => {
    const cat = await createCategory();
    const featuredAt = new Date().toISOString();
    const post = await postService.createPost({
      ...basePost(cat._id as mongoose.Types.ObjectId),
      featuredAt,
    });
    expect(post.featuredAt).not.toBeNull();
  });
});

describe('postService.updatePost', () => {
  it('auto-sets publishedAt when transitioning to published', async () => {
    const cat = await createCategory();
    const post = await postService.createPost(basePost(cat._id as mongoose.Types.ObjectId));
    expect(post.publishedAt).toBeNull();
    const updated = await postService.updatePost(String(post._id), { status: 'published' });
    expect(updated.status).toBe('published');
    expect(updated.publishedAt).not.toBeNull();
  });

  it('does not overwrite publishedAt if already set', async () => {
    const cat = await createCategory();
    const post = await postService.createPost({
      ...basePost(cat._id as mongoose.Types.ObjectId),
      status: 'published',
    });
    const originalPublishedAt = post.publishedAt;
    const updated = await postService.updatePost(String(post._id), { title: 'Updated Title' });
    expect(updated.publishedAt!.getTime()).toBe(originalPublishedAt!.getTime());
  });

  it('clears featuredAt when null is passed', async () => {
    const cat = await createCategory();
    const post = await postService.createPost({
      ...basePost(cat._id as mongoose.Types.ObjectId),
      featuredAt: new Date().toISOString(),
    });
    const updated = await postService.updatePost(String(post._id), { featuredAt: null });
    expect(updated.featuredAt).toBeNull();
  });

  it('throws 404 for unknown id', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    await expect(
      postService.updatePost(fakeId, { title: 'X' }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('throws 400 for invalid post id format', async () => {
    await expect(
      postService.updatePost('not-an-id', { title: 'X' }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('postService.getPost', () => {
  it('returns post with category populated', async () => {
    const cat = await createCategory('Sleep Science');
    const post = await postService.createPost(basePost(cat._id as mongoose.Types.ObjectId));
    const found = await postService.getPost(String(post._id));
    expect((found.category as any).name).toBe('Sleep Science');
  });

  it('throws 404 for unknown id', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    await expect(postService.getPost(fakeId)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('throws 400 for invalid id format', async () => {
    await expect(postService.getPost('bad-id')).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('postService.deletePost', () => {
  it('deletes a post', async () => {
    const cat = await createCategory();
    const post = await postService.createPost(basePost(cat._id as mongoose.Types.ObjectId));
    await postService.deletePost(String(post._id));
    const found = await Post.findById(post._id);
    expect(found).toBeNull();
  });

  it('throws 404 for unknown id', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    await expect(postService.deletePost(fakeId)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('postService.listPosts', () => {
  it('returns all posts when no filters given', async () => {
    const cat = await createCategory();
    await postService.createPost(basePost(cat._id as mongoose.Types.ObjectId));
    await postService.createPost({
      ...basePost(cat._id as mongoose.Types.ObjectId),
      title: 'Second Post',
    });
    const posts = await postService.listPosts({});
    expect(posts).toHaveLength(2);
  });

  it('filters by status', async () => {
    const cat = await createCategory();
    await postService.createPost(basePost(cat._id as mongoose.Types.ObjectId));
    await postService.createPost({
      ...basePost(cat._id as mongoose.Types.ObjectId),
      title: 'Published Post',
      status: 'published',
    });
    const drafts = await postService.listPosts({ status: 'draft' });
    expect(drafts).toHaveLength(1);
    expect(drafts[0].status).toBe('draft');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest tests/post.service.test.ts --no-coverage
```
Expected: FAIL — `Cannot find module '../src/services/post.service'`

- [ ] **Step 3: Create `src/services/post.service.ts`**

```ts
import mongoose from 'mongoose';
import { Post, IPost } from '../models/post.model';
import { Category } from '../models/category.model';
import { AppError } from '../utils/AppError';
import { CreatePostInput, UpdatePostInput } from '../types';

export const postService = {
  async listPosts(filters: { status?: string; category?: string; tags?: string }): Promise<IPost[]> {
    const query: Record<string, any> = {};
    if (filters.status) query.status = filters.status;
    if (filters.category) query.category = filters.category;
    if (filters.tags) query.tags = { $in: filters.tags.split(',') };
    return Post.find(query).populate('category', 'name slug').sort({ createdAt: -1 });
  },

  async getPost(id: string): Promise<IPost> {
    if (!mongoose.isValidObjectId(id)) throw new AppError('Invalid post ID', 400);
    const post = await Post.findById(id).populate('category', 'name slug');
    if (!post) throw new AppError('Post not found', 404);
    return post;
  },

  async createPost(data: CreatePostInput): Promise<IPost> {
    if (!mongoose.isValidObjectId(data.category)) throw new AppError('Invalid category ID', 400);
    const categoryExists = await Category.exists({ _id: data.category });
    if (!categoryExists) throw new AppError('Category not found', 404);

    const { featuredAt, ...rest } = data;
    const postData: Record<string, any> = { ...rest };

    if (data.status === 'published') {
      postData.publishedAt = new Date();
    }
    if (featuredAt) {
      postData.featuredAt = new Date(featuredAt);
    }

    try {
      return await Post.create(postData);
    } catch (err: any) {
      if (err.code === 11000) throw new AppError('Slug already exists', 400);
      throw err;
    }
  },

  async updatePost(id: string, data: UpdatePostInput): Promise<IPost> {
    if (!mongoose.isValidObjectId(id)) throw new AppError('Invalid post ID', 400);
    const post = await Post.findById(id);
    if (!post) throw new AppError('Post not found', 404);

    if (data.category !== undefined) {
      if (!mongoose.isValidObjectId(data.category)) throw new AppError('Invalid category ID', 400);
      const categoryExists = await Category.exists({ _id: data.category });
      if (!categoryExists) throw new AppError('Category not found', 404);
    }

    const { featuredAt, ...rest } = data;
    Object.assign(post, rest);

    if (post.status === 'published' && !post.publishedAt) {
      post.publishedAt = new Date();
    }

    if (featuredAt !== undefined) {
      post.featuredAt = featuredAt ? new Date(featuredAt) : null;
    }

    try {
      return await post.save();
    } catch (err: any) {
      if (err.code === 11000) throw new AppError('Slug already exists', 400);
      throw err;
    }
  },

  async deletePost(id: string): Promise<void> {
    if (!mongoose.isValidObjectId(id)) throw new AppError('Invalid post ID', 400);
    const post = await Post.findById(id);
    if (!post) throw new AppError('Post not found', 404);
    await post.deleteOne();
  },
};
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest tests/post.service.test.ts --no-coverage
```
Expected: PASS (14 tests)

- [ ] **Step 5: Commit**

```bash
git add src/services/post.service.ts tests/post.service.test.ts
git commit -m "feat: add post service with publishedAt/featuredAt auto-logic"
```

---

## Task 6: Category Controller & Routes

**Files:**
- Create: `src/controllers/category.controller.ts`
- Create: `src/routes/category.routes.ts`
- Modify: `src/app.ts`

- [ ] **Step 1: Create `src/controllers/category.controller.ts`**

```ts
import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import { categoryService } from '../services/category.service';

export const listCategories = async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await categoryService.listCategories();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const createCategory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await categoryService.createCategory(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const updateCategory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await categoryService.updateCategory(req.params.id, req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const deleteCategory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await categoryService.deleteCategory(req.params.id);
    res.json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
};
```

- [ ] **Step 2: Create `src/routes/category.routes.ts`**

```ts
import { Router } from 'express';
import { listCategories, createCategory, updateCategory, deleteCategory } from '../controllers/category.controller';
import { protect } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { createCategorySchema, updateCategorySchema } from '../types';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Categories
 *   description: Blog post categories
 */

/**
 * @swagger
 * /categories:
 *   get:
 *     summary: List all categories
 *     tags: [Categories]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Array of categories
 *       401:
 *         description: Unauthorized
 */
router.get('/', protect, listCategories);

/**
 * @swagger
 * /categories:
 *   post:
 *     summary: Create a new category
 *     tags: [Categories]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Category created
 *       400:
 *         description: Validation error or duplicate slug
 *       401:
 *         description: Unauthorized
 */
router.post('/', protect, validate(createCategorySchema), createCategory);

/**
 * @swagger
 * /categories/{id}:
 *   patch:
 *     summary: Update a category
 *     tags: [Categories]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Category updated
 *       400:
 *         description: Validation error or duplicate slug
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Category not found
 */
router.patch('/:id', protect, validate(updateCategorySchema), updateCategory);

/**
 * @swagger
 * /categories/{id}:
 *   delete:
 *     summary: Delete a category (fails if posts exist)
 *     tags: [Categories]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Category deleted
 *       400:
 *         description: Category has existing posts
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Category not found
 */
router.delete('/:id', protect, deleteCategory);

export default router;
```

- [ ] **Step 3: Register category routes in `src/app.ts`**

Add the import and `app.use` line. The file should become:

```ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';
import authRoutes from './routes/auth.routes';
import categoryRoutes from './routes/category.routes';
import { errorMiddleware } from './middleware/error.middleware';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);

app.use(errorMiddleware);

export default app;
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/controllers/category.controller.ts src/routes/category.routes.ts src/app.ts
git commit -m "feat: add category controller, routes, and register in app"
```

---

## Task 7: Post Controller & Routes

**Files:**
- Create: `src/controllers/post.controller.ts`
- Create: `src/routes/post.routes.ts`
- Modify: `src/app.ts`

- [ ] **Step 1: Create `src/controllers/post.controller.ts`**

```ts
import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import { postService } from '../services/post.service';

export const listPosts = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { status, category, tags } = req.query as Record<string, string>;
    const data = await postService.listPosts({ status, category, tags });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const getPost = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await postService.getPost(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const createPost = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await postService.createPost(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const updatePost = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await postService.updatePost(req.params.id, req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const deletePost = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await postService.deletePost(req.params.id);
    res.json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
};
```

- [ ] **Step 2: Create `src/routes/post.routes.ts`**

```ts
import { Router } from 'express';
import { listPosts, getPost, createPost, updatePost, deletePost } from '../controllers/post.controller';
import { protect } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { createPostSchema, updatePostSchema } from '../types';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Posts
 *   description: Blog/educational articles
 */

/**
 * @swagger
 * /posts:
 *   get:
 *     summary: List posts with optional filters
 *     tags: [Posts]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [draft, published]
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *       - in: query
 *         name: tags
 *         schema:
 *           type: string
 *         description: Comma-separated tag values
 *     responses:
 *       200:
 *         description: Array of posts
 *       401:
 *         description: Unauthorized
 */
router.get('/', protect, listPosts);

/**
 * @swagger
 * /posts/{id}:
 *   get:
 *     summary: Get a single post with category populated
 *     tags: [Posts]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Post document
 *       400:
 *         description: Invalid ID format
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Post not found
 */
router.get('/:id', protect, getPost);

/**
 * @swagger
 * /posts:
 *   post:
 *     summary: Create a new post
 *     tags: [Posts]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, excerpt, content, readTimeMinutes, category]
 *             properties:
 *               title:
 *                 type: string
 *               excerpt:
 *                 type: string
 *               content:
 *                 type: string
 *               readTimeMinutes:
 *                 type: integer
 *                 minimum: 1
 *               category:
 *                 type: string
 *               coverImage:
 *                 type: object
 *                 properties:
 *                   url:
 *                     type: string
 *                   alt:
 *                     type: string
 *                   caption:
 *                     type: string
 *               images:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     url:
 *                       type: string
 *                     alt:
 *                       type: string
 *                     caption:
 *                       type: string
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *               status:
 *                 type: string
 *                 enum: [draft, published]
 *               featuredAt:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Post created
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Category not found
 */
router.post('/', protect, validate(createPostSchema), createPost);

/**
 * @swagger
 * /posts/{id}:
 *   patch:
 *     summary: Update a post
 *     tags: [Posts]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Post updated
 *       400:
 *         description: Validation error or invalid ID
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Post not found
 */
router.patch('/:id', protect, validate(updatePostSchema), updatePost);

/**
 * @swagger
 * /posts/{id}:
 *   delete:
 *     summary: Delete a post
 *     tags: [Posts]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Post deleted
 *       400:
 *         description: Invalid ID format
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Post not found
 */
router.delete('/:id', protect, deletePost);

export default router;
```

- [ ] **Step 3: Register post routes in `src/app.ts`**

Add import and route registration. The file should become:

```ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';
import authRoutes from './routes/auth.routes';
import categoryRoutes from './routes/category.routes';
import postRoutes from './routes/post.routes';
import { errorMiddleware } from './middleware/error.middleware';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/posts', postRoutes);

app.use(errorMiddleware);

export default app;
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/controllers/post.controller.ts src/routes/post.routes.ts src/app.ts
git commit -m "feat: add post controller, routes, and register in app"
```

---

## Task 8: Route Integration Tests

**Files:**
- Create: `tests/post.routes.test.ts`

- [ ] **Step 1: Write route integration tests**

Create `tests/post.routes.test.ts`:

```ts
import './helpers/env';
import { connectTestDB, disconnectTestDB, clearTestDB } from './helpers/db';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app';
import { Admin } from '../src/models/admin.model';
import { Category } from '../src/models/category.model';

beforeAll(connectTestDB);
afterAll(disconnectTestDB);
afterEach(clearTestDB);

const createAdmin = async () => {
  const passwordHash = await bcrypt.hash('password123', 10);
  return Admin.create({ email: 'admin@test.com', passwordHash });
};

const getToken = async (): Promise<string> => {
  await createAdmin();
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@test.com', password: 'password123' });
  return res.body.data.accessToken;
};

const createCategory = async (token: string, name = 'Test Category') => {
  const res = await request(app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${token}`)
    .send({ name });
  return res.body.data;
};

const basePostBody = (categoryId: string) => ({
  title: 'How Sleep Works',
  excerpt: 'A short description',
  content: '# Markdown here',
  readTimeMinutes: 5,
  category: categoryId,
});

// ─── Category Routes ─────────────────────────────────────────────────────────

describe('GET /api/categories', () => {
  it('returns 200 with empty array when no categories', async () => {
    const token = await getToken();
    const res = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/categories', () => {
  it('creates a category and returns 201', async () => {
    const token = await getToken();
    const res = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Sleep Science' });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Sleep Science');
    expect(res.body.data.slug).toBe('sleep-science');
  });

  it('returns 400 when name is missing', async () => {
    const token = await getToken();
    const res = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).post('/api/categories').send({ name: 'X' });
    expect(res.status).toBe(401);
  });
});

describe('PATCH /api/categories/:id', () => {
  it('updates a category and returns 200', async () => {
    const token = await getToken();
    const cat = await createCategory(token);
    const res = await request(app)
      .patch(`/api/categories/${cat._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Name' });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Updated Name');
  });

  it('returns 404 for unknown category id', async () => {
    const token = await getToken();
    const { Types } = await import('mongoose');
    const fakeId = new Types.ObjectId().toString();
    const res = await request(app)
      .patch(`/api/categories/${fakeId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'X' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/categories/:id', () => {
  it('deletes a category with no posts and returns 200', async () => {
    const token = await getToken();
    const cat = await createCategory(token);
    const res = await request(app)
      .delete(`/api/categories/${cat._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const found = await Category.findById(cat._id);
    expect(found).toBeNull();
  });
});

// ─── Post Routes ──────────────────────────────────────────────────────────────

describe('GET /api/posts', () => {
  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/posts');
    expect(res.status).toBe(401);
  });

  it('returns 200 with empty array when no posts', async () => {
    const token = await getToken();
    const res = await request(app)
      .get('/api/posts')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});

describe('POST /api/posts', () => {
  it('creates a draft post and returns 201', async () => {
    const token = await getToken();
    const cat = await createCategory(token);
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${token}`)
      .send(basePostBody(cat._id));
    expect(res.status).toBe(201);
    expect(res.body.data.slug).toBe('how-sleep-works');
    expect(res.body.data.status).toBe('draft');
  });

  it('returns 400 when required fields are missing', async () => {
    const token = await getToken();
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Only title' });
    expect(res.status).toBe(400);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).post('/api/posts').send({});
    expect(res.status).toBe(401);
  });

  it('creates a post with coverImage and images', async () => {
    const token = await getToken();
    const cat = await createCategory(token);
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...basePostBody(cat._id),
        coverImage: { url: 'https://example.com/cover.jpg', alt: 'Cover', caption: 'The cover' },
        images: [
          { url: 'https://example.com/img1.jpg', alt: 'Image 1' },
          { url: 'https://example.com/img2.jpg' },
        ],
      });
    expect(res.status).toBe(201);
    expect(res.body.data.coverImage.alt).toBe('Cover');
    expect(res.body.data.images).toHaveLength(2);
  });
});

describe('GET /api/posts/:id', () => {
  it('returns a post with populated category', async () => {
    const token = await getToken();
    const cat = await createCategory(token, 'Sleep Science');
    const createRes = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${token}`)
      .send(basePostBody(cat._id));
    const postId = createRes.body.data._id;
    const res = await request(app)
      .get(`/api/posts/${postId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.category.name).toBe('Sleep Science');
  });

  it('returns 404 for unknown post', async () => {
    const token = await getToken();
    const { Types } = await import('mongoose');
    const fakeId = new Types.ObjectId().toString();
    const res = await request(app)
      .get(`/api/posts/${fakeId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/posts/:id', () => {
  it('publishes a draft post and sets publishedAt', async () => {
    const token = await getToken();
    const cat = await createCategory(token);
    const createRes = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${token}`)
      .send(basePostBody(cat._id));
    const postId = createRes.body.data._id;
    const res = await request(app)
      .patch(`/api/posts/${postId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'published' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('published');
    expect(res.body.data.publishedAt).not.toBeNull();
  });
});

describe('DELETE /api/posts/:id', () => {
  it('deletes a post and returns 200', async () => {
    const token = await getToken();
    const cat = await createCategory(token);
    const createRes = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${token}`)
      .send(basePostBody(cat._id));
    const postId = createRes.body.data._id;
    const res = await request(app)
      .delete(`/api/posts/${postId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('returns 401 without token', async () => {
    const { Types } = await import('mongoose');
    const fakeId = new Types.ObjectId().toString();
    const res = await request(app).delete(`/api/posts/${fakeId}`);
    expect(res.status).toBe(401);
  });
});
```

- [ ] **Step 2: Run all tests**

```bash
npx jest --no-coverage
```
Expected: all test suites PASS

- [ ] **Step 3: Commit**

```bash
git add tests/post.routes.test.ts
git commit -m "test: add post and category route integration tests"
```
