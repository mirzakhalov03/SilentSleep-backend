import mongoose, { Document, Schema } from 'mongoose';

export interface ICategory extends Document {
  name: string;
  slug: string;
  description?: string;
}

const toSlug = (str: string) =>
  str
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String },
  },
  { timestamps: true },
);

categorySchema.pre('validate', async function () {
  if (this.isModified('name')) {
    this.slug = toSlug(this.name);
  }
});

export const Category = mongoose.model<ICategory>('Category', categorySchema);
