import { z } from 'zod';
import { Request, Response } from 'express';
import { validate } from '../src/middleware/validate.middleware';

const schema = z.object({ name: z.string().min(1) });

describe('validate middleware', () => {
  it('calls next() with no argument when body is valid', () => {
    const req = { body: { name: 'Alice' } } as Request;
    const next = jest.fn();
    validate(schema)(req, {} as Response, next as any);
    expect(next).toHaveBeenCalledWith();
  });

  it('calls next(AppError 400) when body is invalid', () => {
    const req = { body: {} } as Request;
    const next = jest.fn();
    validate(schema)(req, {} as Response, next as any);
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 400 }),
    );
  });

  it('replaces req.body with Zod-parsed data (strips extra keys)', () => {
    const req = { body: { name: 'Alice', extra: 'stripped' } } as Request;
    const next = jest.fn();
    validate(schema)(req, {} as Response, next as any);
    expect(req.body).toEqual({ name: 'Alice' });
  });
});
