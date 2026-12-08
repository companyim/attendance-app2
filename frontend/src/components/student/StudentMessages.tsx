import { useEffect, useState } from 'react';
import api from '../../services/api';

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

export default function StudentMessages({ studentId }: { studentId: string }) {
  const [messages, setMessages] = useState<StudentMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/messages/student/${studentId}`);
        setMessages(res.data.messages || []);
      } catch (error) {
        console.error('쪽지 로드 실패:', error);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [studentId]);

  const openMessage = async (message: StudentMessage) => {
    setOpenId(message.id);
    if (message.isRead) return;
    try {
      await api.put(`/messages/${message.id}/read-public`, { studentId });
      setMessages((prev) =>
        prev.map((item) => (item.id === message.id ? { ...item, isRead: true } : item))
      );
    } catch (error) {
      console.error('읽음 처리 실패:', error);
    }
  };

  const unreadCount = messages.filter((message) => !message.isRead).length;

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6">
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-xl font-bold">쪽지</h2>
        {unreadCount > 0 && (
          <span className="bg-blue-500 text-white text-xs px-2 py-1 rounded-full">{unreadCount}건 안 읽음</span>
        )}
      </div>
      {loading ? (
        <p className="text-gray-400">불러오는 중...</p>
      ) : messages.length === 0 ? (
        <p className="text-gray-400">받은 쪽지가 없습니다.</p>
      ) : (
        <div className="space-y-2">
          {messages.map((message) => {
            const opened = openId === message.id;
            return (
              <button
                key={message.id}
                type="button"
                onClick={() => openMessage(message)}
                className="w-full text-left p-3 rounded-lg border hover:bg-blue-50"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${message.isRead ? 'bg-gray-100 text-gray-600' : 'bg-blue-100 text-blue-700'}`}>
                    {message.isRead ? '읽음' : '안 읽음'}
                  </span>
                  <span className="text-xs text-gray-400">{formatDate(message.createdAt)}</span>
                </div>
                <div className="font-medium">{message.title}</div>
                {opened ? (
                  <p className="mt-2 text-sm text-gray-600 whitespace-pre-wrap">{message.body}</p>
                ) : (
                  <p className="text-sm text-gray-400 line-clamp-1">{message.body}</p>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
