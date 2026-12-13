import { useState, useEffect } from 'react';
import api from '../services/api';
import Button from '../components/common/Button';
import { displayOrderStatus, filterOrdersByDisplayStatus, itemStatusValue } from '../utils/orderStatus';

interface OrderItem {
  id: string;
  quantity: number;
  priceAtOrder: number;
  status?: string;
  adminMemo?: string | null;
  product: { name: string };
}

interface Order {
  id: string;
  status: string;
  totalTalent: number;
  talentDeducted?: boolean;
  studentMemo: string | null;
  adminMemo: string | null;
  cancelledBy: string | null;
  cancelledAt: string | null;
  createdAt: string;
  student: { name: string; baptismName: string | null; grade: string; talent: number };
  items: OrderItem[];
}

const STATUS_FILTER = [
  { value: '', label: '전체' },
  { value: 'pending', label: '대기중' },
  { value: 'approved', label: '승인' },
  { value: 'partial', label: '부분 승인' },
  { value: 'rejected', label: '거절' },
  { value: 'cancelled', label: '취소됨' },
];

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  partial: 'bg-teal-100 text-teal-700',
  rejected: 'bg-red-100 text-red-700',
  cancelled: 'bg-gray-100 text-gray-600',
};

const STATUS_LABEL: Record<string, string> = {
  pending: '대기중',
  approved: '승인',
  partial: '부분 승인',
  rejected: '거절',
  cancelled: '취소',
};

const CANCELLED_BY_LABEL: Record<string, string> = {
  student: '학생 취소',
  admin: '관리자 취소',
};

function itemStatus(item: OrderItem) {
  return itemStatusValue(item);
}

function refundableTalent(order: Order) {
  return order.items
    .filter((item) => {
      const status = itemStatus(item);
      return status === 'pending' || status === 'approved';
    })
    .reduce((sum, item) => sum + item.priceAtOrder * item.quantity, 0);
}

export default function AdminShopOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [processing, setProcessing] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const fetchOrders = async () => {
    try {
      const res = await api.get('/shop/orders');
      setOrders(filterOrdersByDisplayStatus(res.data.orders || [], filter || null));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOrders(); }, [filter]);

  const handleApproveItem = async (order: Order, item: OrderItem) => {
    if (!confirm(`'${item.product.name}' 항목을 승인할까요? 이 항목 달란트는 그대로 차감됩니다.`)) return;
    const key = `${order.id}:${item.id}`;
    setProcessing(key);
    try {
      const res = await api.put(`/shop/orders/${order.id}/items/${item.id}/approve`);
      alert(res.data.message || '항목이 승인되었습니다.');
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.error || '승인 처리에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const handleRejectItem = async (order: Order, item: OrderItem) => {
    const refund = item.priceAtOrder * item.quantity;
    if (!confirm(`'${item.product.name}' 항목을 거절할까요? ${refund} 달란트가 환불됩니다. 다른 항목은 그대로 둡니다.`)) return;
    const memo = prompt('거절 사유를 입력하세요 (선택)');
    const key = `${order.id}:${item.id}`;
    setProcessing(key);
    try {
      const res = await api.put(`/shop/orders/${order.id}/items/${item.id}/reject`, { adminMemo: memo });
      alert(res.data.message || '항목이 거절되었습니다.');
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.error || '거절 처리에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const handleCancelItem = async (order: Order, item: OrderItem) => {
    const refund = item.priceAtOrder * item.quantity;
    const kind = itemStatus(item) === 'approved' ? '승인' : '대기';
    if (!confirm(`'${item.product.name}' ${kind} 항목을 취소할까요? ${refund} 달란트가 환불됩니다.`)) return;
    const memo = prompt('취소 메모를 입력하세요 (선택)') || undefined;
    const key = `${order.id}:${item.id}`;
    setProcessing(key);
    try {
      const res = await api.put(`/shop/orders/${order.id}/items/${item.id}/cancel`, { adminMemo: memo });
      alert(res.data.message || '항목이 취소되었습니다.');
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.error || '취소 처리에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const handleCancel = async (order: Order) => {
    const refund = refundableTalent(order);
    const refundHint = refund > 0 && order.talentDeducted !== false
      ? `\n대기·승인 항목 ${refund} 달란트가 환불됩니다.`
      : '\n대기·승인 항목이 취소됩니다.';
    if (!confirm(`${order.student.name} 학생의 대기·승인 항목을 취소할까요?${refundHint}`)) return;
    const memo = prompt('취소 메모를 입력하세요 (선택)') || undefined;
    setProcessing(order.id);
    try {
      const res = await api.put(`/shop/orders/${order.id}/cancel-admin`, { adminMemo: memo });
      alert(res.data.message || '항목이 취소되었습니다.');
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.error || '취소 처리에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const formatDate = (d: string) => {
    const date = new Date(d);
    return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const params = filter ? `?status=${filter}` : '';
      const response = await api.get(`/shop/orders/export-excel${params}`, {
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `은총쇼핑몰_신청현황_${new Date().toISOString().split('T')[0]}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('엑셀 내보내기 실패:', error);
      alert('엑셀 내보내기에 실패했습니다.');
    } finally {
      setExporting(false);
    }
  };

  const pendingCount = orders.filter((order) =>
    order.items.some((item) => itemStatus(item) === 'pending'),
  ).length;
  const pendingItemCount = orders.reduce(
    (sum, order) => sum + order.items.filter((item) => itemStatus(item) === 'pending').length,
    0,
  );

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-bold">신청 관리</h2>
          {pendingCount > 0 && (
            <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full">
              {pendingCount}건 대기 · {pendingItemCount}항목
            </span>
          )}
        </div>
        <Button variant="secondary" onClick={handleExportExcel} isLoading={exporting} disabled={loading}>
          엑셀 다운로드
        </Button>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {STATUS_FILTER.map(f => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`px-3 py-1.5 rounded-full text-sm ${filter === f.value ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-8">로딩 중...</div>
      ) : orders.length === 0 ? (
        <div className="text-center py-8 text-gray-400">신청 내역이 없습니다.</div>
      ) : (
        <div className="space-y-3">
          {orders.map(order => {
            const orderStatus = displayOrderStatus(order);
            const hasPending = order.items.some((item) => itemStatus(item) === 'pending');
            const hasApproved = order.items.some((item) => itemStatus(item) === 'approved');
            return (
            <div key={order.id} className="bg-white rounded-lg shadow-sm p-4 border">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_STYLE[orderStatus] || STATUS_STYLE.pending}`}>
                    {STATUS_LABEL[orderStatus] || orderStatus}
                  </span>
                  <span className="font-medium">{order.student.name}</span>
                  {order.student.baptismName && <span className="text-gray-400 text-sm">({order.student.baptismName})</span>}
                  <span className="text-gray-400 text-xs">{order.student.grade}</span>
                  <span className="text-amber-600 text-xs">보유 {order.student.talent}🪙</span>
                </div>
                <span className="text-xs text-gray-400">{formatDate(order.createdAt)}</span>
              </div>

              <div className="space-y-2 mb-3">
                {order.items.map(item => {
                  const status = itemStatus(item);
                  const busy = processing === `${order.id}:${item.id}`;
                  return (
                    <div key={item.id} className="flex items-center justify-between gap-2 text-sm flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0 ${STATUS_STYLE[status] || STATUS_STYLE.pending}`}>
                          {STATUS_LABEL[status] || status}
                        </span>
                        <span className="truncate">{item.product.name} x{item.quantity}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-amber-600">{item.priceAtOrder * item.quantity}🪙</span>
                        {status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApproveItem(order, item)}
                              disabled={processing !== null}
                              className="px-2 py-1 text-xs rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                              {busy ? '처리 중...' : '승인'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectItem(order, item)}
                              disabled={processing !== null}
                              className="px-2 py-1 text-xs rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              거절
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelItem(order, item)}
                              disabled={processing !== null}
                              className="px-2 py-1 text-xs rounded border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                              취소
                            </button>
                          </>
                        )}
                        {status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleCancelItem(order, item)}
                            disabled={processing !== null}
                            className="px-2 py-1 text-xs rounded border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {busy ? '처리 중...' : '취소(환불)'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-3 border-t">
                <span className="font-bold text-amber-600">합계 {order.totalTalent}🪙</span>
                <div className="flex gap-2">
                  {(hasPending || hasApproved) && (
                    <Button
                      variant="secondary"
                      onClick={() => handleCancel(order)}
                      isLoading={processing === order.id}
                      disabled={processing !== null}
                    >
                      {order.talentDeducted !== false ? '대기·승인 취소(환불)' : '대기·승인 취소'}
                    </Button>
                  )}
                </div>
              </div>
              {(hasPending || hasApproved) && (
                <p className="mt-2 text-xs text-gray-500">관리자는 승인 항목도 취소하면 달란트가 환불됩니다. 학생은 대기 항목만 취소할 수 있습니다.</p>
              )}
              {orderStatus === 'cancelled' && order.cancelledBy && (
                <p className="mt-2 text-xs text-gray-500">{CANCELLED_BY_LABEL[order.cancelledBy] || '취소됨'}</p>
              )}
              {orderStatus === 'partial' && order.cancelledBy && (
                <p className="mt-2 text-xs text-gray-500">
                  일부 항목은 {order.cancelledBy === 'admin' ? '관리자가' : '학생이'} 취소했습니다.
                </p>
              )}

              {order.studentMemo && (
                <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 p-2 rounded whitespace-pre-wrap">
                  요청사항: {order.studentMemo}
                </p>
              )}
              {order.adminMemo && <p className="mt-2 text-xs text-gray-500 bg-gray-50 p-2 rounded">메모: {order.adminMemo}</p>}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
