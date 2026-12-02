
import React, { useState, useMemo } from 'react';
import { Equipment } from '../types';
import { 
  Zap, 
  Settings, 
  Search, 
  RefreshCw, 
  Filter, 
  XCircle, 
  LayoutList, 
  ExternalLink, 
  Calendar, 
  FileText, 
  Building2, 
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Maximize2,
  X,
  PlusCircle,
  Eye,
  QrCode,
  Printer
} from 'lucide-react';
import EquipmentEditModal from './EquipmentEditModal';
import QRCodeModal from './QRCodeModal';
import QRBatchPrintModal from './QRBatchPrintModal';
import { getDisplayImageUrl } from '../lib/imageUtils';

interface EquipmentManagerProps {
  equipment: Equipment[];
  onRefresh: () => Promise<void>;
  onViewDetail?: (equipment: Equipment) => void;
}

const EquipmentManager: React.FC<EquipmentManagerProps> = ({ equipment, onRefresh, onViewDetail }) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingEq, setEditingEq] = useState<Equipment | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [qrItem, setQrItem] = useState<Equipment | null>(null);
  const [isBatchQrOpen, setIsBatchQrOpen] = useState(false);

  const filteredEquipment = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return equipment;
    return equipment.filter(eq => {
      const name = (eq.name || '').toLowerCase().trim();
      const id = (eq.id || '').toLowerCase().trim();
      const org = (eq.orgName || '').toLowerCase().trim();
      return name === term || id === term || org === term || name.includes(term);
    });
  }, [equipment, searchQuery]);

  const handleManualSync = async () => {
    setIsSyncing(true);
    await onRefresh();
    setTimeout(() => setIsSyncing(false), 800);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
  };

  const openManual = (url: string) => {
    if (url && url.startsWith('http')) window.open(url, '_blank');
    else alert('등록된 매뉴얼 링크가 없습니다.');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Upper Panel */}
      <div className="bg-white p-5 md:p-8 rounded-3xl md:rounded-[2.5rem] shadow-sm border border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 md:gap-6">
        <div className="flex items-center space-x-4 md:space-x-5">
          <div className="bg-amber-500 p-3 md:p-4 rounded-2xl shadow-xl shadow-amber-100 shrink-0">
            <Zap className="w-6 h-6 md:w-8 md:h-8 text-white" />
          </div>
          <div>
            <h2 className="text-lg md:text-2xl font-black text-slate-900 tracking-tight">지능형 설비(구축물) 자산 관리</h2>
            <p className="text-xs md:text-sm text-slate-500 font-medium mt-1">
              고유 ID 기반으로 정밀 관리되는 보령학사 설비 마스터 리스트입니다.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 md:gap-3">
          <button
            onClick={() => setIsBatchQrOpen(true)}
            className="min-h-[40px] px-4 md:px-5 py-2.5 bg-slate-900 text-white rounded-2xl font-black text-xs hover:bg-blue-600 transition-all flex items-center shadow-lg"
          >
            <Printer className="w-4 h-4 mr-1.5" />
            QR 일괄 인쇄
          </button>
          <button 
            onClick={() => setEditingEq({ id: '', name: '', location: '', orgName: '', installDate: '', specs: '', cycle: '', manualUrl: '', photoUrl: '', asCompany: '', asTel: '', remarks: '', x: 50, y: 50 } as any)}
            className="min-h-[40px] px-4 md:px-5 py-2.5 bg-amber-500 text-white rounded-2xl font-black text-xs hover:bg-amber-600 transition-all flex items-center shadow-lg shadow-amber-100"
          >
            <PlusCircle className="w-4 h-4 mr-1.5" />
            신규 설비 등록
          </button>
          <button onClick={handleManualSync} disabled={isSyncing} className="min-h-[40px] px-4 md:px-5 py-2.5 bg-white text-blue-600 rounded-2xl font-black text-xs border border-blue-100 hover:bg-blue-50 transition-all flex items-center shadow-sm">
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isSyncing ? 'animate-spin' : ''}`} /> 
            시트 동기화
          </button>
          <div className="px-4 md:px-6 py-2 bg-slate-900 text-white rounded-2xl text-center shadow-lg shadow-slate-200 border border-white/10">
             <p className="text-[9px] font-black text-slate-400 uppercase mb-0.5 tracking-widest">Active Assets</p>
             <p className="text-base md:text-lg font-black"><span className="num-arial">{equipment.length}</span> 개</p>
          </div>
        </div>
      </div>

      {/* Search Engine UI */}
      <div className="bg-white p-4 md:p-5 rounded-2xl md:rounded-[1.5rem] shadow-sm border border-slate-100 flex flex-col md:flex-row items-center gap-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-amber-500" />
          <input 
            type="text" 
            placeholder="설비명, 고유 ID, 관리주체 검색..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-12 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all shadow-inner"
          />
          {searchQuery && (
            <button onClick={handleClearSearch} className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-slate-200 hover:bg-slate-300 rounded-full transition-all">
              <XCircle className="w-4 h-4 text-slate-500" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Card List */}
      <div className="md:hidden space-y-3">
        {filteredEquipment.length > 0 ? (
          filteredEquipment.map((eq, index) => {
            const displayImageUrl = getDisplayImageUrl(eq.photoUrl);
            return (
              <div key={`${eq.id}-m-${index}`} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => displayImageUrl && setPreviewImageUrl(displayImageUrl)}
                      className="w-12 h-12 bg-slate-100 rounded-xl overflow-hidden flex items-center justify-center border border-slate-200 shrink-0"
                    >
                      {displayImageUrl ? (
                        <img src={displayImageUrl} alt={eq.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <Settings className="w-5 h-5 text-slate-300" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                        <span className="num-arial">{eq.id}</span>
                        <span>·</span>
                        <span className="text-blue-600 truncate">{eq.orgName || '미지정'}</span>
                      </div>
                      <h3 className="text-sm font-black text-slate-900 truncate">{eq.name}</h3>
                      <p className="text-xs text-slate-500 truncate">주기: <span className="num-arial">{eq.cycle || '-'}</span> · 설치: <span className="num-arial">{eq.installDate || '-'}</span></p>
                    </div>
                  </div>
                  <button
                    onClick={() => setQrItem(eq)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-slate-100 text-slate-600 hover:bg-amber-100 hover:text-amber-700 rounded-xl shrink-0"
                    title="QR 코드"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                </div>
                {eq.specs && <p className="text-xs text-slate-600 line-clamp-2 pt-2 border-t border-slate-100">{eq.specs}</p>}
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => onViewDetail?.(eq)}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center bg-slate-100 text-slate-700 rounded-xl hover:bg-blue-600 hover:text-white font-black text-xs"
                  >
                    <Eye className="w-3.5 h-3.5 mr-1.5" /> 상세보기
                  </button>
                  <button
                    onClick={() => setEditingEq(eq)}
                    className="min-h-[40px] px-4 inline-flex items-center justify-center bg-slate-100 text-slate-700 rounded-xl hover:bg-amber-100 font-black text-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5 mr-1" /> 수정
                  </button>
                  <button
                    onClick={() => openManual(eq.manualUrl)}
                    className="min-h-[40px] px-4 inline-flex items-center justify-center bg-slate-900 text-white rounded-xl hover:bg-amber-600 font-black text-xs"
                  >
                    매뉴얼
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm font-bold text-slate-400">
            일치하는 설비가 없습니다.
          </div>
        )}
      </div>

      {/* Equipment Table */}
      <div className="hidden md:block bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1060px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-4 lg:px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center w-20 whitespace-nowrap">고유 ID</th>
                <th className="px-4 lg:px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">설비 기본 정보</th>
                <th className="px-4 lg:px-5 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">관리주체</th>
                <th className="px-4 lg:px-5 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">설치 및 주기</th>
                <th className="px-4 lg:px-5 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">주요 제원</th>
                <th className="px-3 lg:px-4 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center whitespace-nowrap">QR</th>
                <th className="px-4 lg:px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right whitespace-nowrap">기능</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredEquipment.length > 0 ? (
                filteredEquipment.map((eq, index) => {
                  const displayImageUrl = getDisplayImageUrl(eq.photoUrl);
                  return (
                    <tr key={`${eq.id}-${index}`} className="hover:bg-amber-50/20 transition-all group animate-in fade-in slide-in-from-left-2 duration-300">
                      <td className="px-4 lg:px-6 py-5 text-center whitespace-nowrap">
                        <span className="inline-block px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-black tracking-tighter group-hover:bg-amber-100 group-hover:text-amber-700 transition-colors num-arial whitespace-nowrap">
                          {eq.id}
                        </span>
                      </td>
                      <td className="px-4 lg:px-6 py-5">
                        <div className="flex items-center">
                          <button 
                            onClick={() => displayImageUrl && setPreviewImageUrl(displayImageUrl)}
                            className="w-14 h-14 bg-slate-100 rounded-2xl mr-3.5 overflow-hidden flex items-center justify-center border border-slate-200 group-hover:border-amber-400 group-hover:shadow-lg transition-all shadow-inner relative cursor-zoom-in shrink-0"
                            title="사진 크게 보기"
                          >
                            {displayImageUrl ? (
                              <img 
                                src={displayImageUrl} 
                                alt={eq.name} 
                                className="w-full h-full object-cover" 
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  e.currentTarget.parentElement?.querySelector('.fallback-icon')?.classList.remove('hidden');
                                }}
                              />
                            ) : null}
                            <div className={`fallback-icon ${displayImageUrl ? 'hidden' : ''}`}>
                               <Settings className="w-6 h-6 text-slate-300" />
                            </div>
                            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                               <Maximize2 className="w-5 h-5 text-white" />
                            </div>
                          </button>
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-black text-slate-800 tracking-tight group-hover:text-amber-700 transition-colors whitespace-nowrap">{eq.name}</span>
                            <span className="text-[10px] font-bold text-slate-400 mt-0.5 uppercase tracking-tighter whitespace-nowrap">Asset Registry Active</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 lg:px-5 py-5 whitespace-nowrap">
                        <div className="inline-flex items-center text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-100 whitespace-nowrap">
                          <Building2 className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                          {eq.orgName || '미지정'}
                        </div>
                      </td>
                      <td className="px-4 lg:px-5 py-5 whitespace-nowrap">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center text-[11px] font-bold text-slate-600 num-arial whitespace-nowrap">
                            <Calendar className="w-3.5 h-3.5 mr-2 text-slate-300 shrink-0" />
                            {eq.installDate || '-'}
                          </div>
                          <div className="flex items-center text-[11px] font-bold text-amber-600 whitespace-nowrap">
                            <RefreshCw className="w-3.5 h-3.5 mr-2 text-amber-400 shrink-0" />
                            주기: <span className="num-arial ml-1">{eq.cycle || '-'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 lg:px-5 py-5">
                        <p className="text-[11px] font-medium text-slate-500 line-clamp-2 max-w-[200px] leading-relaxed">
                          {eq.specs || '제원 정보 없음'}
                        </p>
                      </td>
                      <td className="px-3 lg:px-4 py-5 text-center whitespace-nowrap">
                        <button 
                          onClick={() => setQrItem(eq)}
                          className="p-2.5 bg-slate-100 text-slate-500 hover:bg-amber-100 hover:text-amber-600 rounded-xl transition-all shadow-sm shrink-0"
                          title="설비 및 시설물 QR 코드 생성"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                      </td>
                      <td className="px-4 lg:px-6 py-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end space-x-2 whitespace-nowrap">
                          <button 
                            onClick={() => onViewDetail?.(eq)}
                            className="inline-flex items-center px-3 py-2 bg-slate-100 text-slate-500 rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-sm font-black text-[11px] whitespace-nowrap shrink-0"
                            title="설비 상세 정보 보기"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1.5 shrink-0" /> 상세보기
                          </button>
                          <button 
                            onClick={() => setEditingEq(eq)}
                            className="p-2.5 bg-slate-100 text-slate-500 hover:bg-amber-100 hover:text-amber-600 rounded-xl transition-all shadow-sm shrink-0"
                            title="수정 및 사진 업로드"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => openManual(eq.manualUrl)}
                            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-[11px] font-black hover:bg-amber-600 transition-all shadow-md active:scale-95 inline-flex items-center whitespace-nowrap shrink-0"
                          >
                            <FileText className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                            매뉴얼
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-40 text-center text-slate-400">
                    일치하는 설비가 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {qrItem && (
        <QRCodeModal 
          title={qrItem.name} 
          id={qrItem.id} 
          type="equipment" 
          onClose={() => setQrItem(null)} 
        />
      )}

      {isBatchQrOpen && (
        <QRBatchPrintModal
          title="주요 설비 자산"
          items={filteredEquipment.map(eq => ({
            id: eq.id,
            title: eq.name,
            subtitle: `${eq.orgName || ''} ${eq.location || ''}`.trim(),
            type: 'equipment'
          }))}
          onClose={() => setIsBatchQrOpen(false)}
        />
      )}

      {/* Photo Lightbox (확대 팝업) */}
      {previewImageUrl && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300"
          onClick={() => setPreviewImageUrl(null)}
        >
          <div className="absolute inset-0 bg-slate-900/90 backdrop-blur-xl"></div>
          <div className="relative max-w-5xl w-full max-h-[90vh] flex flex-col items-center">
            <button 
              className="absolute -top-12 right-0 text-white hover:text-amber-400 transition-colors flex items-center gap-2 font-black text-sm"
              onClick={() => setPreviewImageUrl(null)}
            >
              <X className="w-6 h-6" /> 닫기
            </button>
            <img 
              src={previewImageUrl} 
              alt="설비 확대 사진" 
              className="w-full h-full object-contain rounded-3xl shadow-2xl animate-in zoom-in duration-300 border-4 border-white/10"
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
            />
            <div className="mt-6 text-white/50 text-xs font-bold uppercase tracking-[0.2em]">
              Boryeong Haksa Asset Master View
            </div>
          </div>
        </div>
      )}

      {editingEq && (
        <EquipmentEditModal 
          equipment={editingEq} 
          onClose={() => setEditingEq(null)} 
          onSave={async () => {
            await onRefresh();
            setEditingEq(null);
          }} 
        />
      )}
    </div>
  );
};

export default EquipmentManager;
