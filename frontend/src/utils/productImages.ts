const MAGIC_SET_EXTRAS = [
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571304/dalant-shop/nea60zpryiqqaozku2wm.jpg',
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571305/dalant-shop/tzl0ckyjoyu8wmwcgos3.jpg',
];

const EXTRA_IMAGE_FALLBACK: Record<string, string[]> = {
  'cedb4917-d5c3-4a28-9a01-5eeacbffce6c': MAGIC_SET_EXTRAS,
  '매직 컬렉션 세트': MAGIC_SET_EXTRAS,
};

export function gallerySrcs(product: {
  id?: string;
  productId?: string;
  name?: string;
  imageUrl?: string | null;
  imageUrls?: string[] | null;
}): string[] {
  const extraFromApi = Array.isArray(product.imageUrls) ? product.imageUrls : [];
  const fallback =
    EXTRA_IMAGE_FALLBACK[product.id || ''] ||
    EXTRA_IMAGE_FALLBACK[product.productId || ''] ||
    EXTRA_IMAGE_FALLBACK[product.name || ''] ||
    [];
  const extra = extraFromApi.length > 0 ? extraFromApi : fallback;
  const urls = [product.imageUrl, ...extra].filter(
    (url): url is string => typeof url === 'string' && url.trim().length > 0
  );
  const seen = new Set<string>();
  return urls.filter((url) => {
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });
}
