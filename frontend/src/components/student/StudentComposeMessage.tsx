import { useState } from 'react';
import Button from '../common/Button';

interface StudentComposeMessageProps {
  onSend: (title: string, body: string) => Promise<void>;
}

export default function StudentComposeMessage({ onSend }: StudentComposeMessageProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSend = async () => {
    setError('');
    setSuccess('');
    if (!body.trim()) {
      setError('내용을 입력해주세요.');
      return;
    }

    setSending(true);
    try {
      await onSend(title.trim(), body.trim());
      setTitle('');
      setBody('');
      setSuccess('쪽지를 보냈습니다.');
    } catch (err: any) {
      setError(err?.response?.data?.error || '쪽지 발송에 실패했습니다.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="border rounded-lg p-4 mb-4 bg-blue-50/40">
      <h3 className="font-semibold mb-3">관리자에게 쪽지 보내기</h3>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full p-2 border border-gray-300 rounded-lg mb-2 bg-white"
        placeholder="제목 (비우면 학생 쪽지)"
        maxLength={80}
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className="w-full p-2 border border-gray-300 rounded-lg mb-3 min-h-[96px] bg-white"
        placeholder="내용"
        maxLength={2000}
      />
      {error && <p className="text-red-600 text-sm mb-2">{error}</p>}
      {success && <p className="text-green-600 text-sm mb-2">{success}</p>}
      <Button onClick={handleSend} isLoading={sending} className="w-full">
        보내기
      </Button>
    </div>
  );
}
