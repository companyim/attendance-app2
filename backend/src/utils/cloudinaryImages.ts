import cloudinary from '../config/cloudinary';

export const DALANT_SHOP_FOLDER = 'dalant-shop';

export function publicIdFromCloudinaryUrl(url: string | null | undefined): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;

  try {
    const parsed = new URL(url.trim());
    if (!parsed.hostname.endsWith('cloudinary.com')) return null;

    const marker = '/upload/';
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;

    const parts = parsed.pathname
      .slice(idx + marker.length)
      .split('/')
      .filter(Boolean);

    while (parts.length > 0) {
      const head = parts[0];
      if (/^v\d+$/.test(head)) {
        parts.shift();
        break;
      }
      if (head.includes('_') || head.includes(',')) {
        parts.shift();
        continue;
      }
      break;
    }

    if (parts.length === 0) return null;

    const last = parts[parts.length - 1].replace(/\.[a-zA-Z0-9]+$/, '');
    if (!last) return null;
    parts[parts.length - 1] = last;
    return parts.map((part) => decodeURIComponent(part)).join('/');
  } catch {
    return null;
  }
}

export function collectImageUrls(product: {
  imageUrl?: string | null;
  imageUrls?: string[] | null;
}): string[] {
  const urls: string[] = [];
  if (typeof product.imageUrl === 'string' && product.imageUrl.trim()) {
    urls.push(product.imageUrl.trim());
  }
  if (Array.isArray(product.imageUrls)) {
    for (const item of product.imageUrls) {
      if (typeof item === 'string' && item.trim()) urls.push(item.trim());
    }
  }
  return [...new Set(urls)];
}

export function urlsRemoved(previous: string[], next: string[]): string[] {
  const keep = new Set(next.filter(Boolean));
  return [...new Set(previous.filter((url) => url && !keep.has(url)))];
}

export async function destroyCloudinaryPublicId(publicId: string): Promise<boolean> {
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      invalidate: true,
      resource_type: 'image',
    });
    return result?.result === 'ok' || result?.result === 'not found';
  } catch (error) {
    console.error('[Cloudinary] destroy failed:', publicId, (error as Error).message);
    return false;
  }
}

export async function destroyImageUrls(urls: string[]): Promise<{ attempted: number; destroyed: number }> {
  const publicIds = [...new Set(urls.map(publicIdFromCloudinaryUrl).filter((id): id is string => Boolean(id)))];
  let destroyed = 0;
  for (const publicId of publicIds) {
    if (await destroyCloudinaryPublicId(publicId)) destroyed += 1;
  }
  return { attempted: publicIds.length, destroyed };
}

async function listFolderPublicIds(prefix: string): Promise<string[]> {
  const ids: string[] = [];
  let nextCursor: string | undefined;

  do {
    const page = await cloudinary.api.resources({
      type: 'upload',
      resource_type: 'image',
      prefix,
      max_results: 500,
      next_cursor: nextCursor,
    });
    for (const resource of page.resources || []) {
      if (resource?.public_id) ids.push(resource.public_id);
    }
    nextCursor = page.next_cursor;
  } while (nextCursor);

  return ids;
}

export async function destroyDalantShopFolder(): Promise<{
  listed: number;
  destroyed: number;
  failed: number;
  ok: boolean;
}> {
  let listed = 0;
  let destroyed = 0;
  let failed = 0;

  try {
    const publicIds = await listFolderPublicIds(DALANT_SHOP_FOLDER);
    listed = publicIds.length;

    for (let i = 0; i < publicIds.length; i += 100) {
      const chunk = publicIds.slice(i, i + 100);
      try {
        const result = await cloudinary.api.delete_resources(chunk, {
          invalidate: true,
          resource_type: 'image',
        });
        const deleted = result?.deleted || {};
        for (const id of chunk) {
          if (deleted[id] === 'deleted' || deleted[id] === 'not_found') destroyed += 1;
          else failed += 1;
        }
      } catch (error) {
        console.error('[Cloudinary] delete_resources failed:', (error as Error).message);
        failed += chunk.length;
      }
    }

    try {
      await cloudinary.api.delete_folder(DALANT_SHOP_FOLDER);
    } catch (error) {
      console.error('[Cloudinary] delete_folder skipped:', (error as Error).message);
    }

    return { listed, destroyed, failed, ok: failed === 0 };
  } catch (error) {
    console.error('[Cloudinary] folder destroy failed:', (error as Error).message);
    return { listed, destroyed, failed: failed || 1, ok: false };
  }
}
