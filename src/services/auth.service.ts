import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Admin } from '../models/admin.model';
import { AppError } from '../utils/AppError';
import { JwtPayload } from '../types';

export const authService = {
  async login(email: string, password: string) {
    const admin = await Admin.findOne({ email: email.toLowerCase() });
    if (!admin) throw new AppError('Invalid credentials', 401);

    const isMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!isMatch) throw new AppError('Invalid credentials', 401);

    const payload: JwtPayload = { adminId: String(admin._id), email: admin.email };

    const accessToken = jwt.sign(payload, process.env.JWT_ACCESS_SECRET!, {
      expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '15m') as any,
    });

    const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET!, {
      expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any,
    });

    admin.refreshToken = refreshToken;
    await admin.save();

    return { accessToken, refreshToken };
  },

  async refresh(token: string) {
    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as JwtPayload;
    } catch {
      throw new AppError('Invalid or expired refresh token', 401);
    }

    const admin = await Admin.findById(payload.adminId);
    if (!admin || admin.refreshToken !== token) {
      throw new AppError('Invalid or expired refresh token', 401);
    }

    const newPayload: JwtPayload = { adminId: String(admin._id), email: admin.email };
    const accessToken = jwt.sign(newPayload, process.env.JWT_ACCESS_SECRET!, {
      expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '15m') as any,
    });

    return { accessToken };
  },

  async logout(adminId: string) {
    await Admin.findByIdAndUpdate(adminId, { refreshToken: null });
  },

  async getMe(adminId: string) {
    const admin = await Admin.findById(adminId).select('email');
    if (!admin) throw new AppError('Admin not found', 404);
    return { email: admin.email };
  },
};
