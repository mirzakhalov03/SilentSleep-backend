import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import { categoryService } from '../services/category.service';

export const listCategories = async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await categoryService.listCategories();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const createCategory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await categoryService.createCategory(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const updateCategory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await categoryService.updateCategory(String(req.params.id), req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const deleteCategory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await categoryService.deleteCategory(String(req.params.id));
    res.json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
};
