import { useEffect, useState } from 'react';
import shopApi from '../../services/shopApi';

interface StudentMessage {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

function formatDate(d: string) {
  const date = new Date(d);
  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export default function ShopMessages() {
  const [messages, setMessages] = useState<StudentMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await shopApi.get('/messages/my');
      setMessages(res.data.messages || []);
    } catch (error) {
      console.error('쪽지 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openMessage = async (message: StudentMessage) => {
    setOpenId(message.id);
    if (message.isRead) return;
    try {
      await shopApi.put(`/messages/${message.id}/read`);
      setMessages((prev) =>
        prev.map((item) => (item.id === message.id ? { ...item, isRead: true } : item))
      );
      window.dispatchEvent(new Event('shop-messages-changed'));
    } catch (error) {
      console.error('읽음 처리 실패:', error);
    }
  };

  if (loading) return <div className="text-center py-12 text-gray-500">불러오는 중...</div>;

  if (messages.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-5xl mb-4">✉️</div>
        <p className="text-gray-400">받은 쪽지가 없습니다.</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-lg font-bold mb-4">쪽지함</h2>
      <div className="space-y-3">
        {messages.map((message) => {
          const opened = openId === message.id;
          return (
            <button
              key={message.id}
              type="button"
              onClick={() => openMessage(message)}
              className="w-full text-left bg-white rounded-xl p-4 shadow-sm border"
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${message.isRead ? 'bg-gray-100 text-gray-600' : 'bg-blue-100 text-blue-700'}`}>
                  {message.isRead ? '읽음' : '안 읽음'}
                </span>
                <span className="text-xs text-gray-400">{formatDate(message.createdAt)}</span>
              </div>
              <h3 className={`font-semibold ${message.isRead ? 'text-gray-700' : 'text-gray-900'}`}>{message.title}</h3>
              {opened && (
                <p className="mt-2 text-sm text-gray-600 whitespace-pre-wrap">{message.body}</p>
              )}
              {!opened && (
                <p className="mt-1 text-sm text-gray-400 line-clamp-1">{message.body}</p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
