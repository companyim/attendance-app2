export function isSoldOutProduct(product: { isSoldOut?: boolean | null }): boolean {
  return product.isSoldOut === true;
}

export function isAddToCartBlocked(
  product: { isSoldOut?: boolean | null; stock: number },
  inCart: number,
): boolean {
  if (isSoldOutProduct(product)) return true;
  return product.stock > 0 && product.stock <= inCart;
}
