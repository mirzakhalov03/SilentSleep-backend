import './helpers/env';
import { connectTestDB, disconnectTestDB, clearTestDB } from './helpers/db';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Admin } from '../src/models/admin.model';
import { authService } from '../src/services/auth.service';

beforeAll(connectTestDB);
afterAll(disconnectTestDB);
afterEach(clearTestDB);

const createAdmin = async (email = 'admin@test.com', password = 'password123') => {
  const passwordHash = await bcrypt.hash(password, 10);
  return Admin.create({ email, passwordHash });
};

describe('authService.login', () => {
  it('returns accessToken and refreshToken on valid credentials', async () => {
    await createAdmin();
    const result = await authService.login('admin@test.com', 'password123');
    expect(result.accessToken).toBeDefined();
    expect(result.refreshToken).toBeDefined();
    const payload = jwt.verify(result.accessToken, process.env.JWT_ACCESS_SECRET!) as any;
    expect(payload.email).toBe('admin@test.com');
  });

  it('saves refreshToken to admin document in DB', async () => {
    await createAdmin();
    const { refreshToken } = await authService.login('admin@test.com', 'password123');
    const admin = await Admin.findOne({ email: 'admin@test.com' });
    expect(admin!.refreshToken).toBe(refreshToken);
  });

  it('throws 401 on unknown email', async () => {
    await expect(
      authService.login('unknown@test.com', 'password123'),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it('throws 401 on wrong password', async () => {
    await createAdmin();
    await expect(
      authService.login('admin@test.com', 'wrongpassword'),
    ).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('authService.refresh', () => {
  it('returns a new accessToken for a valid refresh token', async () => {
    await createAdmin();
    const { refreshToken } = await authService.login('admin@test.com', 'password123');
    const result = await authService.refresh(refreshToken);
    expect(result.accessToken).toBeDefined();
  });

  it('throws 401 if refresh token is not stored in DB', async () => {
    await createAdmin();
    const { refreshToken } = await authService.login('admin@test.com', 'password123');
    await Admin.updateOne({ email: 'admin@test.com' }, { refreshToken: null });
    await expect(authService.refresh(refreshToken)).rejects.toMatchObject({ statusCode: 401 });
  });

  it('throws 401 for an invalid token string', async () => {
    await expect(authService.refresh('not-a-valid-token')).rejects.toMatchObject({
      statusCode: 401,
    });
  });
});

describe('authService.logout', () => {
  it('sets refreshToken to null in DB', async () => {
    const admin = await createAdmin();
    admin.refreshToken = 'sometoken';
    await admin.save();
    await authService.logout(String(admin._id));
    const updated = await Admin.findById(admin._id);
    expect(updated!.refreshToken).toBeNull();
  });
});

describe('authService.getMe', () => {
  it('returns email for a valid admin id', async () => {
    const admin = await createAdmin();
    const result = await authService.getMe(String(admin._id));
    expect(result.email).toBe('admin@test.com');
  });

  it('throws 404 for an unknown id', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    await expect(authService.getMe(fakeId)).rejects.toMatchObject({ statusCode: 404 });
  });
});
