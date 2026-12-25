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
  const extras = uniqueUrls(Array.isArray(product.imageUrls) ? product.imageUrls : []);
  return uniqueUrls([product.imageUrl, ...extras]);
}
