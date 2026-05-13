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
