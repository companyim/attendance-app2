import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShop } from '../../contexts/ShopContext';
import shopApi from '../../services/shopApi';

interface ShopNotice {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

function formatNoticeDate(d: string) {
  return new Date(d).toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ShopLogin() {
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [notices, setNotices] = useState<ShopNotice[]>([]);
  const [noticesLoaded, setNoticesLoaded] = useState(false);
  const [openNoticeId, setOpenNoticeId] = useState<string | null>(null);
  const { login, student } = useShop();
  const navigate = useNavigate();

  useEffect(() => {
    if (student) {
      navigate('/shop');
    }
  }, [student, navigate]);

  useEffect(() => {
    let cancelled = false;
    shopApi
      .get('/shop/notices')
      .then((res) => {
        if (cancelled) return;
        const list: ShopNotice[] = res.data.notices || [];
        setNotices(list);
        setOpenNoticeId(list[0]?.id ?? null);
      })
      .catch(() => {
        if (!cancelled) setNotices([]);
      })
      .finally(() => {
        if (!cancelled) setNoticesLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(name, grade);
      navigate('/shop');
    } catch (err: any) {
      setError(err.response?.data?.error || '로그인에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-white flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-4xl grid gap-6 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] items-start">
        <div className="bg-white rounded-2xl shadow-lg p-8 w-full">
          <div className="text-center mb-6">
            <div className="text-5xl mb-3">🪙</div>
            <h1 className="text-2xl font-bold text-gray-800">은총쇼핑몰</h1>
            <p className="text-gray-500 text-sm mt-1">학년과 이름으로 로그인하세요</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">학년</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-400 focus:border-transparent outline-none transition"
                required
              >
                <option value="">학년 선택</option>
                <option value="유치부">유치부</option>
                <option value="1학년">1학년</option>
                <option value="2학년">2학년</option>
                <option value="첫영성체">첫영성체</option>
                <option value="4학년">4학년</option>
                <option value="5학년">5학년</option>
                <option value="6학년">6학년</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이름</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-400 focus:border-transparent outline-none transition"
                placeholder="홍길동"
                required
              />
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg">{error}</div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white font-medium rounded-xl transition disabled:opacity-50"
            >
              {loading ? '로그인 중...' : '로그인'}
            </button>
          </form>

          <div className="mt-4 text-center">
            <a href="/" className="text-sm text-gray-400 hover:text-gray-600">출석부로 돌아가기</a>
          </div>
        </div>

        <section className="bg-white rounded-2xl shadow-lg p-6 w-full" aria-label="공지사항">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xl">📢</span>
            <h2 className="text-lg font-bold text-gray-800">공지사항</h2>
          </div>
          {!noticesLoaded ? (
            <p className="text-sm text-gray-400">공지를 불러오는 중...</p>
          ) : notices.length === 0 ? (
            <p className="text-sm text-gray-400">등록된 공지사항이 없습니다.</p>
          ) : (
            <ul className="space-y-3">
              {notices.map((notice) => {
                const open = openNoticeId === notice.id;
                return (
                  <li key={notice.id} className="border border-amber-100 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenNoticeId(open ? null : notice.id)}
                      className="w-full text-left px-4 py-3 bg-amber-50 hover:bg-amber-100 transition flex items-start justify-between gap-3"
                    >
                      <span className="font-medium text-gray-800">{notice.title}</span>
                      <span className="text-xs text-gray-400 whitespace-nowrap mt-0.5">
                        {formatNoticeDate(notice.createdAt)}
                      </span>
                    </button>
                    {open && (
                      <div className="px-4 py-3 text-sm text-gray-700 whitespace-pre-wrap border-t border-amber-100">
                        {notice.body}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
