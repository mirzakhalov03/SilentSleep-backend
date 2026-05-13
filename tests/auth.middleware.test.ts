import './helpers/env';
import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { protect } from '../src/middleware/auth.middleware';

const mockRes = () => ({} as Response);

describe('protect middleware', () => {
  it('calls next(AppError 401) when Authorization header is missing', () => {
    const req = { headers: {} } as Request;
    const next = jest.fn();
    protect(req as any, mockRes(), next as any);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it('calls next(AppError 401) when header does not start with "Bearer "', () => {
    const req = { headers: { authorization: 'Token abc123' } } as Request;
    const next = jest.fn();
    protect(req as any, mockRes(), next as any);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it('attaches admin to req and calls next() with no argument on a valid token', () => {
    const payload = { adminId: '507f1f77bcf86cd799439011', email: 'admin@test.com' };
    const token = jwt.sign(payload, process.env.JWT_ACCESS_SECRET!, { expiresIn: '15m' as any });
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = jest.fn();
    protect(req as any, mockRes(), next as any);
    expect((req as any).admin).toMatchObject(payload);
    expect(next).toHaveBeenCalledWith();
  });

  it('calls next(AppError 401) for an expired token', async () => {
    const payload = { adminId: '507f1f77bcf86cd799439011', email: 'admin@test.com' };
    const token = jwt.sign(payload, process.env.JWT_ACCESS_SECRET!, { expiresIn: '0s' as any });
    await new Promise((r) => setTimeout(r, 10));
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = jest.fn();
    protect(req as any, mockRes(), next as any);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it('calls next(AppError 403) for a token with an invalid signature', () => {
    const payload = { adminId: '507f1f77bcf86cd799439011', email: 'admin@test.com' };
    const token = jwt.sign(payload, 'wrong-secret', { expiresIn: '15m' as any });
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = jest.fn();
    protect(req as any, mockRes(), next as any);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });
});
