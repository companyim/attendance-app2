import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import Button from '../components/common/Button';

interface MessageStudent {
  id: string;
  name: string;
  baptismName: string | null;
  grade: string;
}

interface AdminMessage {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  direction?: string;
  student?: MessageStudent;
}

interface StudentOption {
  id: string;
  name: string;
  baptismName?: string;
  grade: string;
}

const GRADES = ['유치부', '1학년', '2학년', '첫영성체', '4학년', '5학년', '6학년'];

const READ_FILTER = [
  { value: '', label: '전체' },
  { value: 'false', label: '안 읽음' },
  { value: 'true', label: '읽음' },
];

function formatDate(d: string) {
  const date = new Date(d);
  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export default function AdminMessages() {
  const [tab, setTab] = useState<'inbox' | 'outbox'>('inbox');
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [inboxUnread, setInboxUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [processing, setProcessing] = useState<string | null>(null);

  const [students, setStudents] = useState<StudentOption[]>([]);
  const [composeGrade, setComposeGrade] = useState('');
  const [composeSearch, setComposeSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [sendSuccess, setSendSuccess] = useState('');

  const fetchMessages = async () => {
    try {
      const params = new URLSearchParams();
      params.set('direction', tab === 'inbox' ? 'student_to_admin' : 'admin_to_student');
      if (filter) params.set('isRead', filter);
      if (gradeFilter) params.set('grade', gradeFilter);
      const res = await api.get(`/messages?${params.toString()}`);
      setMessages(res.data.messages || []);
      setUnreadCount(res.data.unreadCount || 0);
      if (tab === 'inbox') {
        setInboxUnread(res.data.unreadCount || 0);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchInboxUnread = async () => {
    try {
      const res = await api.get('/messages?direction=student_to_admin&isRead=false');
      setInboxUnread(res.data.unreadCount || 0);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchMessages();
  }, [filter, gradeFilter, tab]);

  useEffect(() => {
    fetchInboxUnread();
  }, []);

  useEffect(() => {
    async function loadStudents() {
      try {
        const res = await api.get('/students?limit=1000');
        setStudents(res.data.students || []);
      } catch (error) {
        console.error(error);
      }
    }
    loadStudents();
  }, []);

  const visibleStudents = useMemo(() => {
    const keyword = composeSearch.trim();
    return students.filter((student) => {
      if (composeGrade && student.grade !== composeGrade) return false;
      if (!keyword) return true;
      return (
        student.name.includes(keyword) ||
        (student.baptismName || '').includes(keyword)
      );
    });
  }, [students, composeGrade, composeSearch]);

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      visibleStudents.forEach((student) => next.add(student.id));
      return next;
    });
  };

  const clearSelected = () => setSelectedIds(new Set());

  const handleSend = async () => {
    setSendError('');
    setSendSuccess('');
    if (!title.trim() || !body.trim()) {
      setSendError('제목과 내용을 입력해주세요.');
      return;
    }
    if (selectedIds.size === 0) {
      setSendError('쪽지를 받을 학생을 선택해주세요.');
      return;
    }

    setSending(true);
    try {
      const res = await api.post('/messages', {
        title: title.trim(),
        body: body.trim(),
        studentIds: Array.from(selectedIds),
      });
      setSendSuccess(res.data.message);
      setTitle('');
      setBody('');
      setSelectedIds(new Set());
      fetchMessages();
    } catch (err: any) {
      setSendError(err.response?.data?.error || '쪽지 발송에 실패했습니다.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleRead = async (message: AdminMessage) => {
    setProcessing(message.id);
    try {
      await api.put(`/messages/${message.id}/read-admin`, { isRead: !message.isRead });
      await fetchMessages();
      await fetchInboxUnread();
      window.dispatchEvent(new Event('admin-messages-changed'));
    } catch (err: any) {
      alert(err.response?.data?.error || '읽음 상태 변경에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('이 쪽지를 삭제할까요?')) return;
    setProcessing(id);
    try {
      await api.delete(`/messages/${id}`);
      await fetchMessages();
      await fetchInboxUnread();
      window.dispatchEvent(new Event('admin-messages-changed'));
    } catch (err: any) {
      alert(err.response?.data?.error || '삭제에 실패했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const listTitle = tab === 'inbox' ? '받은 쪽지' : '보낸 쪽지';
  const emptyText = tab === 'inbox' ? '받은 쪽지가 없습니다.' : '보낸 쪽지가 없습니다.';

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          type="button"
          onClick={() => setTab('inbox')}
          className={`px-4 py-2 rounded-lg font-medium ${tab === 'inbox' ? 'bg-blue-600 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
        >
          수신함
          {inboxUnread > 0 && (
            <span className="ml-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{inboxUnread}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab('outbox')}
          className={`px-4 py-2 rounded-lg font-medium ${tab === 'outbox' ? 'bg-blue-600 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
        >
          발송
        </button>
      </div>

      <div className={`grid gap-6 ${tab === 'outbox' ? 'lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]' : ''}`}>
        {tab === 'outbox' && (
          <section className="bg-white rounded-lg shadow-sm border p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold">쪽지 보내기</h2>
                <span className="text-xs text-gray-500">선택 {selectedIds.size}명</span>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 mb-3">
              <select
                value={composeGrade}
                onChange={(e) => setComposeGrade(e.target.value)}
                className="p-2 border border-gray-300 rounded-lg"
              >
                <option value="">학년 전체</option>
                {GRADES.map((grade) => (
                  <option key={grade} value={grade}>{grade}</option>
                ))}
              </select>
              <input
                value={composeSearch}
                onChange={(e) => setComposeSearch(e.target.value)}
                className="p-2 border border-gray-300 rounded-lg"
                placeholder="이름/세례명 검색"
              />
            </div>

            <div className="flex flex-wrap gap-2 mb-3">
              <Button variant="secondary" onClick={selectVisible}>보이는 학생 선택</Button>
              <Button variant="secondary" onClick={clearSelected}>선택 해제</Button>
            </div>

            <div className="max-h-56 overflow-y-auto border rounded-lg mb-4">
              {visibleStudents.length === 0 ? (
                <p className="text-sm text-gray-400 p-3">학생이 없습니다.</p>
              ) : (
                visibleStudents.map((student) => (
                  <label key={student.id} className="flex items-center gap-2 px-3 py-2 border-b last:border-b-0 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(student.id)}
                      onChange={() => toggleStudent(student.id)}
                    />
                    <span className="font-medium">{student.name}</span>
                    {student.baptismName && <span className="text-gray-400">({student.baptismName})</span>}
                    <span className="text-gray-400 ml-auto">{student.grade}</span>
                  </label>
                ))
              )}
            </div>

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
              className="w-full p-2 border border-gray-300 rounded-lg mb-3 min-h-[120px]"
              placeholder="내용"
              maxLength={2000}
            />
            {sendError && <p className="text-red-600 text-sm mb-2">{sendError}</p>}
            {sendSuccess && <p className="text-green-600 text-sm mb-2">{sendSuccess}</p>}
            <Button onClick={handleSend} isLoading={sending} className="w-full">쪽지 보내기</Button>
          </section>
        )}

        <section>
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-xl font-bold">{listTitle}</h2>
            {unreadCount > 0 && (
              <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full">{unreadCount}건 안 읽음</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {READ_FILTER.map((item) => (
              <button
                key={item.value}
                onClick={() => setFilter(item.value)}
                className={`px-3 py-1.5 rounded-full text-sm ${filter === item.value ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {item.label}
              </button>
            ))}
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-full text-sm bg-gray-100"
            >
              <option value="">학년 전체</option>
              {GRADES.map((grade) => (
                <option key={grade} value={grade}>{grade}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="text-center py-8">로딩 중...</div>
          ) : messages.length === 0 ? (
            <div className="text-center py-8 text-gray-400">{emptyText}</div>
          ) : (
            <div className="space-y-3">
              {messages.map((message) => (
                <div key={message.id} className={`bg-white rounded-lg shadow-sm p-4 border ${tab === 'inbox' && !message.isRead ? 'border-blue-200' : ''}`}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${message.isRead ? 'bg-gray-100 text-gray-600' : 'bg-blue-100 text-blue-700'}`}>
                          {message.isRead ? '읽음' : '안 읽음'}
                        </span>
                        {tab === 'inbox' && <span className="text-xs text-gray-400">보낸 사람</span>}
                        <span className="font-medium">{message.student?.name}</span>
                        {message.student?.baptismName && (
                          <span className="text-gray-400 text-sm">({message.student.baptismName})</span>
                        )}
                        <span className="text-gray-400 text-xs">{message.student?.grade}</span>
                      </div>
                      <h3 className="font-semibold">{message.title}</h3>
                    </div>
                    <span className="text-xs text-gray-400 whitespace-nowrap">{formatDate(message.createdAt)}</span>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap mb-3">{message.body}</p>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => handleToggleRead(message)}
                      isLoading={processing === message.id}
                    >
                      {message.isRead ? '안 읽음으로' : '읽음으로'}
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => handleDelete(message.id)}
                      isLoading={processing === message.id}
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
    </div>
  );
}
