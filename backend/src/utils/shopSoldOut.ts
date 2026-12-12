export function parseOptionalBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'false') return false;
  return undefined;
}

export function soldOutOrderError(productName: string): string {
  return `'${productName}'은(는) 품절입니다.`;
}

export function canCreateOrderForProduct(product: {
  isActive: boolean;
  isSoldOut: boolean;
}): boolean {
  return product.isActive && !product.isSoldOut;
}
