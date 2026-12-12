import { apiError } from '../api-error';

/** "Kids' Sandals & Clogs" becomes "kids-sandals-clogs". */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** The slug that was sent, or one made from the name. */
export function slugFor({ slug, name }: { slug?: string; name: string }): string {
  const result = slug ?? slugify(name);
  if (result) return result;
  throw apiError(400, 'VALIDATION_ERROR', 'Please check the highlighted fields.', [
    { field: 'slug', messages: ['slug is required when the name has no Latin letters or digits'] },
  ]);
}
