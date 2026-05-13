import { connectTestDB, disconnectTestDB, clearTestDB } from './helpers/db';
import { Admin } from '../src/models/admin.model';

beforeAll(connectTestDB);
afterAll(disconnectTestDB);
afterEach(clearTestDB);

describe('Admin model', () => {
  it('creates and retrieves an admin document', async () => {
    await Admin.create({ email: 'admin@test.com', passwordHash: 'hashed' });
    const admin = await Admin.findOne({ email: 'admin@test.com' });
    expect(admin).not.toBeNull();
    expect(admin!.email).toBe('admin@test.com');
    expect(admin!.refreshToken).toBeNull();
  });

  it('enforces unique email', async () => {
    await Admin.create({ email: 'admin@test.com', passwordHash: 'hashed' });
    await expect(
      Admin.create({ email: 'admin@test.com', passwordHash: 'other' }),
    ).rejects.toThrow();
  });

  it('lowercases email on save', async () => {
    await Admin.create({ email: 'ADMIN@TEST.COM', passwordHash: 'hashed' });
    const admin = await Admin.findOne({ email: 'admin@test.com' });
    expect(admin).not.toBeNull();
  });
});
