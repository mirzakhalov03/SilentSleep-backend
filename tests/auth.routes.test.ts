import './helpers/env';
import { connectTestDB, disconnectTestDB, clearTestDB } from './helpers/db';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app';
import { Admin } from '../src/models/admin.model';

beforeAll(connectTestDB);
afterAll(disconnectTestDB);
afterEach(clearTestDB);

const createAdmin = async (email = 'admin@test.com', password = 'password123') => {
  const passwordHash = await bcrypt.hash(password, 10);
  return Admin.create({ email, passwordHash });
};

describe('POST /api/auth/login', () => {
  it('returns 200 with accessToken and sets httpOnly refreshToken cookie', async () => {
    await createAdmin();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    const cookie: string = res.headers['set-cookie'][0];
    expect(cookie).toContain('refreshToken');
    expect(cookie).toContain('HttpOnly');
  });

  it('returns 401 on wrong password', async () => {
    await createAdmin();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 when password field is missing', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when email is not a valid email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: 'password123' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/refresh', () => {
  it('returns 200 with new accessToken when refreshToken cookie is present', async () => {
    await createAdmin();
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'password123' });
    const cookie: string = loginRes.headers['set-cookie'][0];
    const res = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeDefined();
  });

  it('returns 401 when no refreshToken cookie', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('returns 200 and clears refreshToken from DB when authenticated', async () => {
    await createAdmin();
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'password123' });
    const accessToken: string = loginRes.body.data.accessToken;
    const res = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    const admin = await Admin.findOne({ email: 'admin@test.com' });
    expect(admin!.refreshToken).toBeNull();
  });

  it('returns 401 without Authorization header', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  it('returns 200 with admin email when authenticated', async () => {
    await createAdmin();
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'password123' });
    const accessToken: string = loginRes.body.data.accessToken;
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('admin@test.com');
  });

  it('returns 401 without Authorization header', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
