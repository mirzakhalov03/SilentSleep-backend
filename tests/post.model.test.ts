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
