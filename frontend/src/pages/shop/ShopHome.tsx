import { useState, useEffect } from 'react';
import shopApi from '../../services/shopApi';
import { useShop } from '../../contexts/ShopContext';
import ZoomableImage from '../../components/shop/ZoomableImage';
import { gallerySrcs } from '../../utils/productImages';
import { compareCategories, shopFilterCategories } from '../../utils/shopCategories';
import { isAddToCartBlocked, isSoldOutProduct } from '../../utils/shopSoldOut';

interface Product {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  imageUrls?: string[];
  talentPrice: number;
  category: string;
  stock: number;
  isSoldOut?: boolean;
}

const SORT_OPTIONS = [
  { value: 'category', label: '카테고리순' },
  { value: 'latest', label: '최신순' },
  { value: 'priceAsc', label: '가격 낮은순' },
  { value: 'priceDesc', label: '가격 높은순' },
  { value: 'name', label: '이름순' },
] as const;

type SortKey = (typeof SORT_OPTIONS)[number]['value'];

function sortProducts(list: Product[], sortBy: SortKey): Product[] {
  const sorted = [...list];
  switch (sortBy) {
    case 'category':
      sorted.sort(
        (a, b) =>
          compareCategories(a.category, b.category) || a.name.localeCompare(b.name, 'ko')
      );
      break;
    case 'priceAsc':
      sorted.sort((a, b) => a.talentPrice - b.talentPrice);
      break;
    case 'priceDesc':
      sorted.sort((a, b) => b.talentPrice - a.talentPrice);
      break;
    case 'name':
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
      break;
    default:
      break;
  }
  return sorted;
}

function groupByCategory(list: Product[]): { category: string; products: Product[] }[] {
  const groups: { category: string; products: Product[] }[] = [];
  for (const product of list) {
    const last = groups[groups.length - 1];
    if (last && last.category === product.category) {
      last.products.push(product);
    } else {
      groups.push({ category: product.category, products: [product] });
    }
  }
  return groups;
}

export default function ShopHome() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('category');
  const [loading, setLoading] = useState(true);
  const { addToCart, cart, removeFromCart, shopStatus } = useShop();

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [prodRes, catRes] = await Promise.all([
          shopApi.get('/shop/products'),
          shopApi.get('/shop/products/categories'),
        ]);
        setProducts(prodRes.data.products);
        setCategories(shopFilterCategories(catRes.data.categories || []));
      } catch (error) {
        console.error('상품 로드 실패:', error);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    products.filter(isSoldOutProduct).forEach((product) => removeFromCart(product.id));
  }, [products, removeFromCart]);

  const getCartQty = (productId: string) => {
    const item = cart.find(c => c.productId === productId);
    return item?.quantity || 0;
  };

  const renderCard = (product: Product) => {
    const inCart = getCartQty(product.id);
    const soldOut = isAddToCartBlocked(product, inCart);
    const disabled = soldOut || !shopStatus.isOpen;

    return (
      <div key={product.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition">
        <div className="aspect-square bg-gray-100 flex items-center justify-center relative">
          {product.imageUrl ? (
            <ZoomableImage
              src={product.imageUrl}
              srcs={gallerySrcs(product)}
              alt={product.name}
              wrapperClassName="w-full h-full"
              imgClassName="w-full h-full object-cover"
            />
          ) : (
            <span className="text-4xl text-gray-300">🎁</span>
          )}
          {isSoldOutProduct(product) && (
            <span className="absolute top-2 left-2 z-10 text-xs font-medium px-2 py-0.5 rounded bg-gray-900/80 text-white">품절</span>
          )}
        </div>
        <div className="p-3">
          <h3 className="font-medium text-gray-800 text-sm truncate">{product.name}</h3>
          {product.description && (
            <p className="text-xs text-gray-400 mt-0.5 truncate">{product.description}</p>
          )}
          <div className="flex items-center justify-between mt-2">
            <span className="text-amber-600 font-bold text-sm">{product.talentPrice}🪙</span>
            {!isSoldOutProduct(product) && product.stock > 0 && (
              <span className="text-xs text-gray-400">남은 수량: {product.stock}</span>
            )}
          </div>
          <button
            onClick={() => addToCart({
              productId: product.id,
              name: product.name,
              talentPrice: product.talentPrice,
              imageUrl: product.imageUrl || undefined,
              imageUrls: Array.isArray(product.imageUrls) ? product.imageUrls : [],
              stock: product.stock,
              isSoldOut: product.isSoldOut,
            })}
            disabled={disabled}
            className={`w-full mt-2 py-2 rounded-lg text-sm font-medium transition ${
              disabled
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
            }`}
          >
            {!shopStatus.isOpen ? '쇼핑몰 닫힘' : soldOut ? '품절' : inCart ? `담김 (${inCart})` : '담기'}
          </button>
        </div>
      </div>
    );
  };

  if (loading) return <div className="text-center py-12 text-gray-500">상품을 불러오는 중...</div>;

  const filtered = selectedCategory
    ? products.filter(p => p.category === selectedCategory)
    : products;
  const visible = sortProducts(filtered, sortBy);
  const grouped = sortBy === 'category' && !selectedCategory;

  return (
    <div>
      {!shopStatus.isOpen && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-center">
          <div className="text-2xl mb-1">🔒</div>
          <p className="font-medium text-amber-800">지금은 은총쇼핑몰이 닫혀 있습니다.</p>
          <p className="text-sm text-amber-700 mt-1">
            {shopStatus.closedMessage || '다음 오픈 때 다시 찾아와 주세요.'}
          </p>
        </div>
      )}

      <div className="mb-6 space-y-3">
        {categories.length > 1 && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategory('')}
              className={`px-4 py-2 rounded-full text-sm whitespace-nowrap transition ${
                !selectedCategory ? 'bg-amber-500 text-white' : 'bg-white text-gray-600 hover:bg-amber-100 border'
              }`}
            >
              전체
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-sm whitespace-nowrap transition ${
                  selectedCategory === cat ? 'bg-amber-500 text-white' : 'bg-white text-gray-600 hover:bg-amber-100 border'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as SortKey)}
            className="px-3 py-2 rounded-full border bg-white text-sm text-gray-600"
            aria-label="정렬 기준"
          >
            {SORT_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="text-center py-12 text-gray-400">등록된 상품이 없습니다.</div>
      ) : grouped ? (
        <div className="space-y-8">
          {groupByCategory(visible).map(group => (
            <section key={group.category}>
              <h2 className="text-sm font-bold text-gray-500 mb-3">
                {group.category}
                <span className="ml-2 font-normal text-gray-400">{group.products.length}</span>
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {group.products.map(renderCard)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {visible.map(renderCard)}
        </div>
      )}
    </div>
  );
}
