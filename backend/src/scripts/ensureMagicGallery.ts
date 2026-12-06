import prisma from '../config/database';

const MAGIC_SET_NAME = '매직 컬렉션 세트';

// 로컬 원본 마술1–4. 이름/가격/재고/카테고리/대표 imageUrl은 건드리지 않는다.
const EXTRA_URLS = [
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571621/dalant-shop/usrmj6kzzjnawzmtotss.jpg',
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571623/dalant-shop/hj3fpzkcqbeo21u28btq.jpg',
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571624/dalant-shop/a6w6h0pmoephmipsanxd.jpg',
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571625/dalant-shop/ztdzhrtiiw3j3xb57azm.jpg',
];

function sameUrls(current: string[], expected: string[]) {
  return current.length === expected.length && current.every((url, i) => url === expected[i]);
}

export async function ensureMagicCollectionGallery() {
  try {
    const products = await prisma.product.findMany({
      where: { name: MAGIC_SET_NAME },
      select: { id: true, imageUrls: true },
    });

    for (const product of products) {
      if (sameUrls(product.imageUrls, EXTRA_URLS)) continue;
      await prisma.product.update({
        where: { id: product.id },
        data: { imageUrls: EXTRA_URLS },
      });
      console.log(`[Shop] attached 4 extra images to ${MAGIC_SET_NAME} (${product.id})`);
    }
  } catch (error: any) {
    console.error('[Shop] extra image attach skipped:', error.message);
  }
}
