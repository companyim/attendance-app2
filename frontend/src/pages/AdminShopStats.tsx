import { useEffect, useState } from 'react';
import api from '../services/api';
import { useDepartments } from '../hooks/useDepartments';
import Button from '../components/common/Button';

export default function AdminShopStats() {
  const [talentStats, setTalentStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [exportingTalent, setExportingTalent] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const { departments } = useDepartments();

  useEffect(() => {
    async function loadTalentStats() {
      setLoading(true);
      try {
        const params: Record<string, string> = {};
        if (selectedGrade) params.grade = selectedGrade;
        if (selectedDepartment) params.departmentId = selectedDepartment;
        const talentRes = await api.get('/statistics/talent', { params });
        setTalentStats(talentRes.data);
      } catch (error) {
        console.error('달란트 통계 로드 실패:', error);
      } finally {
        setLoading(false);
      }
    }

    loadTalentStats();
  }, [selectedGrade, selectedDepartment]);

  const handleExportTalentExcel = async () => {
    setExportingTalent(true);
    try {
      const params: Record<string, string> = {};
      if (selectedGrade) params.grade = selectedGrade;
      if (selectedDepartment) params.departmentId = selectedDepartment;

      const response = await api.get('/statistics/talent-export-excel', {
        params,
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `달란트상점_학생별내역_${new Date().toISOString().split('T')[0]}.xlsx`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('달란트 엑셀 내보내기 실패:', error);
      alert('달란트 엑셀 내보내기에 실패했습니다.');
    } finally {
      setExportingTalent(false);
    }
  };

  if (loading) {
    return <div className="p-4">달란트 통계 로딩 중...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-md p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block mb-2 font-medium">학년별 필터</label>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg"
            >
              <option value="">전체</option>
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
            <label className="block mb-2 font-medium">부서별 필터</label>
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg"
            >
              <option value="">전체</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
          <div>
            <h2 className="text-xl font-bold">달란트 상점 통계</h2>
            <p className="text-sm text-gray-500 mt-1">
              학생별 현재 달란트, 사용한 달란트 내역, 남은 달란트 내역을 엑셀로 받습니다. 출석부 엑셀보내기와는 다른 파일입니다.
            </p>
          </div>
          <Button onClick={handleExportTalentExcel} isLoading={exportingTalent} variant="primary">
            달란트 내역 엑셀 다운로드
          </Button>
        </div>
        {talentStats ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-amber-50 rounded-lg">
              <div className="text-2xl font-bold text-amber-700">{talentStats.studentCount}</div>
              <div className="text-gray-600">학생 수</div>
            </div>
            <div className="text-center p-4 bg-yellow-50 rounded-lg">
              <div className="text-2xl font-bold text-yellow-700">{talentStats.totalTalent}</div>
              <div className="text-gray-600">현재 달란트 합계</div>
            </div>
            <div className="text-center p-4 bg-red-50 rounded-lg">
              <div className="text-2xl font-bold text-red-600">{talentStats.totalUsedTalent ?? 0}</div>
              <div className="text-gray-600">사용한 달란트 합계</div>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-700">
                {talentStats.totalRemainingTalent ?? talentStats.totalTalent}
              </div>
              <div className="text-gray-600">남은 달란트 합계</div>
            </div>
          </div>
        ) : (
          <p className="text-gray-500 text-center py-8">달란트 통계가 없습니다.</p>
        )}
      </div>

      {talentStats?.students?.length > 0 && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-bold mb-4">학생별 달란트</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-amber-50">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">이름</th>
                  <th className="px-3 py-2 text-left font-medium">학년</th>
                  <th className="px-3 py-2 text-right font-medium">현재 달란트</th>
                  <th className="px-3 py-2 text-right font-medium">사용한 달란트</th>
                  <th className="px-3 py-2 text-right font-medium">남은 달란트</th>
                </tr>
              </thead>
              <tbody>
                {talentStats.students.map((student: any) => (
                  <tr key={student.id} className="border-t hover:bg-gray-50">
                    <td className="px-3 py-2">
                      {student.name}
                      {student.baptismName ? ` (${student.baptismName})` : ''}
                    </td>
                    <td className="px-3 py-2">{student.grade}</td>
                    <td className="px-3 py-2 text-right font-medium">{student.currentTalent}</td>
                    <td className="px-3 py-2 text-right text-red-600">{student.usedTalent}</td>
                    <td className="px-3 py-2 text-right text-green-700">{student.remainingTalent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
