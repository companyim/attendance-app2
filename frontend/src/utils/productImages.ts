const MAGIC_SET_GALLERY = [
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571621/dalant-shop/usrmj6kzzjnawzmtotss.jpg',
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571623/dalant-shop/hj3fpzkcqbeo21u28btq.jpg',
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571624/dalant-shop/a6w6h0pmoephmipsanxd.jpg',
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571625/dalant-shop/ztdzhrtiiw3j3xb57azm.jpg',
];

const EXTRA_IMAGE_FALLBACK: Record<string, string[]> = {
  'cedb4917-d5c3-4a28-9a01-5eeacbffce6c': MAGIC_SET_GALLERY,
  '매직 컬렉션 세트': MAGIC_SET_GALLERY,
};

function uniqueUrls(urls: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  return urls.filter((url): url is string => {
    if (typeof url !== 'string' || !url.trim()) return false;
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });
}

export function gallerySrcs(product: {
  id?: string;
  productId?: string;
  name?: string;
  imageUrl?: string | null;
  imageUrls?: string[] | null;
}): string[] {
  const extraFromApi = uniqueUrls(Array.isArray(product.imageUrls) ? product.imageUrls : []);
  const fallback =
    EXTRA_IMAGE_FALLBACK[product.id || ''] ||
    EXTRA_IMAGE_FALLBACK[product.productId || ''] ||
    EXTRA_IMAGE_FALLBACK[product.name || ''] ||
    [];
  const extras = extraFromApi.length > 0 ? extraFromApi : fallback;

  // 매직 세트는 원본 4장이 곧 갤러리. 옛 대표 URL을 앞에 붙여 5장이 되지 않게 한다.
  if (fallback.length >= 4) {
    return uniqueUrls(extras.length >= 4 ? extras : fallback);
  }

  return uniqueUrls([product.imageUrl, ...extras]);
}
