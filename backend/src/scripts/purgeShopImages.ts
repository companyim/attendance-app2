import prisma from '../config/database';
import { collectImageUrls, destroyDalantShopFolder } from '../utils/cloudinaryImages';

export const SHOP_IMAGE_PURGE_ID = 'dalant-shop-2026-12-25';

export type ShopImagePurgeSummary = {
  skipped: boolean;
  purgeId: string;
  cloudinaryListed: number;
  cloudinaryDestroyed: number;
  cloudinaryFailed: number;
  dbProductsCleared: number;
  dbImageUrlsCleared: number;
};

function emptySummary(skipped: boolean): ShopImagePurgeSummary {
  return {
    skipped,
    purgeId: SHOP_IMAGE_PURGE_ID,
    cloudinaryListed: 0,
    cloudinaryDestroyed: 0,
    cloudinaryFailed: 0,
    dbProductsCleared: 0,
    dbImageUrlsCleared: 0,
  };
}

/**
 * dalant-shop 폴더와 상품 imageUrl/imageUrls를 한 번만 비운다.
 * 이후 부팅에서는 shop_settings.shop_image_purge_id 로 건너뛴다.
 */
export async function purgeShopImagesOnce(): Promise<ShopImagePurgeSummary> {
  const setting = await prisma.shopSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default' },
  });

  if (setting.shopImagePurgeId === SHOP_IMAGE_PURGE_ID) {
    console.log(`[ShopImages] purge ${SHOP_IMAGE_PURGE_ID} already applied - skip`);
    return emptySummary(true);
  }

  const summary = emptySummary(false);
  const products = await prisma.product.findMany({
    select: { id: true, imageUrl: true, imageUrls: true },
  });

  const toClear = products.filter((product) => collectImageUrls(product).length > 0);
  summary.dbProductsCleared = toClear.length;
  summary.dbImageUrlsCleared = toClear.reduce(
    (sum, product) => sum + collectImageUrls(product).length,
    0,
  );

  if (toClear.length > 0) {
    await prisma.product.updateMany({
      where: { id: { in: toClear.map((product) => product.id) } },
      data: { imageUrl: null, imageUrls: [] },
    });
  }

  const cloudinary = await destroyDalantShopFolder();
  summary.cloudinaryListed = cloudinary.listed;
  summary.cloudinaryDestroyed = cloudinary.destroyed;
  summary.cloudinaryFailed = cloudinary.failed;

  if (!cloudinary.ok) {
    console.error('[ShopImages] Cloudinary purge incomplete - will retry on next boot');
    return summary;
  }

  await prisma.shopSetting.update({
    where: { id: 'default' },
    data: { shopImagePurgeId: SHOP_IMAGE_PURGE_ID },
  });

  console.log(
    `[ShopImages] purged Cloudinary ${summary.cloudinaryDestroyed}/${summary.cloudinaryListed}, ` +
      `cleared ${summary.dbImageUrlsCleared} URLs on ${summary.dbProductsCleared} products`,
  );

  return summary;
}
