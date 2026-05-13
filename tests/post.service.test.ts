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
