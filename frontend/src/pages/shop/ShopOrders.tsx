import { useState, useEffect } from 'react';
import shopApi from '../../services/shopApi';
import ZoomableImage from '../../components/shop/ZoomableImage';
import { gallerySrcs } from '../../utils/productImages';
import { useShop } from '../../contexts/ShopContext';
import { displayOrderStatus, itemStatusValue } from '../../utils/orderStatus';

interface OrderItem {
  id: string;
  quantity: number;
  priceAtOrder: number;
  status?: string;
  product: { name: string; imageUrl: string | null; imageUrls?: string[] };
}

interface Order {
  id: string;
  status: string;
  totalTalent: number;
  talentDeducted?: boolean;
  studentMemo: string | null;
  adminMemo: string | null;
  cancelledBy: string | null;
  createdAt: string;
  items: OrderItem[];
}

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: '대기중', color: 'bg-yellow-100 text-yellow-700' },
  approved: { label: '승인', color: 'bg-green-100 text-green-700' },
  partial: { label: '부분 승인', color: 'bg-teal-100 text-teal-700' },
  rejected: { label: '거절', color: 'bg-red-100 text-red-700' },
  cancelled: { label: '취소', color: 'bg-gray-100 text-gray-600' },
};

function itemStatus(item: OrderItem) {
  return itemStatusValue(item);
}

function pendingTalent(order: Order) {
  return order.items
    .filter((item) => itemStatus(item) === 'pending')
    .reduce((sum, item) => sum + item.priceAtOrder * item.quantity, 0);
}

export default function ShopOrders() {
  const { refreshStudent } = useShop();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await shopApi.get('/shop/orders/my');
        setOrders(res.data.orders);
      } catch (error) {
        console.error('주문 내역 로드 실패:', error);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const formatDate = (d: string) => {
    const date = new Date(d);
    return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  };

  const handleCancel = async (order: Order) => {
    const refund = pendingTalent(order);
    const willRefund = order.talentDeducted !== false && refund > 0;
    const refundHint = willRefund
      ? `\n대기 항목 ${refund} 달란트가 환불됩니다. 승인된 항목은 취소할 수 없습니다.`
      : '\n대기 항목만 취소됩니다. 승인된 항목은 그대로 둡니다.';
    if (!confirm(`대기 중인 항목을 취소할까요?${refundHint}`)) return;

    setCancelling(order.id);
    try {
      const res = await shopApi.put(`/shop/orders/${order.id}/cancel`);
      alert(res.data.message || '대기 항목이 취소되었습니다.');
      const refreshed = await shopApi.get('/shop/orders/my');
      setOrders(refreshed.data.orders);
      await refreshStudent();
    } catch (err: any) {
      alert(err.response?.data?.error || '취소에 실패했습니다.');
    } finally {
      setCancelling(null);
    }
  };

  if (loading) return <div className="text-center py-12 text-gray-500">불러오는 중...</div>;

  if (orders.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-5xl mb-4">📋</div>
        <p className="text-gray-400">신청 내역이 없습니다.</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-lg font-bold mb-4">신청 내역</h2>
      <div className="space-y-3">
        {orders.map(order => {
          const orderStatus = displayOrderStatus(order);
          const st = STATUS_MAP[orderStatus] || STATUS_MAP.pending;
          const hasPending = order.items.some((item) => itemStatus(item) === 'pending');
          const hasApproved = order.items.some((item) => itemStatus(item) === 'approved');
          return (
            <div key={order.id} className="bg-white rounded-xl p-4 shadow-sm border">
              <div className="flex items-center justify-between mb-3">
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${st.color}`}>{st.label}</span>
                <span className="text-xs text-gray-400">{formatDate(order.createdAt)}</span>
              </div>
              <div className="space-y-2">
                {order.items.map(item => {
                  const status = itemStatus(item);
                  const itemSt = STATUS_MAP[status] || STATUS_MAP.pending;
                  return (
                    <div key={item.id} className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {item.product.imageUrl ? (
                          <ZoomableImage
                            src={item.product.imageUrl}
                            srcs={gallerySrcs(item.product)}
                            alt={item.product.name}
                            wrapperClassName="w-full h-full"
                            imgClassName="w-full h-full object-cover rounded-lg"
                          />
                        ) : (
                          <span className="text-lg">🎁</span>
                        )}
                      </div>
                      <span className="text-sm flex-1">{item.product.name}</span>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${itemSt.color}`}>
                        {itemSt.label}
                      </span>
                      <span className="text-xs text-gray-500">x{item.quantity}</span>
                      <span className="text-sm text-amber-600 font-medium">{item.priceAtOrder * item.quantity}🪙</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 pt-3 border-t flex justify-between items-center gap-3">
                <span className="text-sm text-gray-500">합계</span>
                <span className="font-bold text-amber-600">{order.totalTalent}🪙</span>
              </div>
              {hasPending && (
                <button
                  type="button"
                  onClick={() => handleCancel(order)}
                  disabled={cancelling === order.id}
                  className="mt-3 w-full py-2 text-sm rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  {cancelling === order.id
                    ? '취소 중...'
                    : order.talentDeducted !== false
                      ? '대기 항목 취소하고 달란트 환불'
                      : '대기 항목 취소'}
                </button>
              )}
              {hasApproved && (
                <p className="mt-2 text-xs text-gray-500">승인된 항목은 학생이 취소할 수 없습니다. 대기 항목만 취소됩니다.</p>
              )}
              {orderStatus === 'cancelled' && (
                <p className="mt-2 text-xs text-gray-500">
                  {order.cancelledBy === 'admin' ? '관리자가 취소했습니다.' : '학생이 취소했습니다.'}
                </p>
              )}
              {orderStatus === 'partial' && order.cancelledBy && (
                <p className="mt-2 text-xs text-gray-500">
                  일부 항목은 {order.cancelledBy === 'admin' ? '관리자가' : '학생이'} 취소했습니다.
                </p>
              )}
              {order.studentMemo && <p className="mt-2 text-xs text-gray-600 bg-amber-50 p-2 rounded whitespace-pre-wrap">요청사항: {order.studentMemo}</p>}
              {order.adminMemo && <p className="mt-2 text-xs text-gray-500 bg-gray-50 p-2 rounded">관리자 메모: {order.adminMemo}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
