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
