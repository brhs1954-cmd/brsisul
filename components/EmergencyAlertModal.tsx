
import React, { useState } from 'react';
import { 
  X, 
  AlertOctagon, 
  Send, 
  CheckCircle2, 
  RefreshCw, 
  Megaphone, 
  Building2, 
  Users, 
  AlertTriangle,
  Flame,
  Droplets,
  Zap,
  ShieldAlert,
  MapPin,
  Info
} from 'lucide-react';
import { Hotspot } from '../types';
import { ApiService } from '../api';
import { formatTimestampToKST } from '../lib/dateUtils';

interface EmergencyAlertModalProps {
  facilities: Hotspot[];
  contacts: any[];
  initialFacilityId?: string;
  initialDetailLocation?: string;
  onClose: () => void;
}

const CATEGORIES = [
  { id: 'fire', name: '화재/소방', icon: <Flame className="w-4 h-4 text-rose-500" /> },
  { id: 'water', name: '단수/누수', icon: <Droplets className="w-4 h-4 text-blue-500" /> },
  { id: 'power', name: '단전/정전', icon: <Zap className="w-4 h-4 text-amber-500" /> },
  { id: 'medical', name: '응급환자/의료', icon: <ShieldAlert className="w-4 h-4 text-rose-600" /> },
  { id: 'security', name: '보안/외부침입', icon: <AlertOctagon className="w-4 h-4 text-slate-700" /> },
  { id: 'other', name: '기타 긴급', icon: <AlertTriangle className="w-4 h-4 text-slate-400" /> },
];

const EmergencyAlertModal: React.FC<EmergencyAlertModalProps> = ({
  facilities,
  contacts,
  initialFacilityId = '',
  initialDetailLocation = '',
  onClose,
}) => {
  const [selectedFacility, setSelectedFacility] = useState(initialFacilityId);
  const [detailLocation, setDetailLocation] = useState(initialDetailLocation);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const currentFacility = facilities.find(f => f.id === selectedFacility);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFacility || !selectedCategory) {
      alert('발생 시설과 상황 유형을 선택해주세요.');
      return;
    }

    setIsSubmitting(true);
    try {
      const categoryName = CATEGORIES.find(c => c.id === selectedCategory)?.name || '기타 긴급';
      const facilityName = currentFacility?.name || '알 수 없음';
      const trimmedDetail = detailLocation.trim();
      const locationFull = trimmedDetail ? `${facilityName} (${trimmedDetail})` : facilityName;
      const timestampStr = formatTimestampToKST(new Date());

      await ApiService.submitData({
        org: facilityName,
        category: 'EMERGENCY_ALERT',
        title: `[긴급] [위치: ${locationFull}] ${categoryName} 상황 발생`,
        value: {
          category: categoryName,
          facilityId: selectedFacility,
          facilityName: facilityName,
          detailLocation: trimmedDetail,
          locationFull: locationFull,
          usage: currentFacility?.buildingInfo?.usage || '',
          floors: currentFacility?.buildingInfo?.floors || '',
          address: currentFacility?.buildingInfo?.address || '',
          message: message.trim() || '현장 확인 및 신속한 조치가 필요합니다.',
          timestamp: timestampStr
        }
      });
      
      setIsSuccess(true);
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (error) {
      alert('알림 전송 중 오류가 발생했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"></div>
        <div className="relative bg-white p-12 rounded-[2.5rem] shadow-2xl text-center max-w-sm w-full animate-in zoom-in duration-300">
          <div className="w-24 h-24 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-12 h-12" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 mb-2">알림 전송 완료</h2>
          <p className="text-slate-500 font-medium">모든 담당자에게 응급 상황 및 정확한 발생 위치가 즉시 전달되었습니다.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose}></div>
      
      <div className="relative bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-8 duration-300 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-rose-600 p-6 md:p-8 text-white flex-shrink-0">
          <div className="flex justify-between items-start">
            <div className="flex items-center space-x-4">
              <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-md">
                <AlertOctagon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-black tracking-tight">응급 상황 알림 센터</h2>
                <p className="text-rose-100 text-[10px] font-black uppercase tracking-widest mt-1">Admin Emergency Dispatch</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-all">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-5 overflow-y-auto flex-1">
          <div className="space-y-4">
            {/* Facility Selection */}
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                <Building2 className="w-3.5 h-3.5 inline mr-1 mb-0.5 text-rose-500" /> 발생 시설(건축물) 선택 <span className="text-rose-500">*</span>
              </label>
              <select 
                value={selectedFacility}
                onChange={(e) => setSelectedFacility(e.target.value)}
                className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition-all appearance-none"
                required
              >
                <option value="">발생 시설을 선택하세요</option>
                {facilities.map((f, index) => (
                  <option key={`${f.id}-${index}`} value={f.id}>
                    [{f.id}] {f.name} {f.buildingInfo?.usage ? `(${f.buildingInfo.usage})` : ''}
                  </option>
                ))}
              </select>

              {/* Selected Facility Info Preview Badge */}
              {currentFacility && (
                <div className="mt-2 p-3 bg-rose-50/60 border border-rose-100 rounded-xl flex items-start gap-2.5 text-xs text-slate-700 animate-in fade-in duration-200">
                  <MapPin className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                  <div className="space-y-0.5 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-rose-900">{currentFacility.name}</span>
                      <span className="text-[10px] bg-rose-200/70 text-rose-800 font-black px-1.5 py-0.5 rounded num-arial">ID: {currentFacility.id}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {currentFacility.buildingInfo?.usage ? `용도: ${currentFacility.buildingInfo.usage}` : ''} 
                      {currentFacility.buildingInfo?.floors ? ` · 규모: ${currentFacility.buildingInfo.floors}` : ''}
                      {currentFacility.buildingInfo?.structure ? ` · 구조: ${currentFacility.buildingInfo.structure}` : ''}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Detailed Location Input */}
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                <MapPin className="w-3.5 h-3.5 inline mr-1 mb-0.5 text-rose-500" /> 세부 발생 위치 / 층수·구역 (선택)
              </label>
              <input
                type="text"
                value={detailLocation}
                onChange={(e) => setDetailLocation(e.target.value)}
                placeholder="예: 2층 동편 복도, 지하 1층 보일러실, 1층 식당 주방 등"
                className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition-all placeholder:text-slate-400"
              />
              <p className="text-[10px] text-slate-400 mt-1 ml-1">
                * 상세 위치를 입력하시면 수신자 메일 제목 및 본문에 명확하게 표기됩니다.
              </p>
            </div>

            {/* Emergency Category */}
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                <AlertTriangle className="w-3.5 h-3.5 inline mr-1 mb-0.5 text-rose-500" /> 상황 유형 <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`flex items-center p-3.5 border rounded-2xl transition-all text-left ${
                      selectedCategory === cat.id 
                        ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-400 shadow-sm' 
                        : 'bg-white border-slate-100 hover:border-slate-300'
                    }`}
                  >
                    <div className="mr-2.5">{cat.icon}</div>
                    <span className={`text-xs font-black ${selectedCategory === cat.id ? 'text-rose-600' : 'text-slate-700'}`}>
                      {cat.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Message / Details */}
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                <Megaphone className="w-3.5 h-3.5 inline mr-1 mb-0.5 text-rose-500" /> 현장 상세 내용 및 조치 요구사항
              </label>
              <textarea 
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="현재 발생 상황이나 필요한 대피/통제/조치사항을 구체적으로 기입하세요..."
                className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium text-slate-700 outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition-all h-24 resize-none placeholder:text-slate-400"
              ></textarea>
            </div>
          </div>

          {/* Recipients List */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
             <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center space-x-2">
                  <Users className="w-4 h-4 text-slate-400" />
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">전파 대상자 (<span className="num-arial">{contacts.length}</span>명)</span>
                </div>
                <span className="text-[10px] font-bold text-rose-500">Google info 시트 연동</span>
             </div>
             <div className="flex flex-wrap gap-1.5">
                {contacts.slice(0, 6).map((c, i) => (
                  <span key={i} className="px-2 py-0.5 bg-white border border-slate-200 rounded-md text-[9px] font-bold text-slate-600">
                    {c.manager || c.orgName}
                  </span>
                ))}
                {contacts.length > 6 && <span className="text-[9px] font-bold text-slate-400 self-center">외 {contacts.length - 6}명</span>}
             </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-2">
            <button 
              type="button" 
              onClick={onClose}
              className="flex-1 py-3.5 bg-slate-100 text-slate-600 rounded-2xl font-black text-sm hover:bg-slate-200 transition-all"
            >
              취소
            </button>
            <button 
              type="submit" 
              disabled={isSubmitting}
              className="flex-[2] py-3.5 bg-rose-600 text-white rounded-2xl font-black text-sm shadow-xl shadow-rose-200 hover:bg-rose-700 transition-all flex items-center justify-center disabled:opacity-50"
            >
              {isSubmitting ? <RefreshCw className="w-5 h-5 animate-spin mr-2" /> : <Send className="w-5 h-5 mr-2" />}
              긴급 알림 즉시 전송
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmergencyAlertModal;

