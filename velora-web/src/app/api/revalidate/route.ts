import { createHash, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';

const digest = (text: string) => createHash('sha256').update(text).digest();

function isAllowed(sent: string | null): boolean {
  const secret = process.env.REVALIDATE_SECRET;
  return Boolean(secret) && sent !== null && timingSafeEqual(digest(sent), digest(secret!));
}

async function readTags(request: Request): Promise<string[] | null> {
  const body = (await request.json().catch(() => null)) as { tags?: unknown } | null;
  const tags = body?.tags;
  return Array.isArray(tags) && tags.every((tag) => typeof tag === 'string') ? tags : null;
}

/** velora-api calls this after an admin changes something that the storefront shows. */
export async function POST(request: Request) {
  if (!isAllowed(request.headers.get('x-revalidate-secret'))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const tags = await readTags(request);
  if (!tags) return Response.json({ error: 'Send { "tags": string[] }' }, { status: 400 });
  // Expires at once, so that nobody sees an old price.
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  return Response.json({ revalidated: true, tags });
}
