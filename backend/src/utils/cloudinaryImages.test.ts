import assert from 'node:assert/strict';
import {
  collectImageUrls,
  publicIdFromCloudinaryUrl,
  urlsRemoved,
} from './cloudinaryImages';

assert.equal(publicIdFromCloudinaryUrl(null), null);
assert.equal(publicIdFromCloudinaryUrl(''), null);
assert.equal(publicIdFromCloudinaryUrl('https://example.com/photo.jpg'), null);

assert.equal(
  publicIdFromCloudinaryUrl(
    'https://res.cloudinary.com/demo/image/upload/v1796571621/dalant-shop/usrmj6kzzjnawzmtotss.jpg',
  ),
  'dalant-shop/usrmj6kzzjnawzmtotss',
);

assert.equal(
  publicIdFromCloudinaryUrl(
    'https://res.cloudinary.com/demo/image/upload/w_1200,c_limit,q_auto/v12/dalant-shop/abc.png',
  ),
  'dalant-shop/abc',
);

assert.equal(
  publicIdFromCloudinaryUrl('https://res.cloudinary.com/demo/image/upload/dalant-shop/no-version.webp'),
  'dalant-shop/no-version',
);

assert.deepEqual(
  collectImageUrls({
    imageUrl: ' https://a ',
    imageUrls: ['https://b', 'https://a', '', 'https://c'],
  }),
  ['https://a', 'https://b', 'https://c'],
);

assert.deepEqual(
  urlsRemoved(['https://old', 'https://keep', 'https://gone'], ['https://keep', 'https://new']),
  ['https://old', 'https://gone'],
);

console.log('cloudinaryImages tests passed');
