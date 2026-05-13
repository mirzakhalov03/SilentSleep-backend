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
