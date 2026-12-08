import { useEffect, useState } from 'react';
import api from '../services/api';
import Button from '../components/common/Button';

interface ShopNotice {
  id: string;
  title: string;
  body: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

function formatDate(d: string) {
  const date = new Date(d);
  return date.toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminShopNotices() {
  const [notices, setNotices] = useState<ShopNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchNotices = async () => {
    try {
      const res = await api.get('/shop/notices/admin');
      setNotices(res.data.notices || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setIsPublished(true);
  };

  const startEdit = (notice: ShopNotice) => {
    setEditingId(notice.id);
    setTitle(notice.title);
    setBody(notice.body);
    setIsPublished(notice.isPublished);
    setError('');
    setSuccess('');
  };

  const handleSave = async () => {
    setError('');
    setSuccess('');
    if (!title.trim() || !body.trim()) {
      setError('제목과 내용을 입력해주세요.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/shop/notices/${editingId}`, {
          title: title.trim(),
          body: body.trim(),
          isPublished,
        });
        setSuccess('공지를 수정했습니다.');
      } else {
        await api.post('/shop/notices', {
          title: title.trim(),
          body: body.trim(),
          isPublished,
        });
        setSuccess('공지를 등록했습니다.');
      }
      resetForm();
      fetchNotices();
    } catch (err: any) {
      setError(err.response?.data?.error || '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (notice: ShopNotice) => {
    setProcessing(notice.id);
    try {
      await api.put(`/shop/notices/${notice.id}`, { isPublished: !notice.isPublished });
      fetchNotices();
    } catch (err: any) {
      alert(err.response?.data?.error || '공개 상태 변경에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('이 공지를 삭제할까요?')) return;
    setProcessing(id);
    try {
      await api.delete(`/shop/notices/${id}`);
      if (editingId === id) resetForm();
      fetchNotices();
    } catch (err: any) {
      alert(err.response?.data?.error || '삭제에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="bg-white rounded-lg shadow-sm border p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">{editingId ? '공지 수정' : '공지 등록'}</h2>
          {editingId && (
            <Button variant="secondary" onClick={resetForm}>새로 작성</Button>
          )}
        </div>
        <p className="text-sm text-gray-500 mb-3">공개된 공지는 은총쇼핑몰 로그인 화면에 보입니다.</p>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full p-2 border border-gray-300 rounded-lg mb-2"
          placeholder="제목"
          maxLength={80}
        />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full p-2 border border-gray-300 rounded-lg mb-3 min-h-[140px]"
          placeholder="내용"
          maxLength={2000}
        />
        <label className="flex items-center gap-2 text-sm mb-3">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />
          로그인 화면에 공개
        </label>
        {error && <p className="text-red-600 text-sm mb-2">{error}</p>}
        {success && <p className="text-green-600 text-sm mb-2">{success}</p>}
        <Button onClick={handleSave} isLoading={saving} className="w-full">
          {editingId ? '수정 저장' : '공지 등록'}
        </Button>
      </section>

      <section>
        <h2 className="text-xl font-bold mb-4">공지 목록</h2>
        {loading ? (
          <div className="text-center py-8">로딩 중...</div>
        ) : notices.length === 0 ? (
          <div className="text-center py-8 text-gray-400">등록된 공지가 없습니다.</div>
        ) : (
          <div className="space-y-3">
            {notices.map((notice) => (
              <div key={notice.id} className="bg-white rounded-lg shadow-sm p-4 border">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${notice.isPublished ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>
                        {notice.isPublished ? '공개' : '숨김'}
                      </span>
                      <h3 className="font-semibold">{notice.title}</h3>
                    </div>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{notice.body}</p>
                  </div>
                  <span className="text-xs text-gray-400 whitespace-nowrap">{formatDate(notice.createdAt)}</span>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  <Button variant="secondary" onClick={() => startEdit(notice)}>수정</Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleTogglePublished(notice)}
                    isLoading={processing === notice.id}
                  >
                    {notice.isPublished ? '숨기기' : '공개하기'}
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => handleDelete(notice.id)}
                    isLoading={processing === notice.id}
                  >
                    삭제
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
