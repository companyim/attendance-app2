import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import shopApi from '../services/shopApi';
import { clearStudentAuth, getAuthItem, setAuthItem } from '../utils/authStorage';

interface StudentInfo {
  id: string;
  name: string;
  baptismName: string;
  grade: string;
  talent: number;
}

interface CartItem {
  productId: string;
  name: string;
  talentPrice: number;
  imageUrl?: string;
  imageUrls?: string[];
  quantity: number;
  stock: number;
  isSoldOut?: boolean;
}

interface ShopStatus {
  isOpen: boolean;
  closedMessage: string | null;
}

interface ShopContextType {
  student: StudentInfo | null;
  cart: CartItem[];
  cartTotal: number;
  shopStatus: ShopStatus;
  shopStatusLoaded: boolean;
  refreshShopStatus: () => Promise<void>;
  login: (name: string, grade: string) => Promise<void>;
  logout: () => void;
  refreshStudent: () => Promise<void>;
  addToCart: (item: Omit<CartItem, 'quantity'>) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

const ShopContext = createContext<ShopContextType | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const [student, setStudent] = useState<StudentInfo | null>(() => {
    const saved = getAuthItem('studentInfo');
    return saved ? JSON.parse(saved) : null;
  });
  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = getAuthItem('shopCart');
    return saved ? JSON.parse(saved) : [];
  });

  const [shopStatus, setShopStatus] = useState<ShopStatus>({ isOpen: true, closedMessage: null });
  const [shopStatusLoaded, setShopStatusLoaded] = useState(false);

  useEffect(() => {
    setAuthItem('shopCart', JSON.stringify(cart));
  }, [cart]);

  const refreshShopStatus = useCallback(async () => {
    try {
      const res = await shopApi.get('/shop/status');
      setShopStatus({ isOpen: res.data.isOpen, closedMessage: res.data.closedMessage ?? null });
    } catch {
      // 상태를 못 받아오면 열린 것으로 두고, 신청은 서버에서 다시 막힌다
    } finally {
      setShopStatusLoaded(true);
    }
  }, []);

  const cartTotal = cart.reduce((sum, item) => sum + item.talentPrice * item.quantity, 0);

  const login = async (name: string, grade: string) => {
    const res = await shopApi.post('/student-auth/login', { name, grade });
    setAuthItem('studentToken', res.data.token);
    setAuthItem('studentInfo', JSON.stringify(res.data.student));
    setStudent(res.data.student);
  };

  const logout = () => {
    clearStudentAuth();
    setStudent(null);
    setCart([]);
  };

  const refreshStudent = async () => {
    try {
      const res = await shopApi.get('/student-auth/me');
      setAuthItem('studentInfo', JSON.stringify(res.data));
      setStudent(res.data);
    } catch { /* ignore */ }
  };

  const addToCart = (item: Omit<CartItem, 'quantity'>) => {
    if (item.isSoldOut) return;
    setCart(prev => {
      const existing = prev.find(c => c.productId === item.productId);
      if (existing) {
        return prev.map(c =>
          c.productId === item.productId ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const removeFromCart = useCallback((productId: string) => {
    setCart(prev => (
      prev.some(c => c.productId === productId)
        ? prev.filter(c => c.productId !== productId)
        : prev
    ));
  }, []);

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart(prev => prev.map(c => (c.productId === productId ? { ...c, quantity } : c)));
  };

  const clearCart = () => setCart([]);

  return (
    <ShopContext.Provider
      value={{ student, cart, cartTotal, shopStatus, shopStatusLoaded, refreshShopStatus, login, logout, refreshStudent, addToCart, removeFromCart, updateQuantity, clearCart }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used within ShopProvider');
  return ctx;
}
