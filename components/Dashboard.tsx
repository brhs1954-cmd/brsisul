import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Map as MapIcon,
  FolderOpen,
  ImageOff,
  Megaphone,
  Bell,
  Info,
  AlertOctagon,
  Sparkles,
  CalendarClock,
  Building2,
  Zap,
  Truck,
  Droplets,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { Hotspot, Notice, Equipment, Vehicle, FacilityStatus } from '../types';
import EmergencyAlertModal from './EmergencyAlertModal';
import { computeInspectionAlerts } from '../lib/inspectionUtils';

const DRIVE_URL = 'https://drive.google.com/drive/folders/1zI3PIOGZ-PT04wOiNOi5A1Fupzh5_ZyP?usp=drive_link';

interface DashboardProps {
  facilities: Hotspot[];
  contacts: any[];
  notices: Notice[];
  equipment?: Equipment[];
  vehicles?: Vehicle[];
  waterLogs?: any[];
  constructionResultsLogs?: any[];
  onNoticeClick: (notice: Notice) => void;
  onAction: (tab: any) => void;
  onOpenAI?: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({
  facilities,
  contacts,
  notices,
  equipment = [],
  vehicles = [],
  waterLogs = [],
  constructionResultsLogs = [],
  onNoticeClick,
  onAction,
  onOpenAI,
}) => {
  const [imgError, setImgError] = useState(false);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [chartTab, setChartTab] = useState<'activity' | 'budget' | 'water'>('activity');

  const FILE_ID = '1Jl-RMMoh6u_McdcUl58PiaEESVf42vBI';
  const MAP_IMAGE_URL = `https://lh3.googleusercontent.com/d/${FILE_ID}`;

  const inspectionAlerts = useMemo(
    () => computeInspectionAlerts(facilities, vehicles, equipment, waterLogs),
    [facilities, vehicles, equipment, waterLogs]
  );

  const attentionFacilities = useMemo(
    () => facilities.filter((f) => f.status !== FacilityStatus.NORMAL),
    [facilities]
  );

  // 1. 건물별 관리 활동 지표
  const chartData = useMemo(() => {
    const counts: Record<string, number> = {};
    facilities.forEach((f) => {
      const category = f.name.includes('학교')
        ? '학교'
        : f.name.includes('복지관')
        ? '복지관'
        : f.name.includes('요양원')
        ? '요양원'
        : f.name.includes('작업장')
        ? '작업장'
        : f.name.includes('정심원')
        ? '정심원'
        : '기타';

      const activityCount =
        (f.history?.length || 0) + (f.construction?.length || 0) + (f.landscaping?.length || 0);
      counts[category] = (counts[category] || 0) + activityCount;
    });

    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [facilities]);

  // 2. 연도별 공사 실적(정산/계약액) 지표 (만원 단위)
  const budgetChartData = useMemo(() => {
    const byYear: Record<string, number> = {};
    constructionResultsLogs.forEach((r) => {
      const year = String(r.year || r['연도별'] || r.date || '기타').slice(0, 4);
      const rawAmount = String(r.settlement || r['정산액'] || r.contractPrice || r['계약액'] || r.budget || '0');
      const num = Number(rawAmount.replace(/[^0-9]/g, ''));
      if (!isNaN(num) && num > 0) {
        byYear[year] = (byYear[year] || 0) + Math.round(num / 10000);
      }
    });
    return Object.entries(byYear)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([name, amountManwon]) => ({ name, amountManwon }));
  }, [constructionResultsLogs]);

  // 3. 최근 수질 측정 추이
  const waterTrendData = useMemo(() => {
    return waterLogs
      .filter((l) => l.ph !== '' && l.ph !== undefined && !isNaN(Number(l.ph)))
      .slice(0, 12)
      .reverse()
      .map((l) => ({
        date: String(l.date || '').slice(5, 10),
        ph: Number(l.ph) || 0,
        chlorine: Number(l.chlorine) || 0,
      }));
  }, [waterLogs]);

  const mapCategoryToTab = (cat: 'vehicle' | 'building' | 'water' | 'equipment') => {
    switch (cat) {
      case 'vehicle':
        return 'vehicle';
      case 'water':
        return 'water';
      case 'equipment':
        return 'equipment';
      default:
        return 'building';
    }
  };

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-700">
      {/* Emergency Alert Banner */}
      <div className="bg-rose-600 rounded-2xl md:rounded-3xl p-5 md:p-6 shadow-xl shadow-rose-200 border-b-4 border-rose-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 md:gap-6 overflow-hidden relative group">
        <div className="absolute -left-10 -top-10 w-40 h-40 bg-rose-500 rounded-full opacity-20 group-hover:scale-150 transition-transform duration-700"></div>
        <div className="flex items-center space-x-4 md:space-x-5 relative z-10">
          <div className="bg-white/20 p-3 md:p-4 rounded-2xl backdrop-blur-md border border-white/30 shrink-0">
            <AlertOctagon className="w-6 h-6 md:w-8 md:h-8 text-white" />
          </div>
          <div>
            <h2 className="text-lg md:text-xl font-black text-white tracking-tight">응급 상황 관리자 알림 시스템</h2>
            <p className="text-rose-100 text-xs md:text-sm font-medium mt-1">화재, 단수, 단전 등 긴급 상황 발생 시 모든 담당자에게 즉시 전파합니다.</p>
          </div>
        </div>
        <button
          onClick={() => setIsAlertModalOpen(true)}
          className="relative z-10 w-full md:w-auto min-h-[44px] px-6 md:px-8 py-3.5 bg-white text-rose-600 rounded-2xl font-black text-sm shadow-2xl hover:bg-rose-50 transition-all flex items-center justify-center transform active:scale-95 whitespace-nowrap shrink-0"
        >
          <Megaphone className="w-4 h-4 mr-2" /> 응급 상황 알림 전송
        </button>
      </div>

      {/* Hero Section */}
      <div className="relative rounded-2xl md:rounded-3xl overflow-hidden bg-slate-900 p-6 sm:p-8 md:p-12 text-white shadow-2xl min-h-[260px] md:min-h-[330px]">
        <div className="absolute top-0 right-0 w-1/2 h-full opacity-30 pointer-events-none overflow-hidden">
          {!imgError ? (
            <img
              src={MAP_IMAGE_URL}
              className="object-cover w-full h-full scale-125 rotate-6 transform transition-transform duration-[10s] hover:scale-150"
              alt="배경 조감도"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-slate-800">
              <ImageOff className="w-12 h-12 text-slate-700 opacity-20" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-l from-transparent via-slate-900/60 to-slate-900"></div>
        </div>

        <div className="relative z-10 max-w-2xl">
          <p className="text-[11px] font-black text-blue-400 uppercase tracking-widest mb-3">
            Boryeong Haksa FM System
          </p>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-black mb-4 md:mb-5 tracking-tight leading-tight">
            보령학사 <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">시설물 통합 관리</span>
          </h1>
          <p className="text-slate-300 text-sm sm:text-base md:text-lg font-medium leading-relaxed mb-6 md:mb-8">
            수채화 조감도 기반의 실시간 시설물 모니터링 시스템입니다.<br className="hidden md:block" />
            모든 도면과 문서는 <span className="text-blue-400 font-bold">Google Drive</span>와 실시간 동기화됩니다.
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3">
            <button
              onClick={() => onAction('map')}
              className="min-h-[44px] px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-bold shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center text-sm whitespace-nowrap"
            >
              조감도 탐색 <MapIcon className="w-4 h-4 ml-2" />
            </button>
            {onOpenAI && (
              <button
                onClick={onOpenAI}
                className="min-h-[44px] px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-2xl font-black shadow-lg transition-all flex items-center justify-center text-sm whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 mr-2" /> AI 시설 비서
              </button>
            )}
            <a
              href={DRIVE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-2xl font-bold backdrop-blur-md transition-all border border-white/10 flex items-center justify-center text-sm whitespace-nowrap"
            >
              문서 클라우드 <FolderOpen className="w-4 h-4 ml-2" />
            </a>
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onAction('building')}
          className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all text-left"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
              <Building2 className="w-5 h-5" />
            </div>
            <span
              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                attentionFacilities.length > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {attentionFacilities.length > 0 ? `점검/보수 ${attentionFacilities.length}건` : '전체 정상'}
            </span>
          </div>
          <p className="text-[11px] font-bold text-slate-400">건축물 현황</p>
          <p className="text-2xl font-black text-slate-900 mt-0.5"><span className="num-arial">{facilities.length}</span> 개동</p>
        </button>

        <button
          onClick={() => onAction('equipment')}
          className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all text-left"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
              <Zap className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">QR 연동</span>
          </div>
          <p className="text-[11px] font-bold text-slate-400">등록 설비 자산</p>
          <p className="text-2xl font-black text-slate-900 mt-0.5"><span className="num-arial">{equipment.length}</span> 종</p>
        </button>

        <button
          onClick={() => onAction('vehicle')}
          className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all text-left"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2.5 bg-slate-100 text-slate-700 rounded-xl">
              <Truck className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">차기검사 추적</span>
          </div>
          <p className="text-[11px] font-bold text-slate-400">보유 차량</p>
          <p className="text-2xl font-black text-slate-900 mt-0.5"><span className="num-arial">{vehicles.length}</span> 대</p>
        </button>

        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm text-left">
          <div className="flex items-center justify-between mb-3">
            <div className={`p-2.5 rounded-xl ${inspectionAlerts.length > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
              <CalendarClock className="w-5 h-5" />
            </div>
            <span
              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                inspectionAlerts.some((a) => a.severity === 'overdue')
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              예방점검 D-Day
            </span>
          </div>
          <p className="text-[11px] font-bold text-slate-400">도래·임박 점검</p>
          <p className="text-2xl font-black text-slate-900 mt-0.5"><span className="num-arial">{inspectionAlerts.length}</span> 건</p>
        </div>
      </div>

      {/* Preventive Maintenance D-Day Scheduler */}
      <div className="bg-white rounded-3xl p-6 md:p-8 border border-slate-100 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="font-black text-slate-900 text-lg flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-blue-600" /> 법정·정기 예방점검 D-Day 알림판
            </h3>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              차량 검사일, 건축물 안전진단, 저수조 수질·청소 주기, 설비 점검주기를 자동 계산합니다.
            </p>
          </div>
          <span className="text-[11px] font-black text-slate-500 bg-slate-100 px-3 py-1.5 rounded-xl w-fit">
            모니터링 중 <span className="num-arial">{inspectionAlerts.length}</span>건
          </span>
        </div>

        {inspectionAlerts.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {inspectionAlerts.slice(0, 6).map((alert) => {
              const badgeText =
                alert.daysRemaining < 0
                  ? `${Math.abs(alert.daysRemaining)}일 경과`
                  : alert.daysRemaining === 0
                  ? '오늘 마감'
                  : `D-${alert.daysRemaining}`;
              const badgeColor =
                alert.severity === 'overdue'
                  ? 'bg-rose-600 text-white'
                  : alert.severity === 'urgent'
                  ? 'bg-amber-500 text-white'
                  : 'bg-blue-600 text-white';

              return (
                <button
                  key={alert.id}
                  onClick={() => onAction(mapCategoryToTab(alert.category))}
                  className="p-4 rounded-2xl border border-slate-100 bg-slate-50/60 hover:bg-white hover:border-blue-300 hover:shadow-md transition-all text-left flex flex-col justify-between gap-2 group"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                      {alert.category === 'vehicle' && <Truck className="w-3.5 h-3.5 text-slate-500" />}
                      {alert.category === 'water' && <Droplets className="w-3.5 h-3.5 text-blue-500" />}
                      {alert.category === 'equipment' && <Zap className="w-3.5 h-3.5 text-amber-500" />}
                      {alert.category === 'building' && <Building2 className="w-3.5 h-3.5 text-emerald-500" />}
                      {alert.title}
                    </span>
                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black num-arial ${badgeColor}`}>{badgeText}</span>
                  </div>
                  <div>
                    <p className="text-sm font-black text-slate-900 group-hover:text-blue-600 transition-colors truncate">
                      {alert.targetName}
                    </p>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate num-arial">{alert.detail}</p>
                  </div>
                  <div className="flex items-center justify-end text-[10px] font-black text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                    해당 메뉴로 이동 <ArrowRight className="w-3 h-3 ml-1" />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-6 bg-emerald-50/70 border border-emerald-100 rounded-2xl flex items-center gap-3 text-emerald-800 text-xs font-bold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            현재 30일 이내에 도래하거나 만료된 정기 점검 항목이 없습니다.
          </div>
        )}
      </div>

      {/* Analytics & Notices */}
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-3xl shadow-sm border border-slate-100 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <h3 className="font-black text-slate-800 text-lg flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-blue-600" />
              {chartTab === 'activity'
                ? '기관별 통합 관리 활동 지표'
                : chartTab === 'budget'
                ? '연도별 공사 실적 집행액 (만원)'
                : '최근 수질 측정 추이 (pH / 잔류염소)'}
            </h3>
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setChartTab('activity')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all ${
                  chartTab === 'activity' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'
                }`}
              >
                관리활동
              </button>
              <button
                onClick={() => setChartTab('budget')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all ${
                  chartTab === 'budget' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'
                }`}
              >
                공사집행
              </button>
              <button
                onClick={() => setChartTab('water')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all ${
                  chartTab === 'water' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'
                }`}
              >
                수질추이
              </button>
            </div>
          </div>

          <div className="h-[320px] w-full">
            {chartTab === 'activity' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b', fontFamily: 'Arial, sans-serif' }} />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 700 }}
                  />
                  <Bar dataKey="count" name="활동 건수" barSize={32} radius={[8, 8, 0, 0]}>
                    {chartData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={['#3b82f6', '#10b981', '#f59e0b', '#6366f1', '#8b5cf6'][index % 5]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}

            {chartTab === 'budget' && (
              budgetChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={budgetChartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b', fontFamily: 'Arial, sans-serif' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b', fontFamily: 'Arial, sans-serif' }} />
                    <Tooltip
                      cursor={{ fill: '#f8fafc' }}
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 700 }}
                    />
                    <Bar dataKey="amountManwon" name="집행액(만원)" fill="#0f172a" barSize={36} radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                  집계된 연도별 공사 실적 금액이 없습니다.
                </div>
              )
            )}

            {chartTab === 'water' && (
              waterTrendData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={waterTrendData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b', fontFamily: 'Arial, sans-serif' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b', fontFamily: 'Arial, sans-serif' }} />
                    <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 700 }} />
                    <Line type="monotone" dataKey="ph" name="pH" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="chlorine" name="잔류염소(mg/L)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400">
                  최근 수질 측정 데이터가 없습니다.
                </div>
              )
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-slate-100 rounded-3xl shadow-sm overflow-hidden flex flex-col h-full">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-black text-slate-800 text-sm flex items-center">
                <Megaphone className="w-4 h-4 mr-2 text-rose-500" /> 최신 공지사항
              </h3>
              <button onClick={() => onAction('admin')} className="text-[10px] font-black text-blue-600 hover:underline">
                전체보기
              </button>
            </div>
            <div className="p-0 overflow-y-auto max-h-[380px]">
              <div className="divide-y divide-slate-50">
                {notices.length > 0 ? (
                  notices.map((notice, index) => (
                    <div
                      key={`${notice.id}-${index}`}
                      onClick={() => onNoticeClick(notice)}
                      className="p-5 hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        {notice.isUrgent && (
                          <span className="flex items-center px-2 py-0.5 bg-rose-100 text-rose-600 text-[9px] font-black rounded-full animate-pulse">
                            <Bell className="w-2.5 h-2.5 mr-1" /> 긴급
                          </span>
                        )}
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-[9px] font-black rounded-full">
                          {notice.category}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 group-hover:text-blue-600 transition-colors line-clamp-2">
                        {notice.title}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-2 font-medium num-arial">{notice.date}</p>
                    </div>
                  ))
                ) : (
                  <div className="p-10 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">
                    등록된 공지 없음
                  </div>
                )}
              </div>
            </div>
            <div className="p-4 bg-slate-50/50 mt-auto border-t border-slate-100">
              <div className="flex items-start bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                <Info className="w-3.5 h-3.5 text-blue-500 mr-2 flex-shrink-0 mt-0.5" />
                <p className="text-[9px] text-slate-500 font-medium leading-normal">
                  본 시스템의 모든 알림은 법인 사무국 승인 후 게시됩니다.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {isAlertModalOpen && (
        <EmergencyAlertModal facilities={facilities} contacts={contacts} onClose={() => setIsAlertModalOpen(false)} />
      )}
    </div>
  );
};

export default Dashboard;
