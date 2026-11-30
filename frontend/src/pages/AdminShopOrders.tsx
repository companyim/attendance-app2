import { useState, useEffect } from 'react';
import api from '../services/api';
import Button from '../components/common/Button';

interface OrderItem {
  id: string;
  quantity: number;
  priceAtOrder: number;
  product: { name: string };
}

interface Order {
  id: string;
  status: string;
  totalTalent: number;
  studentMemo: string | null;
  adminMemo: string | null;
  createdAt: string;
  student: { name: string; baptismName: string | null; grade: string; talent: number };
  items: OrderItem[];
}

const STATUS_FILTER = [
  { value: '', label: '전체' },
  { value: 'pending', label: '대기중' },
  { value: 'approved', label: '승인' },
  { value: 'rejected', label: '거절' },
];

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

const STATUS_LABEL: Record<string, string> = {
  pending: '대기중',
  approved: '승인',
  rejected: '거절',
};

export default function AdminShopOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [processing, setProcessing] = useState<string | null>(null);

  const fetchOrders = async () => {
    try {
      const params = filter ? `?status=${filter}` : '';
      const res = await api.get(`/shop/orders${params}`);
      setOrders(res.data.orders);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOrders(); }, [filter]);

  const handleApprove = async (id: string) => {
    if (!confirm('이 신청을 승인하시겠습니까? 학생의 달란트가 차감됩니다.')) return;
    setProcessing(id);
    try {
      await api.put(`/shop/orders/${id}/approve`);
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.error || '승인 처리에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (id: string) => {
    const memo = prompt('거절 사유를 입력하세요 (선택)');
    setProcessing(id);
    try {
      await api.put(`/shop/orders/${id}/reject`, { adminMemo: memo });
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.error || '거절 처리에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const formatDate = (d: string) => {
    const date = new Date(d);
    return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  };

  const formatFullDate = (d: string) => {
    const date = new Date(d);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=1000,height=760');
    if (!win) {
      alert('팝업이 차단되어 인쇄 창을 열 수 없습니다. 팝업 허용 후 다시 시도해주세요.');
      return;
    }

    const filterLabel = STATUS_FILTER.find(f => f.value === filter)?.label || '전체';
    const totalTalent = orders.reduce((sum, o) => sum + o.totalTalent, 0);
    const countBy = (status: string) => orders.filter(o => o.status === status).length;

    const rows = orders.map((order, index) => {
      const items = order.items
        .map(i => `${escapeHtml(i.product.name)} x${i.quantity}`)
        .join('<br />');
      const studentName = order.student.baptismName
        ? `${order.student.name} (${order.student.baptismName})`
        : order.student.name;

      return `
        <tr>
          <td class="center">${index + 1}</td>
          <td>${formatFullDate(order.createdAt)}</td>
          <td>${escapeHtml(order.student.grade)}</td>
          <td>${escapeHtml(studentName)}</td>
          <td>${items}</td>
          <td class="right">${order.totalTalent}</td>
          <td class="center">${STATUS_LABEL[order.status] || order.status}</td>
          <td class="memo">${order.studentMemo ? escapeHtml(order.studentMemo).replace(/\n/g, '<br />') : ''}</td>
          <td class="memo">${order.adminMemo ? escapeHtml(order.adminMemo) : ''}</td>
          <td class="check"></td>
        </tr>`;
    }).join('');

    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>은총쇼핑몰 상품 신청 현황</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Malgun Gothic', sans-serif; margin: 24px; color: #111; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #555; margin-bottom: 12px; }
    .summary { font-size: 13px; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #999; padding: 6px 8px; vertical-align: top; }
    th { background: #f1f1f1; text-align: left; }
    .center { text-align: center; }
    .right { text-align: right; }
    .memo { width: 16%; }
    .check { width: 60px; }
    .empty { text-align: center; padding: 32px; color: #777; }
    @page { size: A4 landscape; }
    @media print { body { margin: 10mm; } }
  </style>
  <script>window.onload = function () { window.print(); };</script>
</head>
<body>
  <h1>은총쇼핑몰 상품 신청 현황</h1>
  <div class="meta">출력일시 ${formatFullDate(new Date().toISOString())} · 조회 조건 ${escapeHtml(filterLabel)}</div>
  <div class="summary">
    총 ${orders.length}건 (대기중 ${countBy('pending')} · 승인 ${countBy('approved')} · 거절 ${countBy('rejected')}) · 달란트 합계 ${totalTalent}
  </div>
  ${orders.length === 0 ? '<div class="empty">신청 내역이 없습니다.</div>' : `
  <table>
    <thead>
      <tr>
        <th class="center">번호</th>
        <th>신청일시</th>
        <th>학년</th>
        <th>이름</th>
        <th>신청 상품</th>
        <th class="right">달란트</th>
        <th class="center">상태</th>
        <th class="memo">요청사항</th>
        <th class="memo">관리자 메모</th>
        <th class="center">수령확인</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`}
</body>
</html>`;

    win.document.write(html);
    win.document.close();
    win.focus();
  };

  const pendingCount = orders.filter(o => o.status === 'pending').length;

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-bold">신청 관리</h2>
          {pendingCount > 0 && (
            <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full">{pendingCount}건 대기</span>
          )}
        </div>
        <Button variant="secondary" onClick={handlePrint} disabled={loading}>
          인쇄
        </Button>
      </div>

      <div className="flex gap-2 mb-4">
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
          {orders.map(order => (
            <div key={order.id} className="bg-white rounded-lg shadow-sm p-4 border">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_STYLE[order.status]}`}>
                    {STATUS_LABEL[order.status]}
                  </span>
                  <span className="font-medium">{order.student.name}</span>
                  {order.student.baptismName && <span className="text-gray-400 text-sm">({order.student.baptismName})</span>}
                  <span className="text-gray-400 text-xs">{order.student.grade}</span>
                  <span className="text-amber-600 text-xs">보유 {order.student.talent}🪙</span>
                </div>
                <span className="text-xs text-gray-400">{formatDate(order.createdAt)}</span>
              </div>

              <div className="space-y-1 mb-3">
                {order.items.map(item => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span>{item.product.name} x{item.quantity}</span>
                    <span className="text-amber-600">{item.priceAtOrder * item.quantity}🪙</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-3 border-t">
                <span className="font-bold text-amber-600">합계 {order.totalTalent}🪙</span>
                {order.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button onClick={() => handleApprove(order.id)} isLoading={processing === order.id} disabled={order.student.talent < order.totalTalent}>
                      {order.student.talent < order.totalTalent ? '달란트 부족' : '승인'}
                    </Button>
                    <Button variant="danger" onClick={() => handleReject(order.id)} isLoading={processing === order.id}>거절</Button>
                  </div>
                )}
              </div>

              {order.studentMemo && (
                <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 p-2 rounded whitespace-pre-wrap">
                  요청사항: {order.studentMemo}
                </p>
              )}
              {order.adminMemo && <p className="mt-2 text-xs text-gray-500 bg-gray-50 p-2 rounded">메모: {order.adminMemo}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
