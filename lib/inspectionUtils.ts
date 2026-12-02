import { Hotspot, Vehicle, Equipment } from '../types';

export interface InspectionAlert {
  id: string;
  category: 'vehicle' | 'building' | 'water' | 'equipment';
  title: string;
  targetName: string;
  dueDate: string;
  daysRemaining: number; // negative = overdue
  severity: 'overdue' | 'urgent' | 'upcoming';
  detail: string;
}

function parseDateSafe(input?: string): Date | null {
  if (!input) return null;
  const trimmed = String(input).trim();
  if (!trimmed || trimmed === '-' || trimmed === '미정') return null;
  const normalized = trimmed.replace(/\./g, '-').slice(0, 10);
  const d = new Date(normalized);
  if (isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

function parseCycleDays(cycle?: string): number | null {
  if (!cycle) return null;
  const c = cycle.replace(/\s+/g, '');
  if (c.includes('매일') || c.includes('일간')) return 1;
  if (c.includes('주간') || c.includes('매주')) return 7;
  if (c.includes('반기') || c.includes('6개월')) return 180;
  if (c.includes('분기') || c.includes('3개월')) return 90;
  if (c.includes('매월') || c.includes('월간') || c.includes('1개월')) return 30;
  if (c.includes('연간') || c.includes('매년') || c.includes('1년')) return 365;
  const monthMatch = c.match(/(\d+)개월/);
  if (monthMatch) return Number(monthMatch[1]) * 30;
  const dayMatch = c.match(/(\d+)일/);
  if (dayMatch) return Number(dayMatch[1]);
  const yearMatch = c.match(/(\d+)년/);
  if (yearMatch) return Number(yearMatch[1]) * 365;
  return null;
}

export function computeInspectionAlerts(
  facilities: Hotspot[],
  vehicles: Vehicle[],
  equipment: Equipment[],
  waterLogs: any[]
): InspectionAlert[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const alerts: InspectionAlert[] = [];

  // 1. 차량 정기검사 D-Day (30일 이내 또는 만료)
  vehicles.forEach((v) => {
    const nextDate = parseDateSafe(v.nextInspection);
    if (!nextDate) return;
    const diff = Math.ceil((nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff <= 30) {
      alerts.push({
        id: `veh-${v.id}`,
        category: 'vehicle',
        title: '차량 정기검사',
        targetName: `${v.plateNumber} (${v.model || '차량'})`,
        dueDate: v.nextInspection,
        daysRemaining: diff,
        severity: diff < 0 ? 'overdue' : diff <= 14 ? 'urgent' : 'upcoming',
        detail: `${v.orgName || '공용'} · 차기검사일 ${v.nextInspection}`,
      });
    }
  });

  // 2. 건축물 정기 안전점검 (최종 안전진단일 기준 1년 주기)
  facilities.forEach((f) => {
    const lastCheck = parseDateSafe(f.buildingInfo?.lastSafetyCheck);
    if (!lastCheck) return;
    const due = new Date(lastCheck);
    due.setFullYear(due.getFullYear() + 1);
    const diff = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff <= 45) {
      const dueStr = due.toISOString().slice(0, 10);
      alerts.push({
        id: `bld-${f.id}`,
        category: 'building',
        title: '건축물 안전진단',
        targetName: f.name,
        dueDate: dueStr,
        daysRemaining: diff,
        severity: diff < 0 ? 'overdue' : diff <= 14 ? 'urgent' : 'upcoming',
        detail: `최종진단 ${f.buildingInfo?.lastSafetyCheck} · 등급 ${f.buildingInfo?.safetyGrade || 'A'}`,
      });
    }
  });

  // 3. 저수조 수질측정(월 1회) & 청소(반기 1회) 주기 계산
  const tankLatestMap: Record<string, { latestMeasure?: Date; latestCleaning?: Date }> = {};
  waterLogs.forEach((log) => {
    const tank = String(log.tankName || log['저수조 명'] || log.facilityName || '').trim();
    if (!tank) return;
    const d = parseDateSafe(log.date);
    if (!d) return;
    if (!tankLatestMap[tank]) tankLatestMap[tank] = {};
    const remarks = String(log.remarks || '').toLowerCase();
    const isCleaning = remarks.includes('청소') || (!log.ph && !log.chlorine);
    if (isCleaning) {
      if (!tankLatestMap[tank].latestCleaning || d > tankLatestMap[tank].latestCleaning!) {
        tankLatestMap[tank].latestCleaning = d;
      }
    } else {
      if (!tankLatestMap[tank].latestMeasure || d > tankLatestMap[tank].latestMeasure!) {
        tankLatestMap[tank].latestMeasure = d;
      }
    }
  });

  Object.entries(tankLatestMap).forEach(([tank, info]) => {
    if (info.latestCleaning) {
      const due = new Date(info.latestCleaning);
      due.setDate(due.getDate() + 180);
      const diff = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diff <= 30) {
        alerts.push({
          id: `water-clean-${tank}`,
          category: 'water',
          title: '저수조 반기 청소',
          targetName: tank,
          dueDate: due.toISOString().slice(0, 10),
          daysRemaining: diff,
          severity: diff < 0 ? 'overdue' : diff <= 14 ? 'urgent' : 'upcoming',
          detail: `최근 청소일 ${info.latestCleaning.toISOString().slice(0, 10)}`,
        });
      }
    }
    if (info.latestMeasure) {
      const due = new Date(info.latestMeasure);
      due.setDate(due.getDate() + 30);
      const diff = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diff <= 7) {
        alerts.push({
          id: `water-measure-${tank}`,
          category: 'water',
          title: '정기 수질 측정',
          targetName: tank,
          dueDate: due.toISOString().slice(0, 10),
          daysRemaining: diff,
          severity: diff < 0 ? 'overdue' : diff <= 3 ? 'urgent' : 'upcoming',
          detail: `최근 측정일 ${info.latestMeasure.toISOString().slice(0, 10)}`,
        });
      }
    }
  });

  // 4. 주요 설비 관리주기 기반 (비고에 최종점검일 또는 설치일 기준 주기 도래)
  equipment.forEach((eq) => {
    const cycleDays = parseCycleDays(eq.cycle);
    if (!cycleDays) return;
    const remarkDateMatch = (eq.remarks || '').match(/\d{4}[-.]\d{2}[-.]\d{2}/);
    const refDate = parseDateSafe(remarkDateMatch ? remarkDateMatch[0] : eq.installDate);
    if (!refDate) return;
    const due = new Date(refDate);
    due.setDate(due.getDate() + cycleDays);
    const diff = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff <= 21) {
      alerts.push({
        id: `eq-${eq.id}`,
        category: 'equipment',
        title: `설비 점검 (${eq.cycle})`,
        targetName: eq.name,
        dueDate: due.toISOString().slice(0, 10),
        daysRemaining: diff,
        severity: diff < 0 ? 'overdue' : diff <= 7 ? 'urgent' : 'upcoming',
        detail: `${eq.orgName || eq.location} · 기준일 ${refDate.toISOString().slice(0, 10)}`,
      });
    }
  });

  return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);
}
