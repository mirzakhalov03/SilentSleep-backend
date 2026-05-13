import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import { postService } from '../services/post.service';

export const listPosts = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { status, category, tags } = req.query as Record<string, string>;
    const data = await postService.listPosts({ status, category, tags });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const getPost = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await postService.getPost(String(req.params.id));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const createPost = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await postService.createPost(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const updatePost = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await postService.updatePost(String(req.params.id), req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const deletePost = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await postService.deletePost(String(req.params.id));
    res.json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
};
