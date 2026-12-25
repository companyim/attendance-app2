import { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import Modal from '../components/common/Modal';
import Button from '../components/common/Button';
import ZoomableImage from '../components/shop/ZoomableImage';
import { gallerySrcs } from '../utils/productImages';
import {
  TALENT_CATEGORIES,
  DEFAULT_TALENT_CATEGORY,
  categoryFromTalentPrice,
  compareCategories,
  isTalentCategory,
  shopFilterCategories,
} from '../utils/shopCategories';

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
  isActive: boolean;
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

export default function AdminShopProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('category');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    imageUrl: '',
    imageUrls: [] as string[],
    talentPrice: '',
    category: DEFAULT_TALENT_CATEGORY,
    stock: '',
    isSoldOut: false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadingExtra, setUploadingExtra] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const extraFileInputRef = useRef<HTMLInputElement>(null);
  const sessionUploadsRef = useRef<Set<string>>(new Set());
  const savedOnCloseRef = useRef(false);

  const fetchProducts = async () => {
    try {
      const res = await api.get('/shop/products?activeOnly=false');
      setProducts(res.data.products);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProducts(); }, []);

  const openModal = (product?: Product) => {
    if (product) {
      setEditing(product);
      setForm({
        name: product.name,
        description: product.description || '',
        imageUrl: product.imageUrl || '',
        imageUrls: Array.isArray(product.imageUrls) ? product.imageUrls : [],
        talentPrice: String(product.talentPrice),
        category: categoryFromTalentPrice(product.talentPrice),
        stock: String(product.stock),
        isSoldOut: product.isSoldOut === true,
      });
    } else {
      setEditing(null);
      setForm({ name: '', description: '', imageUrl: '', imageUrls: [], talentPrice: '', category: DEFAULT_TALENT_CATEGORY, stock: '', isSoldOut: false });
    }
    setError('');
    savedOnCloseRef.current = false;
    sessionUploadsRef.current.clear();
    setIsModalOpen(true);
  };

  const originalImageUrls = () => new Set(
    [editing?.imageUrl, ...(editing?.imageUrls || [])].filter((url): url is string => Boolean(url))
  );

  const destroyUploadedImage = async (url: string) => {
    if (!url) return;
    try {
      await api.delete('/upload/image', { data: { url } });
    } catch (e) {
      console.error(e);
    }
  };

  const destroyRemoteImage = (url: string) => {
    if (!url) return;
    void destroyUploadedImage(url);
    sessionUploadsRef.current.delete(url);
  };

  const closeModal = () => {
    if (!savedOnCloseRef.current) {
      const originals = originalImageUrls();
      for (const url of sessionUploadsRef.current) {
        if (!originals.has(url)) void destroyUploadedImage(url);
      }
    }
    sessionUploadsRef.current.clear();
    savedOnCloseRef.current = false;
    setIsModalOpen(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await api.post('/upload/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const nextUrl = res.data.url as string;
      sessionUploadsRef.current.add(nextUrl);
      const previousUrl = form.imageUrl;
      if (previousUrl && previousUrl !== nextUrl) destroyRemoteImage(previousUrl);
      setForm(prev => ({ ...prev, imageUrl: nextUrl }));
    } catch (err: any) {
      setError(err.response?.data?.error || '이미지 업로드에 실패했습니다.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const uploadImageFile = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('image', file);
    const res = await api.post('/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.url as string;
  };

  const handleExtraImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingExtra(true);
    setError('');

    try {
      const urls: string[] = [];
      for (const file of files) {
        urls.push(await uploadImageFile(file));
      }
      urls.forEach(url => sessionUploadsRef.current.add(url));
      setForm(prev => ({
        ...prev,
        imageUrls: [...prev.imageUrls, ...urls].filter((url, i, arr) => arr.indexOf(url) === i),
      }));
    } catch (err: any) {
      setError(err.response?.data?.error || '추가 이미지 업로드에 실패했습니다.');
    } finally {
      setUploadingExtra(false);
      if (extraFileInputRef.current) extraFileInputRef.current.value = '';
    }
  };

  const removeMainImage = () => {
    if (form.imageUrl) destroyRemoteImage(form.imageUrl);
    setForm({ ...form, imageUrl: '' });
  };

  const removeExtraImage = (index: number) => {
    const url = form.imageUrls[index];
    if (url) destroyRemoteImage(url);
    setForm(prev => ({
      ...prev,
      imageUrls: prev.imageUrls.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      const data = {
        ...form,
        talentPrice: parseInt(form.talentPrice, 10),
        stock: parseInt(form.stock, 10) || 0,
      };

      if (editing) {
        await api.put(`/shop/products/${editing.id}`, data);
      } else {
        await api.post('/shop/products', data);
      }
      savedOnCloseRef.current = true;
      sessionUploadsRef.current.clear();
      setIsModalOpen(false);
      fetchProducts();
    } catch (err: any) {
      setError(err.response?.data?.error || '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (product: Product) => {
    try {
      await api.put(`/shop/products/${product.id}`, { isActive: !product.isActive });
      fetchProducts();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('정말 삭제하시겠습니까?')) return;
    try {
      await api.delete(`/shop/products/${id}`);
      fetchProducts();
    } catch (e) {
      console.error(e);
    }
  };

  const categories = shopFilterCategories(products.map(p => p.category));
  const visible = sortProducts(
    categoryFilter ? products.filter(p => p.category === categoryFilter) : products,
    sortBy
  );

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">상품 관리</h2>
        <Button onClick={() => openModal()}>상품 추가</Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          className="p-2 border rounded-lg text-sm"
          aria-label="카테고리 필터"
        >
          <option value="">전체 카테고리</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as SortKey)}
          className="p-2 border rounded-lg text-sm"
          aria-label="정렬 기준"
        >
          {SORT_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </select>
        <span className="text-sm text-gray-400">{visible.length}개</span>
      </div>

      {loading ? (
        <div className="text-center py-8">로딩 중...</div>
      ) : visible.length === 0 ? (
        <div className="text-center py-8 text-gray-400">등록된 상품이 없습니다.</div>
      ) : (
        <div className="space-y-2">
          {visible.map(product => (
            <div key={product.id} className={`bg-white rounded-lg shadow-sm p-4 border ${!product.isActive ? 'opacity-50' : ''}`}>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {product.imageUrl ? (
                    <ZoomableImage
                      src={product.imageUrl}
                      srcs={gallerySrcs(product)}
                      alt={product.name}
                      wrapperClassName="w-full h-full"
                      imgClassName="w-full h-full object-cover rounded-lg"
                    />
                  ) : (
                    <span className="text-2xl">🎁</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{product.name}</h3>
                    <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-600">{product.category}</span>
                    {product.isSoldOut && <span className="text-xs px-2 py-0.5 rounded bg-gray-800 text-white">품절</span>}
                    {!product.isActive && <span className="text-xs px-2 py-0.5 rounded bg-red-100 text-red-600">비활성</span>}
                  </div>
                  <p className="text-sm text-gray-500">
                    <span className="text-amber-600 font-medium">{product.talentPrice}🪙</span>
                    <span className="ml-2">재고: {product.stock > 0 ? `${product.stock}개` : '무제한'}</span>
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => toggleActive(product)}>
                    {product.isActive ? '비활성' : '활성'}
                  </Button>
                  <Button variant="secondary" onClick={() => openModal(product)}>수정</Button>
                  <Button variant="danger" onClick={() => handleDelete(product.id)}>삭제</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={closeModal} title={editing ? '상품 수정' : '상품 추가'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">상품명 *</label>
            <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full p-2 border rounded-lg" required />
          </div>
          <div>
            <label className="block mb-1 font-medium">설명</label>
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="w-full p-2 border rounded-lg" rows={2} />
          </div>
          <div>
            <label className="block mb-1 font-medium">상품 이미지</label>
            <div className="space-y-2">
              {form.imageUrl && (
                <div className="relative w-32 h-32 rounded-lg overflow-hidden border">
                  <ZoomableImage
                    src={form.imageUrl}
                    srcs={gallerySrcs({ imageUrl: form.imageUrl, imageUrls: form.imageUrls })}
                    alt="미리보기"
                    wrapperClassName="w-full h-full"
                    imgClassName="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={removeMainImage}
                    className="absolute top-1 right-1 z-10 w-6 h-6 bg-red-500 text-white rounded-full text-xs flex items-center justify-center hover:bg-red-600"
                  >
                    X
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="px-4 py-2 bg-blue-50 text-blue-600 rounded-lg text-sm hover:bg-blue-100 transition disabled:opacity-50"
                >
                  {uploading ? '업로드 중...' : '파일 선택'}
                </button>
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={e => {
                    const nextUrl = e.target.value;
                    if (form.imageUrl && form.imageUrl !== nextUrl) destroyRemoteImage(form.imageUrl);
                    setForm({ ...form, imageUrl: nextUrl });
                  }}
                  className="flex-1 p-2 border rounded-lg text-sm"
                  placeholder="또는 이미지 URL 직접 입력"
                />
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>
          </div>
          <div>
            <label className="block mb-1 font-medium">추가 사진</label>
            <p className="text-xs text-gray-400 mb-2">클릭 확대 시 대표 사진 아래에 이어서 보입니다.</p>
            {form.imageUrls.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {form.imageUrls.map((url, index) => (
                  <div key={`${url}-${index}`} className="relative w-20 h-20 rounded-lg overflow-hidden border">
                    <img src={url} alt={`추가 ${index + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeExtraImage(index)}
                      className="absolute top-1 right-1 z-10 w-5 h-5 bg-red-500 text-white rounded-full text-[10px] flex items-center justify-center hover:bg-red-600"
                    >
                      X
                    </button>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => extraFileInputRef.current?.click()}
              disabled={uploadingExtra}
              className="px-4 py-2 bg-blue-50 text-blue-600 rounded-lg text-sm hover:bg-blue-100 transition disabled:opacity-50"
            >
              {uploadingExtra ? '업로드 중...' : '추가 사진 선택'}
            </button>
            <input
              ref={extraFileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleExtraImageUpload}
              className="hidden"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block mb-1 font-medium">달란트 가격 *</label>
              <input
                type="number"
                value={form.talentPrice}
                onChange={e => {
                  const talentPrice = e.target.value;
                  const parsed = parseInt(talentPrice, 10);
                  setForm({
                    ...form,
                    talentPrice,
                    category: Number.isFinite(parsed) ? categoryFromTalentPrice(parsed) : DEFAULT_TALENT_CATEGORY,
                  });
                }}
                className="w-full p-2 border rounded-lg"
                min="1"
                required
              />
            </div>
            <div>
              <label className="block mb-1 font-medium">재고 (0=무제한)</label>
              <input type="number" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} className="w-full p-2 border rounded-lg" min="0" />
            </div>
          </div>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={form.isSoldOut}
              onChange={e => setForm({ ...form, isSoldOut: e.target.checked })}
              className="mt-1 h-4 w-4 shrink-0 rounded border-gray-300"
            />
            <span>
              <span className="font-medium whitespace-nowrap">품절</span>
              <span className="block text-xs text-gray-400 mt-0.5">학생 목록에 보이되 담을 수 없습니다. 재고 0은 그대로 무제한입니다.</span>
            </span>
          </label>
          <div>
            <label className="block mb-1 font-medium">카테고리</label>
            <select
              value={form.category}
              onChange={e => setForm({ ...form, category: e.target.value as typeof form.category })}
              className="w-full p-2 border rounded-lg"
            >
              {!isTalentCategory(form.category) && (
                <option value={form.category}>{form.category}</option>
              )}
              {TALENT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <p className="text-xs text-gray-400 mt-1">달란트 가격 구간에 따라 자동으로 정해집니다.</p>
          </div>
          {error && <div className="text-red-600 text-sm">{error}</div>}
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="secondary" onClick={closeModal}>취소</Button>
            <Button type="submit" isLoading={saving}>저장</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
