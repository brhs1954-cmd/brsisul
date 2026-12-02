
import React, { useState, useEffect } from 'react';
import { 
  Home, 
  Map as MapIcon, 
  ClipboardList, 
  Trees, 
  Hammer, 
  Car, 
  ChevronRight, 
  Bell, 
  Menu, 
  X,
  Activity,
  Settings,
  Droplets,
  Building2,
  Zap,
  Truck,
  RefreshCw,
  Edit,
  Save,
  CheckCircle2,
  Lock,
  Unlock,
  UserCheck,
  Globe,
  Waypoints,
  FileSpreadsheet,
  Sparkles,
  Clock
} from 'lucide-react';
import { FACILITIES as INITIAL_FACILITIES, NOTICES as INITIAL_NOTICES } from './data';
import { Hotspot, FacilityStatus, ContactInfo, Vehicle, Equipment, Notice, FacilityPath, PathPoint } from './types';
import InteractiveMap from './components/InteractiveMap';
import FacilityDetailModal from './components/FacilityDetailModal';
import EquipmentDetailModal from './components/EquipmentDetailModal';
import Dashboard from './components/Dashboard';
import ParkingManager from './components/ParkingManager';
import HistoryTable from './components/HistoryTable';
import LandscapingView from './components/LandscapingView';
import WaterQualityView from './components/WaterQualityView';
import BuildingManager from './components/BuildingManager';
import EquipmentManager from './components/EquipmentManager';
import VehicleManager from './components/VehicleManager';
import GoogleSheetsIntegration from './components/GoogleSheetsIntegration';
import NoticeManager from './components/NoticeManager'; 
import NoticeDetailModal from './components/NoticeDetailModal'; 
import EquipmentEditModal from './components/EquipmentEditModal'; 
import PinAuthModal from './components/PinAuthModal';
import AIAssistantModal from './components/AIAssistantModal';
import EmergencyAlertModal from './components/EmergencyAlertModal';
import { PWAInstallButton, OfflineIndicator, InAppBrowserBanner } from './components/PWAComponents';
import PullToRefresh from 'react-simple-pull-to-refresh';
import { ApiService } from './api';
import { formatDateToKST } from './lib/dateUtils';
import { getDisplayImageUrl } from './lib/imageUtils';
import { loadSheetCache, saveSheetCache, getAdminUnlocked, setAdminUnlocked } from './lib/cacheUtils';
import { computeInspectionAlerts } from './lib/inspectionUtils';

export interface ExtendedContactInfo extends ContactInfo {
  orgName: string;
}

const parseFacilityStatus = (raw: any): FacilityStatus => {
  const val = String(raw || '').trim().toUpperCase();
  if (val === 'MAINTENANCE' || val === '보수중') return FacilityStatus.MAINTENANCE;
  if (val === 'URGENT' || val === '긴급점검') return FacilityStatus.URGENT;
  if (val === 'PLANNED' || val === '공사항목') return FacilityStatus.PLANNED;
  return FacilityStatus.NORMAL;
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'home' | 'map' | 'building' | 'equipment' | 'history' | 'landscaping' | 'water' | 'vehicle' | 'construction' | 'construction_results' | 'parking' | 'admin'>('home');
  const [selectedFacility, setSelectedFacility] = useState<Hotspot | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null); 
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isInitialSyncing, setIsInitialSyncing] = useState(true);
  const [isSyncingNow, setIsSyncingNow] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isMapEditMode, setIsMapEditMode] = useState(false);
  const [isPathEditMode, setIsPathEditMode] = useState(false);
  
  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => getAdminUnlocked());
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState(false);
  const [emergencyTarget, setEmergencyTarget] = useState<{ facilityId?: string; detailLocation?: string } | null>(null);
  const [adminOrg, setAdminOrg] = useState<string | 'ALL'>('ALL');
  
  const [facilities, setFacilities] = useState<Hotspot[]>([]);
  const [contacts, setContacts] = useState<ExtendedContactInfo[]>([]);
  const [rawVehicles, setRawVehicles] = useState<Vehicle[]>([]);
  const [rawEquipment, setRawEquipment] = useState<Equipment[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]); 
  const [paths, setPaths] = useState<FacilityPath[]>([]);
  const [landscapingPlans, setLandscapingPlans] = useState<any[]>([]);
  const [waterLogs, setWaterLogs] = useState<any[]>([]);
  const [constructionLogs, setConstructionLogs] = useState<any[]>([]);
  const [constructionResultsLogs, setConstructionResultsLogs] = useState<any[]>([]);
  const [landscapingLogs, setLandscapingLogs] = useState<any[]>([]);

  // Deep linking for QR codes
  useEffect(() => {
    const handleDeepLink = () => {
      const hash = window.location.hash;
      if (!hash || hash === '#') return;

      console.log('Processing deep link hash:', hash);

      // Support format: #building?id=k1 or #equipment?id=e1
      const queryIndex = hash.indexOf('?');
      const typePart = queryIndex > -1 ? hash.substring(1, queryIndex) : hash.substring(1);
      
      let id = null;
      if (queryIndex > -1) {
        const params = new URLSearchParams(hash.substring(queryIndex + 1));
        id = params.get('id');
      }

      if (id) {
        if (typePart === 'building') {
          const facility = facilities.find(f => f.id === id);
          if (facility) {
             console.log('Deep link matched building:', id);
             setActiveTab('building');
             setSelectedFacility(facility);
             // Clear hash to prevent re-opening on tab changes
             window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        } else if (typePart === 'equipment') {
          const eq = rawEquipment.find(e => e.id === id);
          if (eq) {
             console.log('Deep link matched equipment:', id);
             setActiveTab('equipment');
             setSelectedEquipment(eq);
             window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }
      }
    };

    // Check on initial load and when data is updated
    if (facilities.length > 0 || rawEquipment.length > 0) {
      handleDeepLink();
    }

    window.addEventListener('hashchange', handleDeepLink);
    return () => window.removeEventListener('hashchange', handleDeepLink);
  }, [facilities, rawEquipment]);

  // 디바운스 처리를 위한 타이머 레프
  const updateTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  const getSheetValue = (row: any, ...keys: string[]) => {
    if (!row) return undefined;
    const rowKeys = Object.keys(row);
    
    // 비교를 위해 공백 제거 및 소문자화된 키들 준비
    const normalizedKeys = keys.map(k => k.replace(/\s+/g, '').toLowerCase());
    
    for (const normalizedKey of normalizedKeys) {
      const actualKey = rowKeys.find(rk => rk.trim().replace(/\s+/g, '').toLowerCase() === normalizedKey);
      if (actualKey && row[actualKey] !== undefined && row[actualKey] !== "") {
        return row[actualKey];
      }
    }
    return undefined;
  };

  const refreshDataFromSheets = async () => {
    setIsSyncingNow(true);
    try {
      // 개별 시트 12번 요청 대신 'all' 파라미터로 한 번에 모든 데이터를 가져와 연동 시간을 대폭 단축합니다.
      let bulkData = await ApiService.fetchData("all");
      
      if (!bulkData || typeof bulkData !== 'object') {
        console.warn("[App] Bulk data fetch returned null, retrying once...");
        await new Promise(r => setTimeout(r, 1200));
        bulkData = await ApiService.fetchData("all");
      }

      if (bulkData && typeof bulkData === 'object') {
        const updatedAt = saveSheetCache(bulkData);
        setLastSyncedAt(updatedAt);
        processData(
          bulkData["건축물관리"],
          bulkData["info"],
          bulkData["차량현황"],
          bulkData["설비관리"],
          bulkData["공지사항"],
          bulkData["관로관리"],
          bulkData["log"],
          bulkData["공사관리"],
          bulkData["공사실적"],
          bulkData["조경계획"],
          bulkData["조경관리"],
          bulkData["수질관리"]
        );
      } else {
        console.info("[App] Network offline or Google Sheets cold starting; using cached/default state.");
      }
    } catch (error) {
      console.warn("[App] 데이터 동기화 알림:", error);
    } finally {
      setIsInitialSyncing(false);
      setIsSyncingNow(false);
    }
  };

  const processData = (
    buildingData: any, 
    infoData: any, 
    vehicleData: any, 
    equipmentData: any, 
    noticeData: any, 
    pathData: any, 
    logData: any, 
    constructionData: any, 
    constructionResultsData: any,
    landscapingPlanData: any, 
    landscapingData: any, 
    waterData: any
  ) => {
    try {
      let currentEqList: Equipment[] = [];
      
      // Debug sheet headers
      if (constructionData?.[0]) console.log('Construction Headers:', Object.keys(constructionData[0]));
      if (constructionResultsData?.[0]) console.log('Construction Results Headers:', Object.keys(constructionResultsData[0]));
      if (landscapingData?.[0]) console.log('Landscaping Headers:', Object.keys(landscapingData[0]));
      if (waterData?.[0]) console.log('Water Quality Headers:', Object.keys(waterData[0]));
      if (logData?.[0]) console.log('Log Headers:', Object.keys(logData[0]));

      if (infoData && Array.isArray(infoData)) {
        const mappedContacts = infoData.map((row: any) => ({
          orgName: String(getSheetValue(row, '기관명') || '').trim(),
          dept: String(getSheetValue(row, '관리부서') || '').trim(),
          manager: String(getSheetValue(row, '시설관리실무자') || '').trim(),
          tel: String(getSheetValue(row, '전화번호') || '').trim(),
          mobile: String(getSheetValue(row, '휴대전화') || '').trim(),
          email: String(getSheetValue(row, '이메일') || '').trim(),
          remarks: String(getSheetValue(row, '비고') || '').trim()
        })).filter(c => c.orgName);
        setContacts(mappedContacts);
      }

      if (vehicleData && Array.isArray(vehicleData)) {
        const vehicleList = vehicleData
          .filter((row: any) => {
            // A열(index 0)에 데이터가 있는 셀만 추출
            const colA = row.__raw ? row.__raw[0] : getSheetValue(row, '순번', 'id', '차량번호', 'no');
            return colA !== undefined && String(colA).trim() !== "";
          })
          .map((row: any) => {
            // E열(index 4) 참고하여 추출
            const colE = row.__raw ? String(row.__raw[4] || '') : '';
            const typeValue = (colE || String(getSheetValue(row, '대형/승합여부', '구분', '유형', '차종') || '')).trim();
            
            let type: 'BUS' | 'VAN' | 'CAR' | 'SPECIAL' = 'CAR';
            
            // '대형' 또는 '승합' 키워드가 포함되면 BUS(대형/승합)로 분류
            if (typeValue.includes('대형') || typeValue.includes('승합') || typeValue.includes('버스')) {
              type = 'BUS';
            } else if (typeValue.includes('특수') || typeValue.includes('작업')) {
              type = 'SPECIAL';
            } else if (typeValue.includes('승용')) {
              type = 'CAR';
            }

            return {
              id: String(getSheetValue(row, '차량번호', 'id') || '').trim() || `v-${Math.random()}`,
              type,
              model: String(getSheetValue(row, '차종', '모델/차종', '모델') || ''),
              plateNumber: String(getSheetValue(row, '차량번호', '번호') || ''),
              status: 'OPERATING',
              mileage: Number(getSheetValue(row, '주행거리', '거리') || 0),
              lastInspection: formatDateToKST(getSheetValue(row, '최종검사')),
              nextInspection: formatDateToKST(getSheetValue(row, '차기검사')),
              orgName: String(getSheetValue(row, '소속기관', '기관명') || '').trim(),
              ownerInfo: typeValue // E열(index 4)의 값을 '차주 및 비고'란에 표시
            } as Vehicle;
          });
        setRawVehicles(vehicleList);
      }

      if (equipmentData && Array.isArray(equipmentData)) {
        currentEqList = equipmentData.map((row: any, index: number) => {
          const id = String(getSheetValue(row, 'id') || '').trim();
          const xVal = getSheetValue(row, 'coordX', 'x');
          const yVal = getSheetValue(row, 'coordY', 'y');
          
          return {
            id: id || `EQ-NEW-${index}`,
            name: String(getSheetValue(row, '설비명') || '').trim(),
            location: String(getSheetValue(row, '설비위치') || '').trim(),
            orgName: String(getSheetValue(row, '관리주체') || '').trim(),
            installDate: formatDateToKST(getSheetValue(row, '설치일')),
            specs: String(getSheetValue(row, '주요제원') || '').trim(),
            cycle: String(getSheetValue(row, '관리주기') || '').trim(),
            manualUrl: String(getSheetValue(row, '관리메뉴얼') || '').trim(),
            photoUrl: String(getSheetValue(row, '사진') || '').trim(),
            asCompany: String(getSheetValue(row, 'As업체') || '').trim(),
            asTel: String(getSheetValue(row, '전화번호') || '').trim(),
            status: 'RUNNING',
            remarks: String(getSheetValue(row, '비고') || '').trim(),
            // 좌표가 없거나 0인 경우 중앙(50, 50)에 배치하여 사용자가 찾기 쉽게 함
            x: (xVal !== undefined && xVal !== null && xVal !== "") ? parseFloat(xVal) : 50,
            y: (yVal !== undefined && yVal !== null && yVal !== "") ? parseFloat(yVal) : 50,
          } as Equipment;
        }).filter(eq => eq.name);
        setRawEquipment(currentEqList);
      }

      if (noticeData && Array.isArray(noticeData)) {
        const noticeList = noticeData.map((row: any) => ({
          id: String(getSheetValue(row, 'id') || '').trim(),
          title: String(getSheetValue(row, 'title', '제목') || '').trim(),
          date: formatDateToKST(getSheetValue(row, 'date', '게시일')),
          isUrgent: String(getSheetValue(row, 'isUrgent', '긴급여부')) === 'true',
          category: (getSheetValue(row, 'category', '분류') || '시설') as any,
          content: String(getSheetValue(row, 'content', '내용') || ''),
          photoUrl: String(getSheetValue(row, 'photoUrl', '사진URL') || ''),
          fileUrl: String(getSheetValue(row, 'fileUrl', '파일URL') || '')
        } as Notice)).sort((a, b) => b.id.localeCompare(a.id)); 
        setNotices(noticeList);
      }

      if (pathData && Array.isArray(pathData)) {
        const pathList = pathData.map((row: any) => {
          try {
            const pointsRaw = getSheetValue(row, 'points', '좌표');
            if (!pointsRaw) return null;
            
            return {
              id: String(getSheetValue(row, 'id') || ''),
              name: String(getSheetValue(row, 'name', '이름') || ''),
              type: String(getSheetValue(row, 'type', '유형') || 'water') as any,
              color: String(getSheetValue(row, 'color', '색상') || '#3b82f6'),
              description: String(getSheetValue(row, 'description', '메모', '비고') || ''),
              points: JSON.parse(pointsRaw)
            } as FacilityPath;
          } catch(e) {
            console.error("Path parsing error:", e);
            return null;
          }
        }).filter(p => p && p.points && p.points.length > 0);
        setPaths(pathList as FacilityPath[]);
      }

      let historyMap: Record<string, any[]> = {};
      if (logData && Array.isArray(logData)) {
        logData.forEach((row: any, idx: number) => {
          const org = String(getSheetValue(row, 'org') || '').trim();
          const category = String(getSheetValue(row, 'category') || '').trim();
          if (category.toUpperCase() === 'MAINTENANCE') {
            if (!historyMap[org]) historyMap[org] = [];
            
            const valRaw = getSheetValue(row, 'value');
            let value = {};
            try {
              value = typeof valRaw === 'string' ? JSON.parse(valRaw) : (valRaw || {});
            } catch(e) {}

            const fileUrl = String(getSheetValue(row, '첨부파일', 'fileUrl', 'link', 'attachment', 'attachmentUrl', 'drive') || '').trim();
            const sheetRowId = String(getSheetValue(row, 'id') || '').trim();

            historyMap[org].push({
              id: sheetRowId || `log-${idx}-${org}`,
              date: formatDateToKST(getSheetValue(row, 'timestamp')),
              type: 'maintenance',
              description: String(getSheetValue(row, 'title') || ''),
              worker: (value as any).worker || '관리자',
              fileUrl: fileUrl || (value as any).fileUrl || (value as any).attachmentUrl
            });
          }
        });
        // 최신순 정렬
        Object.keys(historyMap).forEach(key => {
          historyMap[key].sort((a, b) => b.date.localeCompare(a.date));
        });
      }

      let constructionMap: Record<string, any[]> = {};
      let allConstructionLogs: any[] = [];
      if (constructionData && Array.isArray(constructionData)) {
        const seenConst = new Set();
        constructionData.forEach((row: any, idx: number) => {
          // 시트 이미지의 정확한 헤더 명칭 반영 및 다양한 변종 대응
          const sheetRowId = String(getSheetValue(row, 'id') || '').trim();
          const org = String(getSheetValue(row, '대상 시설', '대상시설', '시설명', '시설', 'org') || '').trim();
          const date = formatDateToKST(getSheetValue(row, '날짜 / 기간', '날짜/기간', '날짜', '기간', 'timestamp')).trim();
          const title = String(getSheetValue(row, '작업/공사명', '작업 / 공사명', '작업명', '공사명', 'title') || '').trim();
          const contractor = String(getSheetValue(row, '담당자 / 업체', '담당자/업체', '담당자', '업체', 'worker') || '미지정').trim();
          const fileUrl = String(getSheetValue(row, '첨부파일', 'fileUrl', 'link', 'attachment', 'attachmentUrl', 'drive', '현장사진', '사진') || '').trim();
          
          const logItem = {
            id: sheetRowId || `const-${idx}-${date}`,
            date,
            title,
            contractor,
            fileUrl,
            status: 'completed',
            org
          };

          // 중복 방지를 위한 키 생성
          const constKey = `${org}-${date}-${title}-${contractor}`.toLowerCase().replace(/\s+/g, '');
          if (seenConst.has(constKey)) return;
          seenConst.add(constKey);

          allConstructionLogs.push(logItem);

          if (org) {
            if (!constructionMap[org]) constructionMap[org] = [];
            constructionMap[org].push(logItem);
          }
        });
        setConstructionLogs(allConstructionLogs.sort((a, b) => b.date.localeCompare(a.date)));
      }

      let allConstructionResultsLogs: any[] = [];
      if (constructionResultsData && Array.isArray(constructionResultsData)) {
        const seenConstResults = new Set();
        constructionResultsData.forEach((row: any, idx: number) => {
          const sheetRowId = String(getSheetValue(row, 'id') || '').trim();
          const type = String(getSheetValue(row, '시설명', '구분') || '').trim();
          const year = String(getSheetValue(row, '연도별', '연도') || '').trim();
          const title = String(getSheetValue(row, '사업명', '작업/공사명', 'title') || '').trim();
          const amount = String(getSheetValue(row, '사업량') || '').trim();
          const contractor = String(getSheetValue(row, '공사업자', '담당자 / 업체', 'worker') || '미지정').trim();
          const content = String(getSheetValue(row, '주요내용', '내용') || '').trim();
          const budget = String(getSheetValue(row, '예산액(설계)', '예산액') || '').trim();
          const contractPrice = String(getSheetValue(row, '계약액') || '').trim();
          const designChange = String(getSheetValue(row, '설계변경') || '').trim();
          const settlement = String(getSheetValue(row, '정산액') || '').trim();
          const remarks = String(getSheetValue(row, '비고') || '').trim();
          const fileUrl = String(getSheetValue(row, '첨부파일', '파일', 'fileUrl', 'link') || '').trim();
          
          const date = year || formatDateToKST(getSheetValue(row, 'timestamp')).trim();

          const logItem = {
            id: sheetRowId || `constres-${idx}-${year}`,
            date,
            year,
            type,
            title,
            amount,
            contractor,
            content,
            budget,
            contractPrice,
            designChange,
            settlement,
            remarks,
            fileUrl,
            status: 'completed',
            org: '시설 전체' // 공사실적은 특정 시설보다는 전체 실적으로 관리되는 경우가 많으므로 기본값 설정
          };

          const key = `${year}-${title}-${contractor}-${amount}`.toLowerCase().replace(/\s+/g, '');
          if (seenConstResults.has(key)) return;
          seenConstResults.add(key);

          allConstructionResultsLogs.push(logItem);
        });
        setConstructionResultsLogs(allConstructionResultsLogs.sort((a, b) => b.date.localeCompare(a.date)));
      }

      let landscapingMap: Record<string, any[]> = {};
      let allLandscapingLogs: any[] = [];
      if (landscapingData && Array.isArray(landscapingData)) {
        const seenLand = new Set();
        landscapingData.forEach((row: any, idx: number) => {
          const sheetRowId = String(getSheetValue(row, 'id') || '').trim();
          const org = String(getSheetValue(row, '대상 시설', '대상시설', '시설명', '시설', 'org') || '').trim();
          const date = formatDateToKST(getSheetValue(row, '날짜 / 기간', '날짜/기간', '날짜', '기간', 'timestamp')).trim();
          const title = String(getSheetValue(row, '작업/공사명', '작업 / 공사명', '작업명', '공사명', 'title') || '').trim();
          const worker = String(getSheetValue(row, '담당자 / 업체', '담당자/업체', '담당자', '업체', 'worker') || '미지정').trim();
          const fileUrl = String(getSheetValue(row, '첨부파일', 'fileUrl', 'link', 'attachment', 'attachmentUrl', 'drive', '현장사진', '사진') || '').trim();
          
          const logItem = {
            id: sheetRowId || `land-${idx}-${date}`,
            date,
            title,
            worker,
            fileUrl,
            org
          };

          const landKey = `${org}-${date}-${title}-${worker}`.toLowerCase().replace(/\s+/g, '');
          if (seenLand.has(landKey)) return;
          seenLand.add(landKey);

          allLandscapingLogs.push(logItem);

          if (org) {
            if (!landscapingMap[org]) landscapingMap[org] = [];
            landscapingMap[org].push(logItem);
          }
        });
        setLandscapingLogs(allLandscapingLogs.sort((a, b) => b.date.localeCompare(a.date)));
      }

      let waterQualityMap: Record<string, any[]> = {};
      if (waterData && Array.isArray(waterData)) {
        const seenWater = new Set();
        waterData.forEach((row: any, idx: number) => {
          const sheetRowId = String(getSheetValue(row, 'id') || '').trim();
          const tankName = String(getSheetValue(row, '저수조 명', '저수조명', '대상 시설', '대상시설', '시설명', '시설', 'org') || '').trim();
          const normalizedTankName = tankName.toLowerCase().replace(/\s+/g, '');
          
          const date = formatDateToKST(getSheetValue(row, '날짜', 'timestamp')).trim();
          const ph = Number(getSheetValue(row, 'pH', 'PH', 'ph', '수소이온농도', '수소이온') || 0);
          const chlorine = Number(getSheetValue(row, '잔류염소', 'chlorine', 'Chlorine', '염소') || 0);
          const turbidity = Number(getSheetValue(row, '탁도', 'turbidity', 'Turbidity') || 0);
          const temperature = Number(getSheetValue(row, '수온', 'temperature', 'Temperature', '온도') || 0);
          const worker = String(getSheetValue(row, '담당자', 'worker') || '미지정').trim();
          const remarks = String(getSheetValue(row, '비고/청소내용', '비고', '청소내용', 'remarks') || '').trim();
          const fileUrl = String(getSheetValue(row, '첨부파일', 'fileUrl', 'link', 'attachment', 'attachmentUrl', 'drive') || '').trim();

          const waterKey = `${tankName}-${date}-${ph}-${chlorine}-${turbidity}-${temperature}-${worker}-${remarks}`.toLowerCase().replace(/\s+/g, '');
          if (seenWater.has(waterKey)) return;
          seenWater.add(waterKey);

          if (tankName) {
            // 저수조가 속한 시설을 찾아서 매핑 (이력 표시용)
            // 공백 제거 후 비교하여 매칭 확률 높임
            const tankEquipment = currentEqList.find(eq => 
              eq.name.toLowerCase().replace(/\s+/g, '') === normalizedTankName
            );
            const targetOrg = tankEquipment ? tankEquipment.orgName : '기타';

            if (!waterQualityMap[targetOrg]) waterQualityMap[targetOrg] = [];
            waterQualityMap[targetOrg].push({
              id: sheetRowId || `water-${idx}-${date}`,
              date,
              type: 'water_quality',
              tankName,
              ph,
              chlorine,
              turbidity,
              temperature,
              worker,
              remarks,
              fileUrl
            });
          }
        });
        // 최신순 정렬
        Object.keys(waterQualityMap).forEach(key => {
          waterQualityMap[key].sort((a, b) => b.date.localeCompare(a.date));
        });

        // 전체 워터 로그 상태 업데이트 (WaterQualityView에서 직접 사용하기 위함)
        const allLogs = Object.values(waterQualityMap).flat().sort((a, b) => b.date.localeCompare(a.date));
        setWaterLogs(allLogs);
      }

      // 4. 건축물 데이터 처리 및 이력 병합
      let finalFacilities = facilities; // 기본값은 현재 상태 (초기 데이터 포함)

      if (buildingData && Array.isArray(buildingData)) {
        const seenIds = new Set();
        finalFacilities = buildingData
          .map((row: any, index: number) => {
            let rowId = String(getSheetValue(row, 'id') || '').trim();
            if (!rowId) rowId = `temp-bld-${index}`;
            
            if (seenIds.has(rowId)) return null;
            seenIds.add(rowId);

            const facilityName = String(getSheetValue(row, 'name', '이름', '시설명') || '').trim();
            const rawStatus = getSheetValue(row, 'status', '상태');
            
            return {
              id: rowId,
              name: facilityName,
              description: String(getSheetValue(row, 'usage', '주요용도') || ''),
              x: parseFloat(getSheetValue(row, 'coordX', 'x') || '0'),
              y: parseFloat(getSheetValue(row, 'coordY', 'y') || '0'),
              status: parseFacilityStatus(rawStatus),
              history: historyMap[facilityName] || [],
              construction: constructionMap[facilityName] || [],
              landscaping: landscapingMap[facilityName] || [],
              waterQualityLogs: waterQualityMap[facilityName] || [],
              documents: [],
              buildingInfo: {
                structure: getSheetValue(row, 'structure', '구조'),
                floors: getSheetValue(row, 'floors', '규모', '층수'),
                area: getSheetValue(row, 'area', '연면적'),
                completionDate: formatDateToKST(getSheetValue(row, 'completionDate', '준공일')),
                safetyGrade: (getSheetValue(row, 'safetyGrade', '안전등급') || 'A') as any,
                lastSafetyCheck: formatDateToKST(getSheetValue(row, 'lastSafetyCheck', '최종안전진단일')),
                address: String(getSheetValue(row, 'address', '건축물소재지') || ''),
                valuation: String(getSheetValue(row, 'valuation', '평가액') || ''),
                bookValue: String(getSheetValue(row, 'bookValue', '장부가액') || ''),
                usage: String(getSheetValue(row, 'usage', '주요용도') || ''),
                floorPlanUrl: String(getSheetValue(row, 'floorPlanUrl', '평면도링크') || ''),
                registrationTranscriptUrl: String(getSheetValue(row, 'registrationTranscriptUrl', '등기부등본링크') || ''),
                buildingLedgerUrl: String(getSheetValue(row, 'buildingLedgerUrl', '건축물대장링크') || ''),
                roofType: String(getSheetValue(row, 'roofType', '지붕구조') || ''),
                heatingType: String(getSheetValue(row, 'heatingType', '냉난방방식') || ''),
                elevatorCount: String(getSheetValue(row, 'elevatorCount', '승강기대수') || ''),
                exteriorFinish: String(getSheetValue(row, 'exteriorFinish', '외벽마감') || ''),
                parkingCapacity: String(getSheetValue(row, 'parkingCapacity', '주차대수') || ''),
                photoUrl: String(getSheetValue(row, 'photoUrl', '사진', '사진URL') || '')
              },
              waterQuality: {
                ph: 7.2,
                chlorine: 0.5,
                turbidity: 0.1,
                temperature: 18,
                lastChecked: formatDateToKST(new Date())
              }
            } as Hotspot;
          })
          .filter((f): f is Hotspot => f !== null && !!f.name);
      } else {
        // 건축물 시트가 비어있거나 없는 경우, 기존 시설 데이터에 로그만 병합
        finalFacilities = facilities.map(f => ({
          ...f,
          history: historyMap[f.name] || f.history || [],
          construction: constructionMap[f.name] || f.construction || [],
          landscaping: landscapingMap[f.name] || f.landscaping || [],
          waterQualityLogs: waterQualityMap[f.name] || f.waterQualityLogs || []
        }));
      }
      
      setFacilities(finalFacilities);

      if (landscapingPlanData && Array.isArray(landscapingPlanData)) {
        setLandscapingPlans(landscapingPlanData);
      }
    } catch (error) {
      console.error("❌ 데이터 새로고침 실패:", error);
    } finally {
      setIsInitialSyncing(false);
    }
  };

  useEffect(() => {
    const cached = loadSheetCache();
    if (cached && cached.data) {
      setLastSyncedAt(cached.updatedAt);
      processData(
        cached.data["건축물관리"],
        cached.data["info"],
        cached.data["차량현황"],
        cached.data["설비관리"],
        cached.data["공지사항"],
        cached.data["관로관리"],
        cached.data["log"],
        cached.data["공사관리"],
        cached.data["공사실적"],
        cached.data["조경계획"],
        cached.data["조경관리"],
        cached.data["수질관리"]
      );
      setIsInitialSyncing(false);
    }
    refreshDataFromSheets();
  }, []);

  const handlePositionChange = (id: string, x: number, y: number, type: 'building' | 'equipment') => {
    // UI 상태는 즉시 업데이트하여 부드러운 드래그 유지
    if (type === 'building') {
      setFacilities(prev => prev.map(f => f.id === id ? { ...f, x, y } : f));
    } else {
      setRawEquipment(prev => prev.map(eq => eq.id === id ? { ...eq, x, y } : eq));
    }

    // 네트워크 요청은 디바운스 처리 (마지막 이동 후 500ms 뒤에 전송)
    if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
    
    updateTimerRef.current = setTimeout(async () => {
      try {
        if (type === 'building') {
          await ApiService.updatePosition(id, x, y);
        } else {
          await ApiService.updateEquipmentPosition(id, x, y);
        }
      } catch (error) {
        console.error("Position sync error:", error);
      }
    }, 500);
  };

  const handleAddPath = async (path: FacilityPath) => {
    try {
      setPaths(prev => [...prev, path]);
      const result = await ApiService.savePath(path);
      if (result.success) {
        alert('새로운 배관/선로가 클라우드에 저장되었습니다.');
        refreshDataFromSheets(); 
        return true;
      }
      return false;
    } catch (error) {
      console.error("Path save error:", error);
      alert('저장 중 서버 오류가 발생했습니다.');
      refreshDataFromSheets(); 
      return false;
    }
  };

  const handleUpdatePath = async (id: string, points: PathPoint[], meta?: { name?: string; description?: string }) => {
    // UI 상태 즉시 업데이트
    setPaths(prev => prev.map(p => p.id === id ? { ...p, points, ...(meta || {}) } : p));

    // 디바운스 처리하여 서버 저장
    if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
    updateTimerRef.current = setTimeout(async () => {
      try {
        await ApiService.updatePath(id, points, meta);
      } catch (error) {
        console.error("Path update sync error:", error);
      }
    }, 500);

    return true;
  };

  const handleDeletePath = async (id: string) => {
    if (!confirm('이 배관 정보를 삭제하시겠습니까?')) return;
    setPaths(prev => prev.filter(p => p.id !== id));
    await ApiService.deletePath(id);
    refreshDataFromSheets();
  };

  const handleFacilityStatusChange = async (facilityId: string, status: FacilityStatus) => {
    setFacilities(prev => prev.map(f => f.id === facilityId ? { ...f, status } : f));
    setSelectedFacility(prev => prev && prev.id === facilityId ? { ...prev, status } : prev);
    await ApiService.updateFacilityStatus(facilityId, status);
  };

  const handleUpdateFacility = async (updatedFacility: Hotspot) => {
    // UI 즉시 업데이트
    setFacilities(prev => prev.map(f => f.id === updatedFacility.id ? updatedFacility : f));
    
    // 만약 새로운 히스토리가 추가되었다면 (가장 최근 것)
    if (updatedFacility.history.length > (selectedFacility?.history.length || 0)) {
      const newLog = updatedFacility.history[0];
      try {
        await ApiService.submitData({
          id: newLog.id,
          org: updatedFacility.name,
          category: 'MAINTENANCE',
          title: newLog.description,
          value: { worker: newLog.worker }
        });
        // 서버 데이터와 동기화
        refreshDataFromSheets();
      } catch (error) {
        console.error("History sync error:", error);
      }
    }
    
    setSelectedFacility(updatedFacility);
  };

  const handleAddConstruction = async (data: { org: string; date: string; title: string; contractor: string; file?: { name: string; type: string; data: string } }) => {
    try {
      const result = await ApiService.submitData({
        org: data.org,
        category: 'CONSTRUCTION',
        title: data.title,
        value: {
          date: data.date,
          contractor: data.contractor,
          fileName: data.file?.name,
          fileType: data.file?.type,
          fileData: data.file?.data
        }
      });
      if (result.success) {
        alert('공사 실적이 성공적으로 저장되었습니다.');
        refreshDataFromSheets();
      } else {
        alert('저장 중 오류가 발생했습니다.');
      }
    } catch (error) {
      console.error("Add construction error:", error);
      alert('서버 통신 중 오류가 발생했습니다.');
    }
  };

  const handleAddLandscaping = async (data: { org: string; date: string; title: string; contractor: string; file?: { name: string; type: string; data: string } }) => {
    try {
      const result = await ApiService.submitData({
        org: data.org,
        category: 'LANDSCAPING',
        title: data.title,
        value: {
          date: data.date,
          contractor: data.contractor,
          fileName: data.file?.name,
          fileType: data.file?.type,
          fileData: data.file?.data
        }
      });
      if (result.success) {
        alert('조경 관리 실적이 성공적으로 저장되었습니다.');
        refreshDataFromSheets();
      } else {
        alert('저장 중 오류가 발생했습니다.');
      }
    } catch (error) {
      console.error("Add landscaping error:", error);
      alert('서버 통신 중 오류가 발생했습니다.');
    }
  };

  const handleAddLog = async (category: string, data: any) => {
    try {
      let title = data.title;
      if (!title) {
        if (category === 'WATER_QUALITY') {
          title = `${data.org} ${data.recordType === 'cleaning' ? '저수조 청소' : '수질 측정'}`;
        } else {
          title = `${data.org} ${category} 기록`;
        }
      }

      const result = await ApiService.submitData({
        org: data.org,
        category: category,
        title: title,
        value: {
          ...data,
          // 파일 정보가 있으면 명시적으로 추출하여 GAS에서 드라이브 저장 처리가 용이하도록 함
          fileName: data.fileName || data.file?.name,
          fileType: data.fileType || data.file?.type,
          fileData: data.fileData || data.file?.data
        }
      });
      if (result.success) {
        alert('기록이 성공적으로 저장되었습니다.');
        refreshDataFromSheets();
      } else {
        alert('저장 중 오류가 발생했습니다.');
      }
    } catch (error) {
      console.error(`Add ${category} error:`, error);
      alert('서버 통신 중 오류가 발생했습니다.');
    }
  };

  const handleUpdateLog = async (category: string, id: string, data: any) => {
    try {
      const { originalIdentity, ...recordData } = data;
      let title = recordData.title;
      if (!title) {
        if (category === 'WATER_QUALITY') {
          title = `${recordData.org} ${recordData.recordType === 'cleaning' ? '저수조 청소' : '수질 측정'}`;
        } else {
          title = `${recordData.org} ${category} 기록`;
        }
      }

      const result = await ApiService.updateLogData({
        id,
        org: recordData.org,
        category: category,
        title: title,
        originalTitle: originalIdentity?.title,
        originalDate: originalIdentity?.date,
        originalOrg: originalIdentity?.org,
        value: {
          ...recordData,
          fileName: recordData.fileName || recordData.file?.name,
          fileType: recordData.fileType || recordData.file?.type,
          fileData: recordData.fileData || recordData.file?.data
        }
      });
      if (result.success) {
        alert('기록이 수정되었습니다.');
        refreshDataFromSheets();
      } else {
        alert('수정 중 오류가 발생했습니다: ' + (result.message || '알 수 없는 오류'));
      }
    } catch (error) {
      console.error(`Update ${category} error:`, error);
      alert('서버 통신 중 오류가 발생했습니다.');
    }
  };

  const inspectionAlerts = React.useMemo(
    () => computeInspectionAlerts(facilities, rawVehicles, rawEquipment, waterLogs),
    [facilities, rawVehicles, rawEquipment, waterLogs]
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'home': return (
        <Dashboard
          facilities={facilities}
          contacts={contacts}
          notices={notices}
          equipment={rawEquipment}
          vehicles={rawVehicles}
          waterLogs={waterLogs}
          constructionResultsLogs={constructionResultsLogs}
          onNoticeClick={(n) => setSelectedNotice(n)}
          onAction={(tab) => setActiveTab(tab)}
          onOpenAI={() => setIsAIAssistantOpen(true)}
        />
      );
      case 'map': return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => {
                  if (!isAdminMode) {
                    setIsPinModalOpen(true);
                    return;
                  }
                  setIsMapEditMode(!isMapEditMode);
                  setIsPathEditMode(false);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center shadow-sm ${
                  isMapEditMode ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {isMapEditMode ? <><CheckCircle2 className="w-4 h-4 mr-2" /> 마커 저장</> : <><Edit className="w-4 h-4 mr-2" /> 마커 위치 편집</>}
              </button>
              <button 
                onClick={() => {
                  if (!isAdminMode) {
                    setIsPinModalOpen(true);
                    return;
                  }
                  setIsPathEditMode(!isPathEditMode);
                  setIsMapEditMode(false);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center shadow-sm ${
                  isPathEditMode ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {isPathEditMode ? <><CheckCircle2 className="w-4 h-4 mr-2" /> 편집 완료</> : <><Waypoints className="w-4 h-4 mr-2" /> 배관/선로 편집</>}
              </button>
            </div>
            {!isAdminMode && (
              <button
                onClick={() => setIsPinModalOpen(true)}
                className="text-[11px] font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" /> 편집하려면 관리자 잠금 해제
              </button>
            )}
          </div>
          <InteractiveMap 
            facilities={facilities} 
            equipment={rawEquipment}
            paths={paths}
            isEditMode={isMapEditMode} 
            isPathMode={isPathEditMode}
            onHotspotClick={(f) => setSelectedFacility(f)} 
            onEquipmentClick={(eq) => setSelectedEquipment(eq)}
            onPositionChange={handlePositionChange} 
            onAddPath={handleAddPath}
            onUpdatePath={handleUpdatePath}
            onDeletePath={handleDeletePath}
          />
        </div>
      );
      case 'building': return (
        <BuildingManager 
          facilities={facilities} 
          onRefresh={refreshDataFromSheets} 
          adminRole={isAdminMode ? adminOrg : null} 
          onViewDetail={(f) => setSelectedFacility(f)}
        />
      );
      case 'equipment': return (
        <EquipmentManager 
          equipment={rawEquipment} 
          onRefresh={refreshDataFromSheets} 
          onViewDetail={(eq) => setSelectedEquipment(eq)}
        />
      );
      case 'vehicle': return <VehicleManager vehicles={rawVehicles} onRefresh={refreshDataFromSheets} />;
      case 'landscaping': return <LandscapingView facilities={facilities} plans={landscapingPlans} logs={landscapingLogs} onRefresh={refreshDataFromSheets} onAdd={handleAddLandscaping} onUpdate={(id, data) => handleUpdateLog('LANDSCAPING', id, data)} />;
      case 'water': return <WaterQualityView facilities={facilities} equipment={rawEquipment} waterLogs={waterLogs} onAddLog={handleAddLog} onUpdateLog={(id, data) => handleUpdateLog('WATER_QUALITY', id, data)} onRefresh={refreshDataFromSheets} onEditEquipment={(eq) => setEditingEquipment(eq)} />;
      case 'construction': return <HistoryTable title="공사 및 대수선 관리 실적" type="construction" facilities={facilities} records={constructionLogs} onAdd={handleAddConstruction} onUpdate={(id, data) => handleUpdateLog('CONSTRUCTION', id, data)} />;
      case 'construction_results': return <HistoryTable title="공사실적 (연도별 전체 리스트)" type="construction_results" facilities={facilities} records={constructionResultsLogs} onAdd={(data) => handleAddLog('CONSTRUCTION_RESULTS', data)} onUpdate={(id, data) => handleUpdateLog('CONSTRUCTION_RESULTS', id, data)} />;
      case 'admin': return (
        <div className="space-y-8 animate-in fade-in duration-700">
          <div className="p-8 bg-white rounded-3xl border border-slate-100 shadow-sm">
            <GoogleSheetsIntegration />
          </div>
          <div className="p-8 bg-white rounded-3xl border border-slate-100 shadow-sm">
            <NoticeManager notices={notices} onRefresh={refreshDataFromSheets} onViewNotice={(n) => setSelectedNotice(n)} />
          </div>
        </div>
      );
    }
  };

  const formattedSyncTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    : null;

  const mobileQuickTabs = [
    { id: 'home', label: '홈', icon: Home },
    { id: 'map', label: '조감도', icon: MapIcon },
    { id: 'building', label: '건축물', icon: Building2 },
    { id: 'equipment', label: '설비', icon: Zap },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row overflow-x-hidden">
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 md:w-64 bg-white border-r border-slate-200 md:relative md:translate-x-0 transition-transform duration-300 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex flex-col h-full">
          <div className="p-5 md:p-6 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl overflow-hidden shadow-sm border border-slate-100 flex items-center justify-center bg-white">
                <img 
                  src={getDisplayImageUrl("https://drive.google.com/uc?export=view&id=1IhXDEQqanaawhtFsFlh8rvcB-KPo_WAS")} 
                  alt="보령학사 로고" 
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <h1 className="font-bold text-slate-900 leading-tight whitespace-nowrap">Boryeong Haksa</h1>
            </div>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              aria-label="메뉴 닫기"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <nav className="flex-1 px-3 py-4 md:py-5 space-y-1 overflow-y-auto">
            {navigation.map((item) => (
              <a key={item.id} href={`#${item.id}`} onClick={(e) => { e.preventDefault(); setActiveTab(item.id as any); setIsMobileMenuOpen(false); }} className={`flex items-center min-h-[44px] px-4 py-2.5 rounded-xl transition-all whitespace-nowrap ${activeTab === item.id ? 'bg-blue-600 text-white font-bold shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}>
                <item.icon className="w-5 h-5 mr-3 shrink-0" /> {item.name}
              </a>
            ))}
          </nav>
          <div className="p-4 border-t border-slate-100 space-y-2.5 bg-slate-50/50 pb-safe">
            <button
              onClick={() => { setIsAIAssistantOpen(true); setIsMobileMenuOpen(false); }}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-xs font-black shadow-sm hover:opacity-95 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" /> AI 시설 비서
            </button>
            <button
              onClick={() => setIsPinModalOpen(true)}
              className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-black border transition-all ${
                isAdminMode
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2">
                {isAdminMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {isAdminMode ? '관리자 편집 모드' : '열람 전용 모드'}
              </span>
              <span className="text-[10px] opacity-75">{isAdminMode ? '잠금' : 'PIN'}</span>
            </button>
            <PWAInstallButton />
          </div>
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Mobile Top App Bar */}
        <header className="md:hidden sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 shrink-0"
              aria-label="전체 메뉴 열기"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-black text-sm text-slate-900 truncate">
              {navigation.find(n => n.id === activeTab)?.name || '보령학사 FM'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setIsPinModalOpen(true)}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-[11px] font-black border flex items-center gap-1 whitespace-nowrap shrink-0 ${
                isAdminMode ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {isAdminMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{isAdminMode ? '편집' : '열람'}</span>
            </button>
            <PWAInstallButton compact />
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-5 md:p-8 pb-24 md:pb-8 overflow-y-auto">
          <OfflineIndicator />
          <PullToRefresh onRefresh={refreshDataFromSheets} pullingContent="" refreshingContent={<div className="p-4 flex flex-col items-center gap-2"><RefreshCw className="w-6 h-6 animate-spin text-blue-600" /><span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">실시간 동기화 중...</span></div>}>
            <div className="max-w-7xl mx-auto">
              <InAppBrowserBanner />
              <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-2.5">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="hidden md:block text-xl lg:text-2xl font-black text-slate-800 tracking-tight">
                    {navigation.find(n => n.id === activeTab)?.name}
                  </h2>
                  {activeTab === 'home' && (
                    <a 
                      href="https://docs.google.com/spreadsheets/d/1ODPGSImhLnwbu89bWQHLyu0zAaQJyvJs11yHiAr1-vA/edit?gid=643170951#gid=643170951"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] flex items-center px-3.5 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-black border border-emerald-200 hover:bg-emerald-600 hover:text-white transition-all whitespace-nowrap shrink-0"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" /> 구글시트로 가기
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  {formattedSyncTime && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 bg-white px-3 py-2 rounded-xl border border-slate-200 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-400" /> {formattedSyncTime} 동기화
                    </span>
                  )}
                  <button
                    onClick={refreshDataFromSheets}
                    disabled={isSyncingNow}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-slate-700 hover:text-blue-600 rounded-xl border border-slate-200 text-xs font-bold transition-all disabled:opacity-50 whitespace-nowrap shrink-0"
                    title="구글 시트와 즉시 동기화"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingNow ? 'animate-spin text-blue-600' : ''}`} />
                    {isSyncingNow ? '동기화 중' : '새로고침'}
                  </button>
                </div>
              </div>
              {renderContent()}
            </div>
          </PullToRefresh>
        </main>

        {/* Mobile Bottom Thumb Navigation Bar */}
        <nav
          aria-label="모바일 빠른 메뉴"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-16 pb-safe"
        >
          {mobileQuickTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors ${
                  isActive ? 'text-blue-600' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors ${
              !mobileQuickTabs.some((t) => t.id === activeTab) ? 'text-blue-600' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span>전체메뉴</span>
          </button>
        </nav>
      </div>
      {selectedFacility && (
        <FacilityDetailModal 
          facility={selectedFacility} 
          isAdmin={isAdminMode}
          onClose={() => setSelectedFacility(null)} 
          onUpdate={handleUpdateFacility}
          onStatusChange={handleFacilityStatusChange}
          onTriggerEmergency={(fac) => {
            setSelectedFacility(null);
            setEmergencyTarget({ facilityId: fac.id, detailLocation: '' });
          }}
        />
      )}
      {selectedEquipment && (
        <EquipmentDetailModal
          equipment={selectedEquipment}
          onClose={() => setSelectedEquipment(null)}
          onTriggerEmergency={(eq) => {
            const matchedFacility = facilities.find((f) => f.name === eq.orgName);
            setSelectedEquipment(null);
            setEmergencyTarget({
              facilityId: matchedFacility?.id || '',
              detailLocation: `${eq.name}${eq.location ? ` (${eq.location})` : ''}`,
            });
          }}
        />
      )}
      {selectedNotice && <NoticeDetailModal notice={selectedNotice} onClose={() => setSelectedNotice(null)} />}
      {editingEquipment && (
        <EquipmentEditModal 
          equipment={editingEquipment} 
          onClose={() => setEditingEquipment(null)} 
          onSave={async () => {
            await refreshDataFromSheets();
            setEditingEquipment(null);
          }} 
        />
      )}
      {isPinModalOpen && (
        <PinAuthModal
          isAdmin={isAdminMode}
          onUnlock={() => {
            setAdminUnlocked(true);
            setIsAdminMode(true);
          }}
          onLock={() => {
            setAdminUnlocked(false);
            setIsAdminMode(false);
            setIsMapEditMode(false);
            setIsPathEditMode(false);
          }}
          onClose={() => setIsPinModalOpen(false)}
        />
      )}
      {isAIAssistantOpen && (
        <AIAssistantModal
          facilities={facilities}
          equipment={rawEquipment}
          vehicles={rawVehicles}
          waterLogs={waterLogs}
          constructionLogs={constructionLogs}
          constructionResultsLogs={constructionResultsLogs}
          landscapingLogs={landscapingLogs}
          notices={notices}
          alerts={inspectionAlerts}
          onClose={() => setIsAIAssistantOpen(false)}
        />
      )}
      {emergencyTarget && (
        <EmergencyAlertModal
          facilities={facilities}
          contacts={contacts}
          initialFacilityId={emergencyTarget.facilityId}
          initialDetailLocation={emergencyTarget.detailLocation}
          onClose={() => setEmergencyTarget(null)}
        />
      )}
    </div>
  );
};

const navigation = [
  { name: '홈 대시보드', icon: Home, id: 'home' },
  { name: '조감도 탐색', icon: MapIcon, id: 'map' },
  { name: '건축물 현황', icon: Building2, id: 'building' },
  { name: '시설물 관리', icon: Zap, id: 'equipment' },
  { name: '차량 현황', icon: Truck, id: 'vehicle' },
  { name: '조경 관리', icon: Trees, id: 'landscaping' },
  { name: '수질 관리', icon: Droplets, id: 'water' },
  { name: '공사 관리', icon: Hammer, id: 'construction' },
  { name: '공사 실적', icon: ClipboardList, id: 'construction_results' },
  { name: '시스템 관리', icon: Settings, id: 'admin' },
];

export default App;
