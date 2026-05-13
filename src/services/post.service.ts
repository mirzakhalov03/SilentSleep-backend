import mongoose from 'mongoose';
import { Post, IPost } from '../models/post.model';
import { Category } from '../models/category.model';
import { AppError } from '../utils/AppError';
import { CreatePostInput, UpdatePostInput } from '../types';

export const postService = {
  async listPosts(filters: { status?: string; category?: string; tags?: string }): Promise<IPost[]> {
    const query: Record<string, any> = {};
    if (filters.status) query.status = filters.status;
    if (filters.category) query.category = filters.category;
    if (filters.tags) query.tags = { $in: filters.tags.split(',') };
    return Post.find(query).populate('category', 'name slug').sort({ createdAt: -1 });
  },

  async getPost(id: string): Promise<IPost> {
    if (!mongoose.isValidObjectId(id)) throw new AppError('Invalid post ID', 400);
    const post = await Post.findById(id).populate('category', 'name slug');
    if (!post) throw new AppError('Post not found', 404);
    return post;
  },

  async createPost(data: CreatePostInput): Promise<IPost> {
    if (!mongoose.isValidObjectId(data.category)) throw new AppError('Invalid category ID', 400);
    const categoryExists = await Category.exists({ _id: data.category });
    if (!categoryExists) throw new AppError('Category not found', 404);

    const { featuredAt, ...rest } = data;
    const postData: Record<string, any> = { ...rest };

    if (data.status === 'published') {
      postData.publishedAt = new Date();
    }
    if (featuredAt) {
      postData.featuredAt = new Date(featuredAt);
    }

    try {
      return await Post.create(postData);
    } catch (err: any) {
      if (err.code === 11000) throw new AppError('Slug already exists', 400);
      throw err;
    }
  },

  async updatePost(id: string, data: UpdatePostInput): Promise<IPost> {
    if (!mongoose.isValidObjectId(id)) throw new AppError('Invalid post ID', 400);
    const post = await Post.findById(id);
    if (!post) throw new AppError('Post not found', 404);

    if (data.category !== undefined) {
      if (!mongoose.isValidObjectId(data.category)) throw new AppError('Invalid category ID', 400);
      const categoryExists = await Category.exists({ _id: data.category });
      if (!categoryExists) throw new AppError('Category not found', 404);
    }

    const { featuredAt, ...rest } = data;
    Object.assign(post, rest);

    if (post.status === 'published' && !post.publishedAt) {
      post.publishedAt = new Date();
    }

    if (featuredAt !== undefined) {
      post.featuredAt = featuredAt ? new Date(featuredAt) : null;
    }

    try {
      return await post.save();
    } catch (err: any) {
      if (err.code === 11000) throw new AppError('Slug already exists', 400);
      throw err;
    }
  },

  async deletePost(id: string): Promise<void> {
    if (!mongoose.isValidObjectId(id)) throw new AppError('Invalid post ID', 400);
    const post = await Post.findById(id);
    if (!post) throw new AppError('Post not found', 404);
    await post.deleteOne();
  },
};
