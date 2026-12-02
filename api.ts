
import { GOOGLE_SHEET_API_URL } from './data';

async function safeFetchJson(url: string, options: RequestInit = {}, retries = 1): Promise<any> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      if (retries > 0) {
        await new Promise(res => setTimeout(res, 1000));
        return safeFetchJson(url, options, retries - 1);
      }
      console.warn(`[ApiService] HTTP Error ${response.status} for ${url}`);
      return null;
    }

    const text = await response.text();
    if (!text || text.trim() === '') return null;
    
    try {
      return JSON.parse(text);
    } catch (jsonErr) {
      console.warn('[ApiService] Failed to parse JSON response:', text.slice(0, 100));
      return null;
    }
  } catch (error: any) {
    if (retries > 0 && error.name !== 'AbortError') {
      await new Promise(res => setTimeout(res, 1000));
      return safeFetchJson(url, options, retries - 1);
    }
    console.warn('[ApiService] Network request error:', error?.message || error);
    return null;
  }
}

export const ApiService = {
  async fetchData(sheetName?: string) {
    try {
      const url = sheetName 
        ? `${GOOGLE_SHEET_API_URL}?sheet=${encodeURIComponent(sheetName)}` 
        : GOOGLE_SHEET_API_URL;
        
      const data = await safeFetchJson(url, { method: 'GET' }, 1);
      return data;
    } catch (error) {
      console.warn('[ApiService] fetchData error:', error);
      return null;
    }
  },

  async submitData(payload: { 
    id?: string;
    org: string; 
    category: string; 
    title: string; 
    value: any;
    originalTitle?: string;
    originalDate?: string;
    originalOrg?: string;
  }) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...payload, action: 'LOG' }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Submission error:', error);
      return { success: false };
    }
  },

  async updateLogData(payload: { 
    id?: string;
    org: string; 
    category: string; 
    title: string; 
    value: any;
    originalTitle?: string;
    originalDate?: string;
    originalOrg?: string;
  }) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...payload, action: 'UPDATE_LOG' }),
      }, 1);
      return { success: result?.result === 'success', message: result?.message };
    } catch (error) {
      console.warn('[ApiService] Update log error:', error);
      return { success: false };
    }
  },

  async savePath(path: any) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'SAVE_PATH', path, ...path }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Path save error:', error);
      return { success: false };
    }
  },

  async deletePath(id: string) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'DELETE_PATH', id }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Path delete error:', error);
      return { success: false };
    }
  },

  async updatePath(id: string, points: any[], meta?: { name?: string; description?: string }) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'UPDATE_PATH', id, points, ...(meta || {}) }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Path update error:', error);
      return { success: false };
    }
  },

  async updateFacilityStatus(id: string, status: string) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'UPDATE_FACILITY_STATUS', id, status }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Facility status update error:', error);
      return { success: false };
    }
  },

  async deleteNotice(id: string) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'DELETE_NOTICE', id: id }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Notice delete error:', error);
      return { success: false };
    }
  },

  async updateNotice(id: string, info: any) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'UPDATE_NOTICE', id, info }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Notice update error:', error);
      return { success: false };
    }
  },

  async updateBuildingInfo(id: string, info: any) {
    try {
      const payload = {
        action: 'UPDATE_BUILDING',
        id: id,
        info: info,
        ...info,
        coordX: info.x,
        coordY: info.y
      };

      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Update error:', error);
      return { success: false };
    }
  },

  async updateEquipmentInfo(id: string, info: any) {
    try {
      const payload = {
        action: 'UPDATE_EQUIPMENT',
        id: id,
        info: info,
        ...info,
        coordX: info.x,
        coordY: info.y
      };
      
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Equipment update error:', error);
      return { success: false };
    }
  },

  async addEquipment(info: any) {
    try {
      const payload = {
        action: 'ADD_EQUIPMENT',
        info: info,
        ...info,
        coordX: info.x,
        coordY: info.y
      };

      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      }, 1);
      if (result?.result === 'success') return { success: true };
      
      return this.updateEquipmentInfo(info.id, info);
    } catch (error) {
      console.warn('[ApiService] Equipment add error:', error);
      return this.updateEquipmentInfo(info.id, info);
    }
  },

  async updatePosition(id: string, x: number, y: number) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ 
          action: 'UPDATE_POSITION',
          id: id,
          coordX: x,
          coordY: y
        }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Position update error:', error);
      return { success: false };
    }
  },

  async updateEquipmentPosition(id: string, x: number, y: number) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ 
          action: 'UPDATE_EQUIPMENT_POSITION',
          id: id,
          coordX: x,
          coordY: y
        }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Equipment position update error:', error);
      return { success: false };
    }
  },

  async updateLandscapingPlan(plans: any[]) {
    try {
      const result = await safeFetchJson(GOOGLE_SHEET_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'UPDATE_LANDSCAPING_PLAN', plans }),
      }, 1);
      return { success: result?.result === 'success' };
    } catch (error) {
      console.warn('[ApiService] Landscaping plan update error:', error);
      return { success: false };
    }
  },

  async analyzeImageWithAI(imageData: string, targetType: 'water_quality' | 'equipment' | 'maintenance', mimeType?: string) {
    const response = await fetch('/api/ai/analyze-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageData, mimeType, targetType }),
    });
    const rawText = await response.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }
    if (!response.ok || !data) {
      if (response.status === 404 || rawText.includes('The page could not be found')) {
        throw new Error('AI 백엔드 API(/api/ai/analyze-image)를 찾을 수 없습니다. 정적 호스팅 환경이거나 서버 라우트가 배포되지 않았습니다.');
      }
      throw new Error(data?.error || `AI 이미지 분석 요청 실패 (HTTP ${response.status})`);
    }
    return data.result;
  },

  async queryAI(question: string, context: unknown) {
    const response = await fetch('/api/ai/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, context }),
    });
    const rawText = await response.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }
    if (!response.ok || !data) {
      if (response.status === 404 || rawText.includes('The page could not be found')) {
        throw new Error('AI 백엔드 API(/api/ai/query)를 찾을 수 없습니다. 정적 호스팅 환경이거나 서버 라우트가 배포되지 않았습니다.');
      }
      throw new Error(data?.error || `AI 질의 요청 실패 (HTTP ${response.status})`);
    }
    return data.answer as string;
  }
};
