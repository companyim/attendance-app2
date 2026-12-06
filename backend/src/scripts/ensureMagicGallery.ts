import prisma from '../config/database';

const MAGIC_SET_NAME = '매직 컬렉션 세트';

// 스토어에 있는 매직 박스 사진(링 온 체인, 미라클 덱). 대표 사진(컵스 앤 볼스)은 imageUrl에 그대로 둔다.
const EXTRA_URLS = [
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571304/dalant-shop/nea60zpryiqqaozku2wm.jpg',
  'https://res.cloudinary.com/dqc7mgpmb/image/upload/v1796571305/dalant-shop/tzl0ckyjoyu8wmwcgos3.jpg',
];

export async function ensureMagicCollectionGallery() {
  try {
    const products = await prisma.product.findMany({
      where: { name: MAGIC_SET_NAME },
      select: { id: true, imageUrls: true },
    });

    for (const product of products) {
      if (product.imageUrls.length > 0) continue;
      await prisma.product.update({
        where: { id: product.id },
        data: { imageUrls: EXTRA_URLS },
      });
      console.log(`[Shop] attached extra images to ${MAGIC_SET_NAME} (${product.id})`);
    }
  } catch (error: any) {
    console.error('[Shop] extra image attach skipped:', error.message);
  }
}
