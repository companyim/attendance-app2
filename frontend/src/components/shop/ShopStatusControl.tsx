import { useState, useEffect } from 'react';
import api from '../../services/api';
import Button from '../common/Button';

export default function ShopStatusControl() {
  const [isOpen, setIsOpen] = useState<boolean | null>(null);
  const [closedMessage, setClosedMessage] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/shop/status')
      .then(res => {
        setIsOpen(res.data.isOpen);
        setClosedMessage(res.data.closedMessage || '');
        setSavedMessage(res.data.closedMessage || '');
      })
      .catch(() => setError('쇼핑몰 상태를 불러오지 못했습니다.'));
  }, []);

  const save = async (payload: { isOpen?: boolean; closedMessage?: string }) => {
    setSaving(true);
    setError('');
    try {
      const res = await api.put('/shop/status', payload);
      setIsOpen(res.data.isOpen);
      setClosedMessage(res.data.closedMessage || '');
      setSavedMessage(res.data.closedMessage || '');
    } catch (err: any) {
      setError(err.response?.data?.error || '쇼핑몰 상태 변경에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  if (isOpen === null) {
    return (
      <div className="bg-white rounded-xl p-4 shadow-md border text-sm text-gray-400">
        {error || '쇼핑몰 상태 확인 중...'}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl p-4 shadow-md border">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-bold flex items-center gap-2">
            은총쇼핑몰
            <span className={`text-xs px-2 py-0.5 rounded-full ${isOpen ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
              {isOpen ? '오픈' : '클로즈'}
            </span>
          </h3>
          <p className="text-sm text-gray-500 mt-1">
            {isOpen ? '학생이 상품을 신청할 수 있습니다.' : '학생에게 닫힘 안내가 보이고 신청이 막힙니다.'}
          </p>
        </div>
        <Button
          variant={isOpen ? 'danger' : 'primary'}
          isLoading={saving}
          onClick={() => save({ isOpen: !isOpen })}
        >
          {isOpen ? '클로즈' : '오픈'}
        </Button>
      </div>

      {!isOpen && (
        <div className="mt-3 pt-3 border-t">
          <label className="block text-sm text-gray-600 mb-1">닫힘 안내 문구 (선택)</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={closedMessage}
              onChange={e => setClosedMessage(e.target.value)}
              placeholder="예: 다음 오픈은 12월 7일 주일입니다."
              className="flex-1 p-2 border rounded-lg text-sm"
            />
            <Button
              variant="secondary"
              isLoading={saving}
              disabled={closedMessage === savedMessage}
              onClick={() => save({ closedMessage })}
            >
              저장
            </Button>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
