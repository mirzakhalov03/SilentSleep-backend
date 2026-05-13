import mongoose, { Document, Schema } from 'mongoose';

export interface IImageObject {
  url: string;
  alt?: string;
  caption?: string;
}

export interface IPost extends Document {
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  coverImage?: IImageObject;
  images: IImageObject[];
  tags: string[];
  readTimeMinutes: number;
  category: mongoose.Types.ObjectId;
  status: 'draft' | 'published';
  publishedAt: Date | null;
  featuredAt: Date | null;
}

const toSlug = (str: string) =>
  str
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

const imageObjectSchema = new Schema<IImageObject>(
  {
    url: { type: String, required: true },
    alt: { type: String },
    caption: { type: String },
  },
  { _id: false },
);

const postSchema = new Schema<IPost>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    content: { type: String, required: true },
    excerpt: { type: String, required: true },
    coverImage: { type: imageObjectSchema },
    images: { type: [imageObjectSchema], default: [] },
    tags: { type: [String], default: [] },
    readTimeMinutes: { type: Number, required: true, min: 1 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    publishedAt: { type: Date, default: null },
    featuredAt: { type: Date, default: null },
  },
  { timestamps: true },
);

postSchema.pre('validate', async function () {
  if (this.isModified('title')) {
    this.slug = toSlug(this.title);
  }
});

export const Post = mongoose.model<IPost>('Post', postSchema);
