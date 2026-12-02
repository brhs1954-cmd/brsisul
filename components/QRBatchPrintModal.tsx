import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Printer, CheckSquare, Square } from 'lucide-react';

export interface QRBatchItem {
  id: string;
  title: string;
  subtitle?: string;
  type: 'building' | 'equipment';
}

interface QRBatchPrintModalProps {
  title: string;
  items: QRBatchItem[];
  onClose: () => void;
}

const QRBatchPrintModal: React.FC<QRBatchPrintModalProps> = ({ title, items, onClose }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => items.map((i) => i.id));

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === items.length) setSelectedIds([]);
    else setSelectedIds(items.map((i) => i.id));
  };

  const selectedItems = items.filter((i) => selectedIds.includes(i.id));

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 print:static print:p-0 print:block">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md print:hidden" onClick={onClose}></div>

      <div className="relative bg-white w-full max-w-5xl rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:shadow-none print:rounded-none">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between print:hidden">
          <div>
            <h3 className="font-black text-slate-900 text-lg">{title} — QR 라벨 일괄 인쇄</h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              인쇄할 대상을 선택한 뒤 인쇄하기를 누르면 A4 라벨 규격으로 출력됩니다. ({selectedItems.length}/{items.length} 선택됨)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleAll}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black transition-all flex items-center gap-1.5"
            >
              {selectedIds.length === items.length ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4" />}
              전체 선택/해제
            </button>
            <button
              onClick={() => window.print()}
              disabled={selectedItems.length === 0}
              className="px-4 py-2 bg-slate-900 hover:bg-blue-600 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              <Printer className="w-4 h-4" /> A4 인쇄하기
            </button>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1 bg-slate-50 print:bg-white print:p-2 print:overflow-visible">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 print:grid-cols-3 print:gap-3">
            {items.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              const qrUrl = `${window.location.origin}${window.location.pathname}#${item.type}?id=${encodeURIComponent(item.id)}`;
              return (
                <div
                  key={`${item.type}-${item.id}`}
                  onClick={() => toggleItem(item.id)}
                  className={`bg-white p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col items-center text-center break-inside-avoid ${
                    isSelected
                      ? 'border-blue-500 shadow-sm print:border-slate-300'
                      : 'border-slate-100 opacity-40 print:hidden'
                  }`}
                >
                  <div className="w-full flex items-center justify-between mb-2 print:hidden">
                    <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider">
                      {item.type === 'building' ? 'BUILDING' : 'EQUIPMENT'}
                    </span>
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-300" />
                    )}
                  </div>
                  <QRCodeSVG value={qrUrl} size={120} level="M" includeMargin={true} />
                  <h4 className="mt-2 text-sm font-black text-slate-900 leading-tight line-clamp-1">{item.title}</h4>
                  <p className="text-[10px] font-bold text-slate-500 mt-0.5">ID: {item.id}</p>
                  {item.subtitle && (
                    <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{item.subtitle}</p>
                  )}
                  <span className="mt-2 text-[8px] font-black text-slate-400 uppercase tracking-widest">
                    보령학사 시설물 통합관리
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default QRBatchPrintModal;
