import React, { useState } from 'react';
import { Lock, Unlock, X, KeyRound, ShieldCheck, AlertCircle } from 'lucide-react';
import { getStoredAdminPin, setStoredAdminPin } from '../lib/cacheUtils';

interface PinAuthModalProps {
  isAdmin: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onClose: () => void;
}

const PinAuthModal: React.FC<PinAuthModalProps> = ({ isAdmin, onUnlock, onLock, onClose }) => {
  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [mode, setMode] = useState<'unlock' | 'change'>('unlock');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = getStoredAdminPin();
    if (pinInput.trim() === expected) {
      setErrorMsg('');
      onUnlock();
      onClose();
    } else {
      setErrorMsg('PIN 번호가 일치하지 않습니다.');
    }
  };

  const handleChangePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = getStoredAdminPin();
    if (pinInput.trim() !== expected) {
      setErrorMsg('현재 PIN 번호가 일치하지 않습니다.');
      return;
    }
    if (newPin.trim().length < 4) {
      setErrorMsg('새 PIN 번호는 4자리 이상이어야 합니다.');
      return;
    }
    setStoredAdminPin(newPin.trim());
    setErrorMsg('');
    setSuccessMsg('관리자 PIN이 변경되었습니다.');
    setPinInput('');
    setNewPin('');
    setTimeout(() => {
      setSuccessMsg('');
      setMode('unlock');
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose}></div>

      <div className="relative bg-white w-full max-w-sm rounded-[2rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className={`p-6 text-white flex items-center justify-between ${isAdmin ? 'bg-emerald-600' : 'bg-slate-900'}`}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/15 rounded-xl">
              {isAdmin ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-black text-base tracking-tight">
                {isAdmin ? '관리자 편집 모드 활성' : '관리자 편집 인증'}
              </h3>
              <p className="text-[10px] font-bold uppercase tracking-widest opacity-80">
                {isAdmin ? 'Editor Privileges Active' : 'Viewer Mode Protection'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {isAdmin && mode === 'unlock' ? (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-emerald-900 font-medium leading-relaxed">
                  현재 건물·설비·배관·공지 수정 및 응급알림 발송 권한이 활성화되어 있습니다.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setMode('change')}
                  className="py-3 bg-slate-100 text-slate-700 rounded-xl text-xs font-black hover:bg-slate-200 transition-all flex items-center justify-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5" /> PIN 변경
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLock();
                    onClose();
                  }}
                  className="py-3 bg-rose-600 text-white rounded-xl text-xs font-black hover:bg-rose-700 transition-all flex items-center justify-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" /> 열람 모드 전환
                </button>
              </div>
            </div>
          ) : mode === 'change' ? (
            <form onSubmit={handleChangePinSubmit} className="space-y-3">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">현재 PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-black tracking-widest outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="현재 PIN 입력"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">새 PIN (4자리 이상)</label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-black tracking-widest outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="새 PIN 입력"
                  required
                />
              </div>
              {errorMsg && (
                <p className="text-xs font-bold text-rose-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errorMsg}
                </p>
              )}
              {successMsg && (
                <p className="text-xs font-bold text-emerald-600">{successMsg}</p>
              )}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setMode('unlock')} className="flex-1 py-2.5 bg-slate-100 text-slate-600 rounded-xl text-xs font-black">
                  뒤로
                </button>
                <button type="submit" className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-black hover:bg-blue-700">
                  PIN 저장
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleUnlockSubmit} className="space-y-4">
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                마커 이동, 배관 편집, 시설 제원 수정 등 관리자 기능을 사용하려면 PIN 번호를 입력하세요.
              </p>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                  관리자 PIN (초기값: 1954)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="PIN 4자리 입력"
                  className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-center text-lg font-black tracking-[0.4em] outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              {errorMsg && (
                <p className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" /> {errorMsg}
                </p>
              )}
              <button
                type="submit"
                className="w-full py-3.5 bg-slate-900 text-white rounded-xl text-xs font-black hover:bg-blue-600 transition-all shadow-lg"
              >
                편집 모드 잠금 해제
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default PinAuthModal;
