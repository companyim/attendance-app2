import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import api from '../services/api';
import ShopStatusControl from '../components/shop/ShopStatusControl';

const subNavClass = ({ isActive }: { isActive: boolean }) =>
  `px-4 py-2 rounded-lg ${isActive ? 'bg-amber-600 text-white' : 'bg-gray-100 hover:bg-gray-200'}`;

export default function AdminShopLayout() {
  const [inboxUnread, setInboxUnread] = useState(0);

  useEffect(() => {
    const load = () => {
      api.get('/messages?direction=student_to_admin&isRead=false')
        .then((res) => setInboxUnread(res.data.unreadCount || 0))
        .catch(() => setInboxUnread(0));
    };
    load();
    window.addEventListener('admin-messages-changed', load);
    return () => window.removeEventListener('admin-messages-changed', load);
  }, []);

  return (
    <div>
      <div className="px-4 mb-4 grid gap-4 md:grid-cols-2">
        <div
          onClick={() => window.open('/shop/login', '_blank')}
          className="bg-gradient-to-r from-amber-400 to-amber-500 rounded-xl p-4 cursor-pointer hover:from-amber-500 hover:to-amber-600 transition shadow-md"
        >
          <div className="flex items-center justify-between text-white">
            <div>
              <h3 className="text-lg font-bold">🪙 은총쇼핑몰 미리보기</h3>
              <p className="text-amber-100 text-sm mt-1">학생이 보는 쇼핑몰 화면을 새 탭에서 확인합니다</p>
            </div>
            <span className="text-2xl">→</span>
          </div>
        </div>
        <ShopStatusControl />
      </div>

      <nav className="px-4 mb-4 flex flex-wrap gap-2" aria-label="달란트 상점관리">
        <NavLink to="/admin/dashboard/shop/products" className={subNavClass}>
          상품관리
        </NavLink>
        <NavLink to="/admin/dashboard/shop/orders" className={subNavClass}>
          신청관리
        </NavLink>
        <NavLink to="/admin/dashboard/shop/notices" className={subNavClass}>
          공지관리
        </NavLink>
        <NavLink to="/admin/dashboard/shop/messages" className={subNavClass}>
          쪽지관리
          {inboxUnread > 0 && (
            <span className="ml-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{inboxUnread}</span>
          )}
        </NavLink>
        <NavLink to="/admin/dashboard/shop/stats" className={subNavClass}>
          달란트 통계
        </NavLink>
      </nav>

      <div className="px-4 pb-6">
        <Outlet />
      </div>
    </div>
  );
}
