import { AppError } from '../src/utils/AppError';

describe('AppError', () => {
  it('sets message and statusCode', () => {
    const err = new AppError('Not found', 404);
    expect(err.message).toBe('Not found');
    expect(err.statusCode).toBe(404);
  });

  it('is an instance of Error', () => {
    const err = new AppError('Bad request', 400);
    expect(err instanceof Error).toBe(true);
  });

  it('instanceof check works correctly (prototype fix)', () => {
    const err = new AppError('Unauthorized', 401);
    expect(err instanceof AppError).toBe(true);
  });
});
