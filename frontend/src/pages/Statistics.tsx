import { useState, useEffect } from 'react';
import api from '../services/api';
import { useDepartments } from '../hooks/useDepartments';
import Button from '../components/common/Button';

interface DateGradeData {
  date: string;
  grades: { grade: string; rate: number; present: number; total: number }[];
}

interface DateDepartmentData {
  date: string;
  departments: { departmentId: string; departmentName: string; rate: number; present: number; total: number }[];
}

interface DateDoctrineMassData {
  date: string;
  doctrine: { grades: { grade: string; rate: number; present: number; total: number }[] };
  mass: { grades: { grade: string; rate: number; present: number; total: number }[] };
}

export default function Statistics() {
  const [overview, setOverview] = useState<any>(null);
  const [gradesComparison, setGradesComparison] = useState<any>(null);
  const [departmentsComparison, setDepartmentsComparison] = useState<any>(null);
  const [talentStats, setTalentStats] = useState<any>(null);
  const [dateGradeComparison, setDateGradeComparison] = useState<DateGradeData[]>([]);
  const [dateDoctrineMassComparison, setDateDoctrineMassComparison] = useState<DateDoctrineMassData[]>([]);
  const [dateDepartmentComparison, setDateDepartmentComparison] = useState<DateDepartmentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportingTalent, setExportingTalent] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'overview' | 'dateGrade' | 'dateDoctrineMass' | 'dateDepartment' | 'talentShop'>('overview');

  const { departments } = useDepartments();

  useEffect(() => {
    loadStatistics();
  }, [selectedGrade, selectedDepartment]);

  const loadStatistics = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (selectedGrade) params.grade = selectedGrade;
      if (selectedDepartment) params.departmentId = selectedDepartment;

      const [overviewRes, gradesRes, deptRes, talentRes, dateGradeRes, dateDoctrineMassRes, dateDeptRes] = await Promise.all([
        api.get('/statistics/overview', { params }),
        api.get('/statistics/grades'),
        api.get('/statistics/departments'),
        api.get('/statistics/talent', { params }),
        api.get('/statistics/date-grade-comparison'),
        api.get('/statistics/date-doctrine-mass-comparison'),
        api.get('/statistics/date-department-comparison'),
      ]);

      setOverview(overviewRes.data);
      setGradesComparison(gradesRes.data.comparison);
      setDepartmentsComparison(deptRes.data.comparison);
      setTalentStats(talentRes.data);
      setDateGradeComparison(dateGradeRes.data.comparison || []);
      setDateDoctrineMassComparison(dateDoctrineMassRes.data.comparison || []);
      setDateDepartmentComparison(dateDeptRes.data.comparison || []);
    } catch (error) {
      console.error('통계 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const downloadBlob = (data: Blob, filename: string) => {
    const url = window.URL.createObjectURL(new Blob([data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const response = await api.get('/statistics/export-excel', {
        responseType: 'blob',
      });
      downloadBlob(response.data, `출석부_데이터_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (error) {
      console.error('엑셀 내보내기 실패:', error);
      alert('엑셀 내보내기에 실패했습니다.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportTalentExcel = async () => {
    setExportingTalent(true);
    try {
      const params: any = {};
      if (selectedGrade) params.grade = selectedGrade;
      if (selectedDepartment) params.departmentId = selectedDepartment;

      const response = await api.get('/statistics/talent-export-excel', {
        params,
        responseType: 'blob',
      });
      downloadBlob(response.data, `달란트상점_학생별내역_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (error) {
      console.error('달란트 엑셀 내보내기 실패:', error);
      alert('달란트 엑셀 내보내기에 실패했습니다.');
    } finally {
      setExportingTalent(false);
    }
  };

  const getAttendanceColor = (rate: number) => {
    if (rate >= 80) return 'bg-green-500';
    if (rate >= 60) return 'bg-yellow-500';
    if (rate >= 40) return 'bg-orange-500';
    return 'bg-red-500';
  };

  if (loading) {
    return <div className="p-4">통계 로딩 중...</div>;
  }

  return (
    <div className="p-4 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">통계 대시보드</h1>
        <Button onClick={handleExportExcel} isLoading={exporting} variant="secondary">
          출석부 엑셀 보내기
        </Button>
      </div>

      {/* 탭 네비게이션 */}
      <div className="flex gap-2 border-b pb-2 flex-wrap">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-t-lg font-medium ${
            activeTab === 'overview'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 hover:bg-gray-200'
          }`}
        >
          전체 현황
        </button>
        <button
          onClick={() => setActiveTab('dateGrade')}
          className={`px-4 py-2 rounded-t-lg font-medium ${
            activeTab === 'dateGrade'
              ? 'bg-green-600 text-white'
              : 'bg-gray-100 hover:bg-gray-200'
          }`}
        >
          날짜별 학년 비교
        </button>
        <button
          onClick={() => setActiveTab('dateDoctrineMass')}
          className={`px-4 py-2 rounded-t-lg font-medium ${
            activeTab === 'dateDoctrineMass'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 hover:bg-gray-200'
          }`}
        >
          날짜별 교리·미사
        </button>
        <button
          onClick={() => setActiveTab('dateDepartment')}
          className={`px-4 py-2 rounded-t-lg font-medium ${
            activeTab === 'dateDepartment'
              ? 'bg-purple-600 text-white'
              : 'bg-gray-100 hover:bg-gray-200'
          }`}
        >
          날짜별 부서 출석
        </button>
        <button
          onClick={() => setActiveTab('talentShop')}
          className={`px-4 py-2 rounded-t-lg font-medium ${
            activeTab === 'talentShop'
              ? 'bg-amber-600 text-white'
              : 'bg-gray-100 hover:bg-gray-200'
          }`}
        >
          달란트 상점
        </button>
      </div>

      {(activeTab === 'overview' || activeTab === 'talentShop') && (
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
      )}

      {/* 전체 현황 탭 */}
      {activeTab === 'overview' && (
        <>
          {/* 전체 현황 */}
          {overview && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-bold mb-4">전체 현황</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{overview.studentCount}</div>
                  <div className="text-gray-600">학생 수</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{overview.attendanceCount}</div>
                  <div className="text-gray-600">출석 기록</div>
                </div>
                <div className="text-center p-4 bg-sky-50 rounded-lg">
                  <div className="text-2xl font-bold text-sky-700">
                    {(overview.doctrineAttendanceRate ?? 0).toFixed(1)}%
                  </div>
                  <div className="text-gray-600">전체 학생 교리출석률</div>
                  <div className="text-xs text-gray-500 mt-1">
                    출석 {overview.doctrinePresentCount ?? 0} / {overview.doctrineAttendanceCount ?? 0}
                    {typeof overview.doctrineAbsentCount === 'number' ? ` · 결석 ${overview.doctrineAbsentCount}` : ''}
                  </div>
                </div>
                <div className="text-center p-4 bg-orange-50 rounded-lg">
                  <div className="text-2xl font-bold text-orange-600">
                    {(overview.massAttendanceRate ?? 0).toFixed(1)}%
                  </div>
                  <div className="text-gray-600">전체 학생 미사출석률</div>
                  <div className="text-xs text-gray-500 mt-1">
                    출석 {overview.massPresentCount ?? 0} / {overview.massAttendanceCount ?? 0}
                    {typeof overview.massAbsentCount === 'number' ? ` · 결석 ${overview.massAbsentCount}` : ''}
                  </div>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600">{overview.totalTalent}</div>
                  <div className="text-gray-600">총 달란트</div>
                  <div className="text-xs text-gray-500 mt-1">
                    평균 {overview.averageTalent.toFixed(1)}개
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 학년별 비교 */}
          {gradesComparison && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-bold mb-4">학년별 출석률 비교</h2>
              <div className="space-y-3">
                {gradesComparison.map((item: any) => (
                  <div key={item.grade}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-medium">{item.grade}</span>
                      <span className="text-gray-600">
                        {item.attendanceRate.toFixed(1)}% ({item.presentCount}/{item.totalAttendance})
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${item.attendanceRate}%` }}
                      />
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      학생 수: {item.studentCount}명
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 부서별 비교 */}
          {departmentsComparison && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-bold mb-4">부서별 출석률 비교</h2>
              <div className="space-y-3">
                {departmentsComparison.map((item: any) => (
                  <div key={item.department.id}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-medium">{item.department.name}</span>
                      <span className="text-gray-600">
                        {item.attendanceRate.toFixed(1)}% ({item.presentCount}/{item.totalAttendance})
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-green-600 h-2 rounded-full"
                        style={{ width: `${item.attendanceRate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* 날짜별 학년 비교 탭 */}
      {activeTab === 'dateGrade' && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold mb-4">📅 날짜별 학년 출석률 비교</h2>
          {dateGradeComparison.length === 0 ? (
            <p className="text-gray-500 text-center py-8">출석 기록이 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-green-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">날짜</th>
                    <th className="px-3 py-2 text-center font-medium">유치부</th>
                    <th className="px-3 py-2 text-center font-medium">1학년</th>
                    <th className="px-3 py-2 text-center font-medium">2학년</th>
                    <th className="px-3 py-2 text-center font-medium">첫영성체</th>
                    <th className="px-3 py-2 text-center font-medium">4학년</th>
                    <th className="px-3 py-2 text-center font-medium">5학년</th>
                    <th className="px-3 py-2 text-center font-medium">6학년</th>
                  </tr>
                </thead>
                <tbody>
                  {dateGradeComparison.map((dateData) => (
                    <tr key={dateData.date} className="border-t hover:bg-gray-50">
                      <td className="px-3 py-2 font-medium">{dateData.date}</td>
                      {['유치부', '1학년', '2학년', '첫영성체', '4학년', '5학년', '6학년'].map((grade) => {
                        const gradeData = dateData.grades.find(g => g.grade === grade);
                        if (!gradeData || gradeData.total === 0) {
                          return <td key={grade} className="px-3 py-2 text-center text-gray-400">-</td>;
                        }
                        return (
                          <td key={grade} className="px-3 py-2 text-center">
                            <span className={`inline-block px-2 py-1 rounded text-white text-xs ${getAttendanceColor(gradeData.rate)}`}>
                              {gradeData.rate}%
                            </span>
                            <div className="text-xs text-gray-500 mt-1">
                              {gradeData.present}/{gradeData.total}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-4 flex gap-2 text-xs">
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-green-500 rounded"></span> 80%+</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-yellow-500 rounded"></span> 60-79%</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-orange-500 rounded"></span> 40-59%</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-red-500 rounded"></span> 40% 미만</span>
          </div>
        </div>
      )}

      {/* 날짜별 교리·미사 탭 */}
      {activeTab === 'dateDoctrineMass' && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold mb-4">📅 날짜별 교리·미사 출석률</h2>
          {dateDoctrineMassComparison.length === 0 ? (
            <p className="text-gray-500 text-center py-8">출석 기록이 없습니다.</p>
          ) : (
            <div className="space-y-8">
              {dateDoctrineMassComparison.map((dateData) => (
                <div key={dateData.date} className="border rounded-lg p-4 space-y-4">
                  <h3 className="text-lg font-semibold text-slate-800 border-b pb-2">{dateData.date}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="text-sm font-medium text-blue-700 mb-2">교리 출석 (학년별)</h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-blue-50">
                            <tr>
                              <th className="px-2 py-1 text-left font-medium">학년</th>
                              <th className="px-2 py-1 text-center font-medium">출석률</th>
                              <th className="px-2 py-1 text-center font-medium">출석/총계</th>
                            </tr>
                          </thead>
                          <tbody>
                            {['유치부', '1학년', '2학년', '첫영성체', '4학년', '5학년', '6학년'].map((grade) => {
                              const g = dateData.doctrine.grades.find(x => x.grade === grade);
                              if (!g || g.total === 0) return <tr key={grade}><td className="px-2 py-1">{grade}</td><td className="px-2 py-1 text-center text-gray-400">-</td><td className="px-2 py-1 text-center text-gray-400">-</td></tr>;
                              return (
                                <tr key={grade} className="border-t">
                                  <td className="px-2 py-1">{grade}</td>
                                  <td className="px-2 py-1 text-center">
                                    <span className={`inline-block px-2 py-0.5 rounded text-white text-xs ${getAttendanceColor(g.rate)}`}>{g.rate}%</span>
                                  </td>
                                  <td className="px-2 py-1 text-center text-gray-600">{g.present}/{g.total}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-orange-700 mb-2">미사 출석 (학년별)</h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-orange-50">
                            <tr>
                              <th className="px-2 py-1 text-left font-medium">학년</th>
                              <th className="px-2 py-1 text-center font-medium">출석률</th>
                              <th className="px-2 py-1 text-center font-medium">출석/총계</th>
                            </tr>
                          </thead>
                          <tbody>
                            {['유치부', '1학년', '2학년', '첫영성체', '4학년', '5학년', '6학년'].map((grade) => {
                              const g = dateData.mass.grades.find(x => x.grade === grade);
                              if (!g || g.total === 0) return <tr key={grade}><td className="px-2 py-1">{grade}</td><td className="px-2 py-1 text-center text-gray-400">-</td><td className="px-2 py-1 text-center text-gray-400">-</td></tr>;
                              return (
                                <tr key={grade} className="border-t">
                                  <td className="px-2 py-1">{grade}</td>
                                  <td className="px-2 py-1 text-center">
                                    <span className={`inline-block px-2 py-0.5 rounded text-white text-xs ${getAttendanceColor(g.rate)}`}>{g.rate}%</span>
                                  </td>
                                  <td className="px-2 py-1 text-center text-gray-600">{g.present}/{g.total}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 flex gap-2 text-xs">
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-green-500 rounded"></span> 80%+</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-yellow-500 rounded"></span> 60-79%</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-orange-500 rounded"></span> 40-59%</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-red-500 rounded"></span> 40% 미만</span>
          </div>
        </div>
      )}

      {/* 날짜별 부서 출석 탭 */}
      {activeTab === 'dateDepartment' && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold mb-4">📅 날짜별 부서 출석률</h2>
          {dateDepartmentComparison.length === 0 ? (
            <p className="text-gray-500 text-center py-8">출석 기록이 없습니다.</p>
          ) : (
            <div className="space-y-6">
              {dateDepartmentComparison.map((dateData) => (
                <div key={dateData.date} className="border rounded-lg p-4">
                  <h3 className="text-lg font-medium mb-3 text-purple-700">{dateData.date}</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    {dateData.departments.map((dept) => (
                      <div
                        key={dept.departmentId}
                        className="bg-gray-50 rounded-lg p-3 text-center"
                      >
                        <div className="font-medium text-sm mb-2">{dept.departmentName}</div>
                        <div className={`text-2xl font-bold ${
                          dept.rate >= 80 ? 'text-green-600' :
                          dept.rate >= 60 ? 'text-yellow-600' :
                          dept.rate >= 40 ? 'text-orange-600' : 'text-red-600'
                        }`}>
                          {dept.rate}%
                        </div>
                        <div className="text-xs text-gray-500">
                          {dept.present}/{dept.total}명
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 flex gap-2 text-xs">
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-green-500 rounded"></span> 80%+</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-yellow-500 rounded"></span> 60-79%</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-orange-500 rounded"></span> 40-59%</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 bg-red-500 rounded"></span> 40% 미만</span>
          </div>
        </div>
      )}

      {activeTab === 'talentShop' && (
        <div className="space-y-6">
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
                  <div className="text-2xl font-bold text-green-700">{talentStats.totalRemainingTalent ?? talentStats.totalTalent}</div>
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
      )}
    </div>
  );
}


