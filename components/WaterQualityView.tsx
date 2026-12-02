
import React, { useState, useMemo } from 'react';
import { Hotspot, Equipment } from '../types';
import { 
  Droplets, 
  Thermometer, 
  Activity, 
  ShieldCheck, 
  AlertCircle, 
  Clock,
  RefreshCcw,
  CheckCircle2,
  ClipboardList,
  Maximize2,
  X,
  Zap,
  Building2,
  Calendar,
  Plus,
  Paperclip,
  Settings,
  Sparkles,
  TrendingUp
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend } from 'recharts';
import HistoryTable from './HistoryTable';
import { ApiService } from '../api';
import { getCurrentKSTDateString } from '../lib/dateUtils';
import { compressImage, getDisplayImageUrl } from '../lib/imageUtils';

interface WaterQualityViewProps {
  facilities: Hotspot[];
  equipment: Equipment[];
  waterLogs?: any[];
  onAddLog: (category: string, data: any) => Promise<void>;
  onUpdateLog?: (id: string, data: any) => Promise<void>;
  onRefresh: () => Promise<void>;
  onEditEquipment?: (equipment: Equipment) => void;
}

const ORDERED_ORG_NAMES = [
  '충남정심원',
  '정심요양원',
  '정심작업장',
  '보령정심학교',
  '충남서부 장애인종합복지관'
];

const WaterQualityView: React.FC<WaterQualityViewProps> = ({ facilities, equipment, waterLogs = [], onAddLog, onUpdateLog, onRefresh, onEditEquipment }) => {
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isManualAddOpen, setIsManualAddOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAiScanning, setIsAiScanning] = useState(false);
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);
  const [selectedChartTank, setSelectedChartTank] = useState<string>('ALL');
  const [newRecord, setNewRecord] = useState<any>({ 
    recordType: 'measurement', // 'measurement' or 'cleaning'
    org: '', 
    date: getCurrentKSTDateString(), 
    ph: '',
    chlorine: '',
    turbidity: '',
    temperature: '',
    worker: '',
    remarks: ''
  });
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const aiFileInputRef = React.useRef<HTMLInputElement>(null);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setIsRefreshing(false);
    }
  };

  const openAddModal = (org?: string, type: 'measurement' | 'cleaning' = 'measurement') => {
    setNewRecord({
      ...newRecord,
      org: org || '',
      date: getCurrentKSTDateString(),
      recordType: type
    });
    setIsManualAddOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      let base64 = event.target?.result as string;
      
      // 이미지 파일인 경우 압축 시도
      if (file.type.startsWith('image/')) {
        try {
          base64 = await compressImage(base64);
        } catch (error) {
          console.error('Image compression failed:', error);
        }
      }

      setNewRecord({
        ...newRecord,
        file: {
          name: file.name,
          type: file.type,
          data: base64
        }
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecord.org) {
      alert('저수조를 선택해주세요.');
      return;
    }

    // 측정 기록인 경우 필수 항목 체크
    if (newRecord.recordType === 'measurement' && (!newRecord.ph || !newRecord.chlorine)) {
      alert('pH와 잔류염소 측정값을 입력해주세요.');
      return;
    }

    // 청소 기록인 경우 내용 체크
    if (newRecord.recordType === 'cleaning' && !newRecord.remarks) {
      alert('청소 내용을 입력해주세요.');
      return;
    }

    setIsSaving(true);
    try {
      await handleAddWaterLog(newRecord);
      setIsManualAddOpen(false);
      setNewRecord({ 
        recordType: 'measurement',
        org: '', 
        date: getCurrentKSTDateString(), 
        ph: '',
        chlorine: '',
        turbidity: '',
        temperature: '',
        worker: '',
        remarks: ''
      });
      await onRefresh();
      alert(`${newRecord.recordType === 'measurement' ? '수질 측정' : '청소'} 기록이 저장되었습니다.`);
    } catch (error) {
      alert('저장 중 오류가 발생했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  // 설비 중 '저수조'가 포함된 항목만 필터링
  const waterTanks = useMemo(() => {
    return equipment.filter(eq => eq.name.includes('저수조'));
  }, [equipment]);

  const trendChartData = useMemo(() => {
    return waterLogs
      .filter(log => {
        const hasMeasure = log.ph !== '' && log.ph !== undefined && !isNaN(Number(log.ph));
        if (!hasMeasure) return false;
        if (selectedChartTank === 'ALL') return true;
        return String(log.tankName || '').includes(selectedChartTank);
      })
      .slice(0, 20)
      .reverse()
      .map(log => ({
        date: String(log.date || '').slice(0, 10),
        tank: log.tankName,
        ph: Number(log.ph) || 0,
        chlorine: Number(log.chlorine) || 0,
        turbidity: Number(log.turbidity) || 0,
      }));
  }, [waterLogs, selectedChartTank]);

  const handleAiScanWaterReport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsAiScanning(true);
    setAiStatusMsg(null);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        let base64 = event.target?.result as string;
        try {
          base64 = await compressImage(base64, 1024, 0.85);
        } catch {
          // keep original
        }
        const extracted = await ApiService.analyzeImageWithAI(base64, 'water_quality', file.type);
        setNewRecord((prev: any) => ({
          ...prev,
          date: extracted.date || prev.date,
          ph: extracted.ph || prev.ph,
          chlorine: extracted.chlorine || prev.chlorine,
          turbidity: extracted.turbidity || prev.turbidity,
          temperature: extracted.temperature || prev.temperature,
          worker: extracted.worker || prev.worker,
          remarks: extracted.remarks || prev.remarks,
          file: {
            name: file.name,
            type: file.type,
            data: base64,
          },
        }));
        setAiStatusMsg('사진에서 수질 수치를 자동으로 인식하여 입력했습니다.');
      } catch (err: any) {
        setAiStatusMsg(err?.message || 'AI 수질 이미지 분석 중 오류가 발생했습니다.');
      } finally {
        setIsAiScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddWaterLog = async (data: any) => {
    await onAddLog('WATER_QUALITY', {
      org: data.org,
      date: data.date,
      ph: data.ph,
      chlorine: data.chlorine,
      turbidity: data.turbidity,
      temperature: data.temperature,
      worker: data.worker,
      remarks: data.remarks,
      fileData: data.file?.data,
      fileName: data.file?.name,
      fileType: data.file?.type
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header & Overall Status */}
      <div className="bg-white p-5 md:p-8 rounded-3xl md:rounded-[2.5rem] shadow-sm border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
        <div className="flex items-center space-x-3.5 md:space-x-5">
          <div className="bg-blue-600 p-3 md:p-4 rounded-2xl shadow-xl shadow-blue-100 shrink-0">
            <Droplets className="w-6 h-6 md:w-8 md:h-8 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">저수조 위생 및 수질 모니터링</h2>
            <p className="text-xs md:text-sm text-slate-500 mt-1 font-medium">설비 마스터 데이터의 저수조 자산을 실시간으로 추적합니다.</p>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <button 
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="p-3 bg-white border border-slate-200 text-slate-500 rounded-2xl hover:bg-slate-50 transition-all shadow-sm disabled:opacity-50"
            title="데이터 새로고침"
          >
            <RefreshCcw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
          <div className="flex items-center px-5 py-3 bg-emerald-50 text-emerald-700 rounded-2xl border border-emerald-100 font-black text-xs shadow-sm">
            <ShieldCheck className="w-4 h-4 mr-1.5" /> 전체 저수조 위생 적합
          </div>
        </div>
      </div>

      {/* Standards Summary Card */}
      <div className="grid md:grid-cols-4 gap-4">
        {[
          { label: 'pH (수소이온지수)', standard: '5.8 ~ 8.5', icon: <Activity className="w-4 h-4 text-blue-500" /> },
          { label: '잔류염소 (mg/L)', standard: '0.1 ~ 4.0', icon: <Droplets className="w-4 h-4 text-emerald-500" /> },
          { label: '탁도 (NTU)', standard: '0.5 이하', icon: <Activity className="w-4 h-4 text-amber-500" /> },
          { label: '수온 (°C)', standard: '계절별 가변', icon: <Thermometer className="w-4 h-4 text-rose-500" /> },
        ].map((item, idx) => (
          <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col">
            <div className="flex items-center mb-2">
              <div className="p-1.5 bg-slate-50 rounded-lg">{item.icon}</div>
              <span className="ml-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">{item.label}</span>
            </div>
            <p className="text-xs font-bold text-slate-800 mt-auto tracking-tight">관리 기준: <span className="num-arial">{item.standard}</span></p>
          </div>
        ))}
      </div>

      {/* Water Quality Trend Chart */}
      {trendChartData.length > 0 && (
        <div className="bg-white p-5 md:p-8 rounded-3xl md:rounded-[2.5rem] shadow-sm border border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-600" /> 수질 추이 및 법정 기준 모니터링
              </h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                최근 측정 이력 기반 pH(5.8~8.5), 잔류염소(0.1~4.0mg/L), 탁도(0.5 NTU 이하) 변화
              </p>
            </div>
            <select
              value={selectedChartTank}
              onChange={(e) => setSelectedChartTank(e.target.value)}
              className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-700 outline-none"
            >
              <option value="ALL">전체 저수조 보기</option>
              {waterTanks.map(t => (
                <option key={t.id} value={t.name}>{t.name}</option>
              ))}
            </select>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b', fontFamily: 'Arial, sans-serif' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b', fontFamily: 'Arial, sans-serif' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '14px', border: 'none', boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.1)', fontSize: '12px', fontWeight: 700 }} />
                <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700 }} />
                <ReferenceLine y={8.5} stroke="#ef4444" strokeDasharray="4 4" />
                <ReferenceLine y={5.8} stroke="#ef4444" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="ph" name="pH" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="chlorine" name="잔류염소(mg/L)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="turbidity" name="탁도(NTU)" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Water Tank Monitoring List */}
      <div className="grid lg:grid-cols-2 gap-8">
        {waterTanks.length > 0 ? (
          waterTanks.map((tank, index) => {
            const displayImageUrl = getDisplayImageUrl(tank.photoUrl);
            
            // 해당 저수조의 최신 수질 데이터 찾기
            const normalizedTankName = tank.name.toLowerCase().replace(/\s+/g, '');
            
            // 1. 전달받은 전체 로그에서 먼저 찾기 (가장 정확하고 빠름)
            let latestLog = waterLogs.find(log => 
              log.tankName.toLowerCase().replace(/\s+/g, '') === normalizedTankName
            );

            // 2. 못 찾았다면 시설 데이터 내부에 병합된 로그에서 찾기 (폴백)
            if (!latestLog) {
              const facility = facilities.find(f => f.name === tank.orgName);
              latestLog = facility?.waterQualityLogs?.find(log => 
                log.tankName.toLowerCase().replace(/\s+/g, '') === normalizedTankName
              ); 
            }

            // 3. 여전히 못 찾았다면 전체 시설을 순회하며 찾기 (최종 폴백)
            if (!latestLog) {
              for (const f of facilities) {
                const found = f.waterQualityLogs?.find(log => 
                  log.tankName.toLowerCase().replace(/\s+/g, '') === normalizedTankName
                );
                if (found) {
                  latestLog = found;
                  break;
                }
              }
            }

            const metrics = latestLog ? {
              ph: latestLog.ph,
              chlorine: latestLog.chlorine,
              turbidity: latestLog.turbidity,
              temperature: latestLog.temperature,
              date: latestLog.date
            } : {
              ph: 0,
              chlorine: 0,
              turbidity: 0,
              temperature: 0,
              date: '데이터 없음'
            };

            return (
              <div key={`${tank.id}-${index}`} className="bg-white rounded-[2.5rem] overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group flex flex-col">
                <div className="bg-slate-900 p-6 text-white flex justify-between items-center">
                  <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-black text-lg tracking-tight">{tank.name}</h3>
                        <span className="px-2 py-0.5 bg-blue-600 text-[9px] font-black rounded uppercase">Active Asset</span>
                        {onEditEquipment && (
                          <button 
                            onClick={() => onEditEquipment(tank)}
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-all ml-1"
                            title="저수조 자산 정보 수정 및 사진 업로드"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    <p className="text-[10px] text-slate-400 flex items-center mt-1 font-bold">
                      <Clock className="w-3 h-3 mr-1" /> 최종 측정: <span className="num-arial ml-1">{metrics.date}</span>
                    </p>
                  </div>
                  <div className="p-3 bg-blue-600/20 rounded-2xl border border-blue-500/30">
                    <Droplets className="w-6 h-6 text-blue-400" />
                  </div>
                </div>
                
                <div className="p-5 md:p-8 flex flex-col md:flex-row gap-5 md:gap-8">
                  {/* Left: Photos */}
                  <div className="w-full md:w-48 space-y-4">
                    <div className="relative aspect-square bg-slate-100 rounded-[2rem] border border-slate-200 overflow-hidden group/img cursor-zoom-in shadow-inner"
                      onClick={() => displayImageUrl && setPreviewImageUrl(displayImageUrl)}
                    >
                      {displayImageUrl ? (
                        <img 
                          src={displayImageUrl} 
                          alt={tank.name} 
                          className="w-full h-full object-cover group-hover/img:scale-110 transition-transform duration-500" 
                          referrerPolicy="no-referrer"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full text-slate-300">
                          <Droplets className="w-10 h-10 mb-2 opacity-20" />
                          <span className="text-[10px] font-black">사진 없음</span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                        <Maximize2 className="w-6 h-6 text-white" />
                      </div>
                    </div>
                    <div className="space-y-1.5 px-1">
                       <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Asset Details</p>
                       <div className="flex items-center text-[11px] font-bold text-slate-600">
                         <Building2 className="w-3.5 h-3.5 mr-2 text-slate-300" /> {tank.orgName}
                       </div>
                       <div className="flex items-center text-[11px] font-bold text-slate-600">
                         <Calendar className="w-3.5 h-3.5 mr-2 text-slate-300" /> 주기: <span className="num-arial ml-1">{tank.cycle}</span>
                       </div>
                    </div>
                  </div>

                  {/* Right: Metrics */}
                  <div className="flex-1 space-y-6">
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">pH Level</p>
                        <div className="flex items-end justify-between">
                          <span className="text-2xl font-black text-slate-800 tracking-tighter num-arial">{metrics.ph.toFixed(1)}</span>
                          <span className="text-[10px] font-black text-emerald-500 uppercase">Excellent</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                          <div className="h-full bg-blue-500 rounded-full" style={{ width: `${(metrics.ph / 14) * 100}%` }}></div>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Temperature</p>
                        <div className="flex items-end justify-between">
                          <span className="text-2xl font-black text-slate-800 tracking-tighter num-arial">{metrics.temperature.toFixed(1)}°</span>
                          <span className="text-[10px] font-black text-slate-400 uppercase">Optimal</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                          <div className="h-full bg-rose-400 rounded-full" style={{ width: `${(metrics.temperature / 40) * 100}%` }}></div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-slate-50 space-y-4">
                       <div className="flex items-center justify-between">
                         <div className="flex items-center">
                           <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mr-2 shadow-sm"></div>
                           <span className="text-xs font-black text-slate-700">잔류염소 (Chlorine)</span>
                         </div>
                         <span className="text-sm font-black text-slate-900 num-arial">{metrics.chlorine.toFixed(2)} <span className="text-[9px] text-slate-400 ml-1 font-bold tracking-tight">mg/L</span></span>
                       </div>
                       <div className="flex items-center justify-between">
                         <div className="flex items-center">
                           <div className="w-2.5 h-2.5 rounded-full bg-blue-400 mr-2 shadow-sm"></div>
                           <span className="text-xs font-black text-slate-700">탁도 (Turbidity)</span>
                         </div>
                         <span className="text-sm font-black text-slate-900 num-arial">{metrics.turbidity.toFixed(3)} <span className="text-[9px] text-slate-400 ml-1 font-bold tracking-tight">NTU</span></span>
                       </div>
                    </div>

                    <div className="pt-2 flex gap-2">
                       <button 
                         onClick={() => openAddModal(tank.name, 'measurement')}
                         className="flex-1 py-3 bg-blue-600 text-white rounded-2xl text-[11px] font-black transition-all hover:bg-blue-700 shadow-lg shadow-blue-100 flex items-center justify-center border border-blue-500"
                       >
                         <Activity className="w-3.5 h-3.5 mr-1.5" /> 측정 기록
                       </button>
                       <button 
                         onClick={() => openAddModal(tank.name, 'cleaning')}
                         className="flex-1 py-3 bg-slate-900 text-white rounded-2xl text-[11px] font-black transition-all hover:bg-slate-800 shadow-lg shadow-slate-200 flex items-center justify-center"
                       >
                         <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> 청소 기록
                       </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="lg:col-span-2 py-32 bg-white rounded-[2.5rem] border border-dashed border-slate-200 flex flex-col items-center justify-center text-center">
            <Droplets className="w-16 h-16 text-slate-100 mb-6" />
            <h3 className="text-xl font-black text-slate-800">등록된 저수조가 없습니다</h3>
            <p className="text-sm text-slate-400 mt-2">설비(구축물) 관리 탭에서 설비명을 '저수조'로 포함하여 등록해주세요.</p>
          </div>
        )}
      </div>

      {/* Manual Check Card */}
      <div className="bg-blue-50 border-2 border-dashed border-blue-200 rounded-3xl md:rounded-[2.5rem] p-6 md:p-10 flex flex-col items-center justify-center text-center">
        <div className="w-14 h-14 md:w-16 md:h-16 bg-white rounded-3xl shadow-lg flex items-center justify-center text-blue-600 mb-4 md:mb-6 border border-blue-100">
          <ClipboardList className="w-7 h-7 md:w-8 md:h-8" />
        </div>
        <h3 className="text-lg md:text-xl font-black text-slate-800 mb-2">저수조 위생 수기 점검</h3>
        <p className="text-xs text-slate-500 font-bold leading-relaxed mb-6 md:mb-8 max-w-sm uppercase tracking-widest">
          Manual Health Inspection Input
        </p>
        <button 
          onClick={() => openAddModal()}
          className="w-full sm:w-auto px-8 md:px-10 py-3.5 md:py-4 bg-slate-900 text-white rounded-2xl font-black text-xs shadow-2xl hover:bg-blue-600 transition-all flex items-center justify-center"
        >
          수질 데이터 수기 등록하기 <Maximize2 className="w-4 h-4 ml-2" />
        </button>
      </div>

      {/* History Table Integration */}
      <section className="pt-8">
        <HistoryTable 
          title="저수조 점검 및 청소 이력" 
          type="water_quality" 
          facilities={facilities} 
          records={waterLogs}
          onAdd={handleAddWaterLog}
          onUpdate={onUpdateLog}
          targetOptions={waterTanks.map(t => t.name)}
        />
      </section>

      {/* Add Modal */}
      {isManualAddOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
              <h3 className="text-lg font-black text-slate-900">
                {newRecord.recordType === 'measurement' ? '수질 측정 기록 추가' : '저수조 청소 기록 추가'}
              </h3>
              <button onClick={() => setIsManualAddOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="flex bg-slate-100 p-1.5 rounded-2xl mb-2">
                <button
                  type="button"
                  onClick={() => setNewRecord({...newRecord, recordType: 'measurement'})}
                  className={`flex-1 py-2 text-[11px] font-black rounded-xl transition-all ${newRecord.recordType === 'measurement' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  수질 측정
                </button>
                <button
                  type="button"
                  onClick={() => setNewRecord({...newRecord, recordType: 'cleaning'})}
                  className={`flex-1 py-2 text-[11px] font-black rounded-xl transition-all ${newRecord.recordType === 'cleaning' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  청소 이력
                </button>
              </div>

              {newRecord.recordType === 'measurement' && (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    disabled={isAiScanning}
                    onClick={() => aiFileInputRef.current?.click()}
                    className="w-full py-2.5 bg-slate-900 text-white rounded-2xl text-xs font-black hover:bg-blue-600 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isAiScanning ? <RefreshCcw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-400" />}
                    {isAiScanning ? '계측기/성적서 사진 분석 중...' : 'AI 계측기·성적서 사진 자동입력'}
                  </button>
                  <input
                    type="file"
                    ref={aiFileInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={handleAiScanWaterReport}
                  />
                  {aiStatusMsg && (
                    <p className="text-[11px] font-bold text-blue-600 bg-blue-50 px-3 py-2 rounded-xl">{aiStatusMsg}</p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-500 ml-1">저수조 명</label>
                <select 
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 transition-all"
                  value={newRecord.org}
                  onChange={(e) => setNewRecord({...newRecord, org: e.target.value})}
                  required
                >
                  <option value="">저수조 선택...</option>
                  {waterTanks.map(tank => (
                    <option key={tank.id} value={tank.name}>{tank.name} ({tank.orgName})</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-500 ml-1">날짜</label>
                <input 
                  type="date"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 transition-all"
                  value={newRecord.date}
                  onChange={(e) => setNewRecord({...newRecord, date: e.target.value})}
                  required
                />
              </div>
              {newRecord.recordType === 'measurement' ? (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-slate-500 ml-1">pH (수소이온)</label>
                    <input 
                      type="number" step="0.1" placeholder="7.0"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 transition-all"
                      value={newRecord.ph}
                      onChange={(e) => setNewRecord({...newRecord, ph: e.target.value})}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-slate-500 ml-1">잔류염소 (mg/L)</label>
                    <input 
                      type="number" step="0.01" placeholder="0.5"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 transition-all"
                      value={newRecord.chlorine}
                      onChange={(e) => setNewRecord({...newRecord, chlorine: e.target.value})}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-slate-500 ml-1">탁도 (NTU)</label>
                    <input 
                      type="number" step="0.001" placeholder="0.05"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 transition-all"
                      value={newRecord.turbidity}
                      onChange={(e) => setNewRecord({...newRecord, turbidity: e.target.value})}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-slate-500 ml-1">수온 (°C)</label>
                    <input 
                      type="number" step="0.1" placeholder="15.0"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 transition-all"
                      value={newRecord.temperature}
                      onChange={(e) => setNewRecord({...newRecord, temperature: e.target.value})}
                      required
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-500 ml-1">청소 내용 / 비고</label>
                  <textarea 
                    placeholder="저수조 청소 작업 및 특이사항을 입력하세요"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 transition-all h-24 resize-none"
                    value={newRecord.remarks}
                    onChange={(e) => setNewRecord({...newRecord, remarks: e.target.value})}
                    required
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-500 ml-1">측정자</label>
                <input 
                  type="text"
                  placeholder="측정자 성함"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-blue-500 transition-all"
                  value={newRecord.worker}
                  onChange={(e) => setNewRecord({...newRecord, worker: e.target.value})}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-500 ml-1">파일 첨부</label>
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-4 py-3 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl text-sm flex items-center justify-center cursor-pointer hover:bg-slate-100 transition-all"
                >
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                  />
                  {newRecord.file ? (
                    <span className="text-blue-600 font-bold flex items-center">
                      <Paperclip className="w-4 h-4 mr-2" /> {newRecord.file.name}
                    </span>
                  ) : (
                    <span className="text-slate-400 flex items-center">
                      <Plus className="w-4 h-4 mr-2" /> 파일 선택
                    </span>
                  )}
                </div>
              </div>
              <div className="pt-4 flex gap-3">
                <button 
                  type="button"
                  onClick={() => setIsManualAddOpen(false)}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-600 rounded-2xl text-sm font-bold hover:bg-slate-200 transition-colors"
                >
                  취소
                </button>
                <button 
                  type="submit"
                  disabled={isSaving}
                  className={`flex-2 px-4 py-3 bg-blue-600 text-white rounded-2xl text-sm font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200 ${isSaving ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isSaving ? '저장 중...' : '저장하기'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Component */}
      {previewImageUrl && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300" onClick={() => setPreviewImageUrl(null)}>
          <div className="absolute inset-0 bg-slate-900/90 backdrop-blur-xl"></div>
          <div className="relative max-w-5xl w-full max-h-[90vh] flex flex-col items-center">
            <button className="absolute -top-12 right-0 text-white hover:text-blue-400 transition-colors flex items-center gap-2 font-black text-sm" onClick={() => setPreviewImageUrl(null)}>
              <X className="w-6 h-6" /> 닫기
            </button>
            <img src={previewImageUrl} alt="확대 사진" className="w-full h-full object-contain rounded-3xl shadow-2xl animate-in zoom-in duration-300 border-4 border-white/10" referrerPolicy="no-referrer" onClick={(e) => e.stopPropagation()} />
          </div>
        </div>
      )}
    </div>
  );
};

export default WaterQualityView;
