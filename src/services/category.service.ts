import { Category, ICategory } from '../models/category.model';
import { Post } from '../models/post.model';
import { AppError } from '../utils/AppError';
import { CreateCategoryInput, UpdateCategoryInput } from '../types';

export const categoryService = {
  async listCategories(): Promise<ICategory[]> {
    return Category.find().sort({ name: 1 });
  },

  async createCategory(data: CreateCategoryInput): Promise<ICategory> {
    try {
      return await Category.create(data);
    } catch (err: any) {
      if (err.code === 11000) throw new AppError('Slug already exists', 400);
      throw err;
    }
  },

  async updateCategory(id: string, data: UpdateCategoryInput): Promise<ICategory> {
    const category = await Category.findById(id);
    if (!category) throw new AppError('Category not found', 404);
    Object.assign(category, data);
    try {
      return await category.save();
    } catch (err: any) {
      if (err.code === 11000) throw new AppError('Slug already exists', 400);
      throw err;
    }
  },

  async deleteCategory(id: string): Promise<void> {
    const category = await Category.findById(id);
    if (!category) throw new AppError('Category not found', 404);
    const postCount = await Post.countDocuments({ category: id });
    if (postCount > 0) throw new AppError('Cannot delete category with existing posts', 400);
    await category.deleteOne();
  },
};
