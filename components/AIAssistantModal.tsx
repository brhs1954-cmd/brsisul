import React, { useState } from 'react';
import { X, Sparkles, Send, RefreshCw, AlertCircle, Building2 } from 'lucide-react';
import { ApiService } from '../api';
import { Hotspot, Equipment, Vehicle, Notice } from '../types';
import { InspectionAlert } from '../lib/inspectionUtils';

interface AIAssistantModalProps {
  facilities: Hotspot[];
  equipment: Equipment[];
  vehicles: Vehicle[];
  waterLogs: any[];
  constructionLogs: any[];
  constructionResultsLogs: any[];
  landscapingLogs: any[];
  notices: Notice[];
  alerts: InspectionAlert[];
  onClose: () => void;
}

const SAMPLE_QUESTIONS = [
  '지금 기한이 임박했거나 지난 법정·정기 점검 항목을 요약해줘',
  '최근 수질 측정 기록 중 법정 기준치에 근접하거나 특이사항이 있는 곳은?',
  '최근 공사 실적과 주요 사업별 집행 금액을 시설별로 정리해줘',
  '보령학사 전체 차량 현황과 차기 검사 예정일을 알려줘',
];

const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  facilities,
  equipment,
  vehicles,
  waterLogs,
  constructionLogs,
  constructionResultsLogs,
  landscapingLogs,
  notices,
  alerts,
  onClose,
}) => {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildContextSummary = () => ({
    facilities: facilities.map((f) => ({
      id: f.id,
      name: f.name,
      status: f.status,
      usage: f.buildingInfo?.usage,
      floors: f.buildingInfo?.floors,
      area: f.buildingInfo?.area,
      safetyGrade: f.buildingInfo?.safetyGrade,
      lastSafetyCheck: f.buildingInfo?.lastSafetyCheck,
      recentHistory: (f.history || []).slice(0, 5),
    })),
    equipment: equipment.slice(0, 60).map((e) => ({
      id: e.id,
      name: e.name,
      orgName: e.orgName,
      location: e.location,
      cycle: e.cycle,
      installDate: e.installDate,
      asCompany: e.asCompany,
      asTel: e.asTel,
      remarks: e.remarks,
    })),
    vehicles: vehicles.map((v) => ({
      plateNumber: v.plateNumber,
      model: v.model,
      orgName: v.orgName,
      lastInspection: v.lastInspection,
      nextInspection: v.nextInspection,
      mileage: v.mileage,
    })),
    waterLogs: waterLogs.slice(0, 40),
    constructionLogs: constructionLogs.slice(0, 40),
    constructionResults: constructionResultsLogs.slice(0, 40),
    landscapingLogs: landscapingLogs.slice(0, 30),
    notices: notices.slice(0, 10),
    upcomingAlerts: alerts.slice(0, 20),
  });

  const handleAsk = async (q?: string) => {
    const queryText = (q ?? question).trim();
    if (!queryText || isLoading) return;

    setMessages((prev) => [...prev, { role: 'user', text: queryText }]);
    if (!q) setQuestion('');
    setIsLoading(true);
    setError(null);

    try {
      const answer = await ApiService.queryAI(queryText, buildContextSummary());
      setMessages((prev) => [...prev, { role: 'assistant', text: answer }]);
    } catch (err: any) {
      setError(err?.message || 'AI 응답을 가져오는 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={onClose}></div>

      <div className="relative bg-white w-full max-w-2xl rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-in zoom-in-95 duration-200">
        <div className="bg-slate-900 px-6 py-5 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600 rounded-xl shadow-lg">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-lg tracking-tight">AI 시설물 브리핑 비서</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                Real-Time Sheet Data Intelligence
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 bg-slate-50 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-black text-slate-800 mb-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  연동된 시설·설비·수질·차량·공사 데이터를 바탕으로 답변합니다
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  궁금한 이력, 점검 일정, 공사 내역, 수질 수치를 자연어로 물어보세요.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {SAMPLE_QUESTIONS.map((sample, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleAsk(sample)}
                    className="text-left p-3.5 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-xl text-xs font-bold text-slate-700 transition-all"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-white border border-slate-200 text-slate-800 font-medium shadow-sm'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 px-2">
              <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
              구글 시트 데이터를 분석하여 정리하는 중...
            </div>
          )}

          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="p-4 bg-white border-t border-slate-100 flex items-center gap-2.5 flex-shrink-0"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="예: 올해 정심원 공사 내역과 다가오는 차량 검사 알려줘"
            className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={isLoading || !question.trim()}
            className="px-4 py-3 bg-blue-600 text-white rounded-xl text-xs font-black hover:bg-blue-700 transition-all disabled:opacity-50 flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" />
            질문
          </button>
        </form>
      </div>
    </div>
  );
};

export default AIAssistantModal;
