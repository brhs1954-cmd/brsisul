import React, { useState } from 'react';
import {
  Hotspot,
  FacilityStatus,
  FacilityDocument,
  ManagementLog,
} from '../types';
import { getCurrentKSTDateString } from '../lib/dateUtils';
import { getDisplayImageUrl as getDriveImageUrl } from '../lib/imageUtils';
import { ApiService } from '../api';
import {
  X,
  Calendar,
  Clipboard,
  User,
  ChevronRight,
  FileText,
  FileImage,
  FileCode,
  Plus,
  ExternalLink,
  FolderOpen,
  Info,
  MapPin,
  Ruler,
  Layers,
  DollarSign,
  Image as ImageIcon,
  ShieldCheck,
  DownloadCloud,
  ArrowUpRight,
  QrCode,
  AlertOctagon,
  Save,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import QRCodeModal from './QRCodeModal';

interface FacilityDetailModalProps {
  facility: Hotspot;
  isAdmin?: boolean;
  onClose: () => void;
  onUpdate: (facility: Hotspot) => void;
  onStatusChange?: (facilityId: string, status: FacilityStatus) => Promise<void>;
  onTriggerEmergency?: (facility: Hotspot) => void;
}

const DRIVE_URL = 'https://drive.google.com/drive/folders/1zI3PIOGZ-PT04wOiNOi5A1Fupzh5_ZyP?usp=drive_link';

const FacilityDetailModal: React.FC<FacilityDetailModalProps> = ({
  facility,
  isAdmin = true,
  onClose,
  onUpdate,
  onStatusChange,
  onTriggerEmergency,
}) => {
  const [showAddLogForm, setShowAddLogForm] = useState(false);
  const [logDesc, setLogDesc] = useState('');
  const [logWorker, setLogWorker] = useState('');
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);

  const [showAddDocForm, setShowAddDocForm] = useState(false);
  const [docName, setDocName] = useState('');
  const [docUrl, setDocUrl] = useState('');

  const [showQR, setShowQR] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [noticeToast, setNoticeToast] = useState<string | null>(null);

  const info = facility.buildingInfo;

  const showToast = (msg: string) => {
    setNoticeToast(msg);
    setTimeout(() => setNoticeToast(null), 2600);
  };

  const getFileIcon = (type: string) => {
    switch (type) {
      case 'pdf':
        return <FileText className="w-5 h-5 text-rose-500" />;
      case 'image':
        return <FileImage className="w-5 h-5 text-blue-500" />;
      case 'dwg':
        return <FileCode className="w-5 h-5 text-emerald-500" />;
      default:
        return <FileText className="w-5 h-5 text-slate-400" />;
    }
  };

  const handleSubmitDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;
    const lower = docName.toLowerCase();
    const type = lower.endsWith('.pdf') ? 'pdf' : lower.endsWith('.dwg') ? 'dwg' : 'image';
    const newDoc: FacilityDocument = {
      id: `doc-${Date.now()}`,
      name: docName.trim(),
      type: type as any,
      url: docUrl.trim().startsWith('http') ? docUrl.trim() : DRIVE_URL,
      uploadDate: getCurrentKSTDateString(),
    };
    const updatedFacility = { ...facility, documents: [newDoc, ...(facility.documents || [])] };
    onUpdate(updatedFacility);
    setDocName('');
    setDocUrl('');
    setShowAddDocForm(false);
    showToast('문서 항목이 등록되었습니다.');
  };

  const handleSubmitHistory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logDesc.trim() || !logWorker.trim()) return;

    const newLog: ManagementLog = {
      id: `log-${Date.now()}`,
      date: getCurrentKSTDateString(),
      type: 'maintenance',
      description: logDesc.trim(),
      worker: logWorker.trim(),
    };

    const updatedFacility = {
      ...facility,
      history: [newLog, ...(facility.history || [])],
    };

    onUpdate(updatedFacility);
    setLogDesc('');
    setLogWorker('');
    setShowAddLogForm(false);
    showToast('관리 이력이 저장되었습니다.');
  };

  const handleAiPhotoRead = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsAiAnalyzing(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataUrl = reader.result as string;
          const res = await ApiService.analyzeImageWithAI(dataUrl, 'maintenance', file.type);
          const summary = [res.title, res.summary].filter(Boolean).join(' - ');
          if (summary) setLogDesc(summary);
          if (res.worker) setLogWorker(res.worker);
          showToast('AI가 현장 사진 내용을 자동 입력했습니다.');
        } catch (err: any) {
          showToast(err?.message || 'AI 분석 실패');
        } finally {
          setIsAiAnalyzing(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setIsAiAnalyzing(false);
    }
  };

  const handleStatusSelect = async (newStatus: FacilityStatus) => {
    if (!onStatusChange || newStatus === facility.status) return;
    setStatusUpdating(true);
    try {
      await onStatusChange(facility.id, newStatus);
      showToast(`시설 상태가 "${newStatus}"(으)로 변경되었습니다.`);
    } finally {
      setStatusUpdating(false);
    }
  };

  const imageUrl = getDriveImageUrl(info?.photoUrl);

  const openLink = (url?: string) => {
    if (url && url.startsWith('http')) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      showToast('등록된 링크가 없습니다.');
    }
  };

  const formatCurrency = (val?: string | number) => {
    if (val === undefined || val === null || val === '') return '정보 없음';
    const strVal = String(val);
    const numOnly = strVal.replace(/[^0-9]/g, '');
    if (!numOnly) return strVal;
    return Number(numOnly).toLocaleString() + ' 원';
  };

  const statusBadgeClass =
    facility.status === FacilityStatus.NORMAL
      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
      : facility.status === FacilityStatus.URGENT
      ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
      : 'bg-amber-500/20 border-amber-400/40 text-amber-300';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={onClose}></div>

      <div className="relative bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col max-h-[92dvh]">
        {/* Modal Header */}
        <div className="bg-slate-900 px-4 py-4 sm:px-6 sm:py-5 text-white flex items-center justify-between flex-shrink-0 gap-2">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
            <div className="bg-blue-600 p-2 sm:p-2.5 rounded-xl shadow-lg shadow-blue-900/20 shrink-0">
              <Info className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black tracking-tight truncate">{facility.name}</h2>
                <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase border shrink-0 ${statusBadgeClass}`}>
                  {facility.status}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5 truncate">
                Facility Master Control · ID: <span className="num-arial">{facility.id}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => setShowQR(true)}
              className="px-2.5 sm:px-3 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-[11px] font-black flex items-center gap-1.5 transition-colors"
              title="QR 코드 보기"
            >
              <QrCode className="w-4 h-4" />
              <span className="hidden sm:inline">QR</span>
            </button>
            {onTriggerEmergency && (
              <button
                onClick={() => onTriggerEmergency(facility)}
                className="px-2.5 sm:px-3 py-2 bg-rose-600 hover:bg-rose-500 rounded-xl text-[11px] font-black flex items-center gap-1.5 transition-colors"
                title="응급알림"
              >
                <AlertOctagon className="w-4 h-4" />
                <span className="hidden sm:inline">응급알림</span>
              </button>
            )}
            <button
              onClick={() => onClose()}
              className="p-2 hover:bg-white/10 rounded-full transition-colors ml-0.5 sm:ml-1"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>
        </div>

        {noticeToast && (
          <div className="bg-blue-600 text-white text-xs font-black px-4 sm:px-6 py-2 text-center animate-in fade-in">
            {noticeToast}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 sm:space-y-6 flex-1 bg-[#F8FAFC]">
          {/* 관리자 상태 변경 바 */}
          {isAdmin && onStatusChange && (
            <div className="bg-white px-5 py-3.5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                실시간 운영 상태 변경
              </span>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(FacilityStatus).map((st) => (
                  <button
                    key={st}
                    disabled={statusUpdating}
                    onClick={() => handleStatusSelect(st)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition-all ${
                      facility.status === st
                        ? st === FacilityStatus.NORMAL
                          ? 'bg-emerald-600 text-white'
                          : st === FacilityStatus.URGENT
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-500 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 상단 사진 및 기본 정보 섹션 */}
          <section className="flex flex-col md:flex-row gap-6">
            <div className="w-full md:w-72 flex-shrink-0">
              <div className="relative aspect-[4/3] md:aspect-square bg-slate-100 rounded-3xl border border-slate-200 overflow-hidden shadow-sm group">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={facility.name}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-500"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-slate-300">
                    <ImageIcon className="w-12 h-12 mb-2 opacity-20" />
                    <span className="text-[10px] font-black uppercase tracking-tighter">No Photo</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-4">
              <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center">
                <Info className="w-4 h-4 mr-2 text-blue-500" /> 건축물 주요 제원 및 자산 정보
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <div className="flex items-center text-blue-600 mb-1">
                    <MapPin className="w-4 h-4 mr-2" />
                    <span className="text-[10px] font-black uppercase tracking-tight">Location & Usage</span>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <p className="text-[9px] text-slate-400 font-bold mb-0.5">건축물 소재지</p>
                      <p className="text-xs font-bold text-slate-800 leading-tight">{info?.address || '정보 없음'}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-[9px] text-slate-400 font-bold mb-0.5">주요 용도</p>
                        <p className="text-xs font-bold text-slate-800">{info?.usage || '정보 없음'}</p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-400 font-bold mb-0.5">구조 형식</p>
                        <p className="text-xs font-bold text-slate-800">{info?.structure || '-'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <div className="flex items-center text-emerald-600 mb-1">
                    <Ruler className="w-4 h-4 mr-2" />
                    <span className="text-[10px] font-black uppercase tracking-tight">Scale & Safety</span>
                  </div>
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-[9px] text-slate-400 font-bold mb-0.5">연면적</p>
                        <p className="text-xs font-bold text-slate-800 num-arial">{info?.area || '-'}</p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-400 font-bold mb-0.5">규모 (층수)</p>
                        <p className="text-xs font-bold text-slate-800 num-arial">{info?.floors || '-'}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-[9px] text-slate-400 font-bold mb-0.5">안전 등급</p>
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded text-[10px] font-black">
                          {info?.safetyGrade || 'A'} 등급
                        </span>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-400 font-bold mb-0.5">최종 점검일</p>
                        <p className="text-xs font-bold text-slate-800 num-arial">{info?.lastSafetyCheck || '-'}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 자산 가치 별도 섹션 */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center text-amber-600 mb-1">
                <DollarSign className="w-4 h-4 mr-2" />
                <span className="text-[10px] font-black uppercase tracking-tight">Valuation</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                <div className="flex-1">
                  <p className="text-[9px] text-slate-400 font-bold mb-0.5">평가액 (Valuation)</p>
                  <p className="text-sm font-black text-slate-800 num-arial">{formatCurrency(info?.valuation)}</p>
                </div>
                <div className="flex-1">
                  <p className="text-[9px] text-slate-400 font-bold mb-0.5">장부가액 (Book Value)</p>
                  <p className="text-sm font-black text-amber-600 num-arial">{formatCurrency(info?.bookValue)}</p>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center text-blue-600 mb-1">
                <Layers className="w-4 h-4 mr-2" />
                <span className="text-[10px] font-black uppercase tracking-tight">Building Specs</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[9px] text-slate-400 font-bold mb-0.5">지붕구조</p>
                  <p className="text-xs font-bold text-slate-800">{info?.roofType || '-'}</p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-400 font-bold mb-0.5">냉난방방식</p>
                  <p className="text-xs font-bold text-slate-800">{info?.heatingType || '-'}</p>
                </div>
              </div>
            </div>
          </section>

          {/* 도면 및 대장 (디지털 자산 버튼) */}
          <section className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">
            <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center">
              <ImageIcon className="w-4 h-4 mr-2 text-emerald-500" /> 도면 및 대장 (디지털 자산)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                onClick={() => openLink(info?.floorPlanUrl)}
                className="flex items-center justify-between p-4 bg-blue-50 border border-blue-100 rounded-2xl hover:bg-blue-100 transition-all group"
              >
                <div className="flex items-center">
                  <ImageIcon className="w-5 h-5 text-blue-600 mr-3" />
                  <span className="text-[11px] font-black text-blue-900 uppercase">평면도 (U)</span>
                </div>
                <ExternalLink className="w-4 h-4 text-blue-400 group-hover:scale-110 transition-transform" />
              </button>
              <button
                onClick={() => openLink(info?.registrationTranscriptUrl)}
                className="flex items-center justify-between p-4 bg-emerald-50 border border-emerald-100 rounded-2xl hover:bg-emerald-100 transition-all group"
              >
                <div className="flex items-center">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 mr-3" />
                  <span className="text-[11px] font-black text-emerald-900 uppercase">등기부등본 (W)</span>
                </div>
                <DownloadCloud className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
              </button>
              <button
                onClick={() => openLink(info?.buildingLedgerUrl)}
                className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-2xl hover:bg-slate-100 transition-all group"
              >
                <div className="flex items-center">
                  <FileText className="w-5 h-5 text-slate-600 mr-3" />
                  <span className="text-[11px] font-black text-slate-900 uppercase">건축물대장 (V)</span>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 group-hover:scale-110 transition-transform" />
              </button>
            </div>
          </section>

          <div className="grid md:grid-cols-2 gap-8">
            {/* 최근 관리 이력 + 인라인 추가 폼 */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center">
                  <Clipboard className="w-4 h-4 mr-1.5 text-blue-500" /> 최근 관리 이력
                </h3>
                <button
                  onClick={() => setShowAddLogForm((v) => !v)}
                  className="text-[10px] font-black text-blue-600 flex items-center bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-colors"
                >
                  <Plus className="w-3 h-3 mr-1" /> 점검/보수 등록
                </button>
              </div>

              {showAddLogForm && (
                <form onSubmit={handleSubmitHistory} className="mb-4 p-4 bg-white border border-blue-200 rounded-2xl shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-blue-600 uppercase">현장 점검 이력 작성</span>
                    <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 text-white rounded-lg text-[10px] font-black hover:bg-blue-600 transition-colors">
                      {isAiAnalyzing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                      {isAiAnalyzing ? '사진 분석 중...' : '사진 AI 자동입력'}
                      <input type="file" accept="image/*" className="hidden" onChange={handleAiPhotoRead} disabled={isAiAnalyzing} />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={logDesc}
                    onChange={(e) => setLogDesc(e.target.value)}
                    placeholder="점검 또는 보수 작업 내용..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={logWorker}
                      onChange={(e) => setLogWorker(e.target.value)}
                      placeholder="작업자/담당자"
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-black hover:bg-blue-700 flex items-center gap-1"
                    >
                      <Save className="w-3.5 h-3.5" /> 저장
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {facility.history.length > 0 ? (
                  facility.history.map((log, index) => (
                    <div key={`${log.id}-${index}`} className="flex space-x-3 p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                      <div className="bg-blue-50 text-blue-600 p-2.5 h-fit rounded-xl">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-bold text-slate-800 leading-snug">{log.description}</p>
                        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                          <span className="font-semibold num-arial">{log.date}</span>
                          <span className="flex items-center font-bold text-slate-400 uppercase tracking-tighter">
                            <User className="w-3 h-3 mr-1" /> {log.worker}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic py-2">등록된 이력이 없습니다.</p>
                )}
              </div>
            </section>

            {/* 기타 드라이브 문서 + 인라인 추가 폼 */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center">
                  <FolderOpen className="w-4 h-4 mr-1.5 text-blue-500" /> 기타 드라이브 문서
                </h3>
                <button
                  onClick={() => setShowAddDocForm((v) => !v)}
                  className="text-[10px] font-black text-blue-600 flex items-center bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-colors"
                >
                  <Plus className="w-3 h-3 mr-1" /> 문서 추가
                </button>
              </div>

              {showAddDocForm && (
                <form onSubmit={handleSubmitDoc} className="mb-4 p-4 bg-white border border-blue-200 rounded-2xl shadow-sm space-y-2.5">
                  <input
                    type="text"
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder="문서명 (예: 전기안전점검표.pdf)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={docUrl}
                      onChange={(e) => setDocUrl(e.target.value)}
                      placeholder="Google Drive 공유 링크 (선택)"
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-black hover:bg-blue-600"
                    >
                      등록
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {facility.documents && facility.documents.length > 0 ? (
                  facility.documents.map((doc, index) => (
                    <div
                      key={`${doc.id}-${index}`}
                      onClick={() => openLink(doc.url)}
                      className="flex items-center p-3 bg-white border border-slate-200 rounded-xl shadow-sm hover:border-blue-400 transition-all cursor-pointer group"
                    >
                      <div className="p-2 bg-slate-50 rounded-lg mr-3">{getFileIcon(doc.type)}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-bold text-slate-800 truncate">{doc.name}</p>
                        <p className="text-[9px] text-slate-400 num-arial">{doc.uploadDate}</p>
                      </div>
                      <ArrowUpRight className="w-3 h-3 text-slate-300 group-hover:text-blue-500 transition-all" />
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center bg-white border border-dashed border-slate-200 rounded-2xl">
                    <p className="text-xs text-slate-400 font-medium">기타 등록된 문서가 없습니다.</p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-white px-4 py-3.5 sm:p-5 border-t border-slate-100 flex justify-between items-center gap-2 sm:gap-3 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 sm:px-6 py-2.5 text-xs font-black text-slate-500 hover:bg-slate-100 rounded-2xl transition-all"
          >
            모달 닫기
          </button>
          <button
            onClick={() => setShowAddLogForm(true)}
            className="px-4 sm:px-6 py-2.5 text-xs font-black bg-blue-600 text-white rounded-2xl shadow-xl shadow-blue-200 hover:bg-blue-700 transition-all flex items-center"
          >
            현장 점검 기록 추가 <ChevronRight className="w-4 h-4 ml-1" />
          </button>
        </div>
      </div>

      {showQR && (
        <QRCodeModal title={facility.name} id={facility.id} type="building" onClose={() => setShowQR(false)} />
      )}
    </div>
  );
};

export default FacilityDetailModal;
