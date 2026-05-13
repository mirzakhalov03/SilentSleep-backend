import { Request, Response } from 'express';
import { AppError } from '../src/utils/AppError';
import { errorMiddleware } from '../src/middleware/error.middleware';

const mockRes = () =>
  ({ status: jest.fn().mockReturnThis(), json: jest.fn() } as unknown as Response);

describe('errorMiddleware', () => {
  const req = {} as Request;
  const next = jest.fn();

  it('returns statusCode and message for AppError', () => {
    const res = mockRes();
    errorMiddleware(new AppError('Not found', 404), req, res, next as any);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Not found' });
  });

  it('returns 500 for generic errors', () => {
    const res = mockRes();
    errorMiddleware(new Error('unexpected'), req, res, next as any);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Internal server error' });
  });
});
