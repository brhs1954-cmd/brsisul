import { GoogleGenAI, Type } from '@google/genai';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
  let lastError: unknown;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContent({ ...params, model });
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient =
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED');
        if (!isTransient) throw err;
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY가 설정되어 있지 않습니다. 배포 환경 변수 또는 Settings > Secrets에서 API 키를 확인해 주세요.',
      });
      return;
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { imageData, mimeType, targetType } = body as {
      imageData?: string;
      mimeType?: string;
      targetType?: 'water_quality' | 'equipment' | 'maintenance';
    };

    if (!imageData || typeof imageData !== 'string') {
      res.status(400).json({ error: '분석할 이미지 데이터가 필요합니다.' });
      return;
    }

    const base64Data = imageData.includes(',') ? imageData.split(',')[1] : imageData;
    const resolvedMime =
      mimeType || (imageData.startsWith('data:image/png') ? 'image/png' : 'image/jpeg');

    const imagePart = {
      inlineData: {
        mimeType: resolvedMime,
        data: base64Data,
      },
    };

    if (targetType === 'water_quality') {
      const response = await generateWithRetry(ai, {
        contents: {
          parts: [
            imagePart,
            {
              text: '이 수질 측정기 화면 또는 수질 검사 성적서 이미지에서 측정 날짜(YYYY-MM-DD), pH, 잔류염소(mg/L), 탁도(NTU), 수온(℃), 담당자명, 특이사항/청소내용을 정확히 추출하세요. 이미지에 보이지 않는 값은 빈 문자열로 두세요.',
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              date: { type: Type.STRING },
              ph: { type: Type.STRING },
              chlorine: { type: Type.STRING },
              turbidity: { type: Type.STRING },
              temperature: { type: Type.STRING },
              worker: { type: Type.STRING },
              remarks: { type: Type.STRING },
            },
          },
        },
      });
      res.status(200).json({ result: JSON.parse((response.text ?? '{}').trim()) });
      return;
    }

    if (targetType === 'equipment') {
      const response = await generateWithRetry(ai, {
        contents: {
          parts: [
            imagePart,
            {
              text: '이 설비 명판, 장비 사진 또는 점검표에서 설비명, 주요제원(모델명/용량/전압/제조사 등), 설치일(YYYY-MM-DD), 권장 점검주기, AS업체명, 연락처, 비고 사항을 한국어로 추출하세요. 확인되지 않는 항목은 빈 문자열로 두세요.',
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              specs: { type: Type.STRING },
              installDate: { type: Type.STRING },
              cycle: { type: Type.STRING },
              asCompany: { type: Type.STRING },
              asTel: { type: Type.STRING },
              remarks: { type: Type.STRING },
            },
          },
        },
      });
      res.status(200).json({ result: JSON.parse((response.text ?? '{}').trim()) });
      return;
    }

    const response = await generateWithRetry(ai, {
      contents: {
        parts: [
          imagePart,
          {
            text: '이 현장 사진 또는 작업 내역서에서 점검/작업 제목, 작업 날짜(YYYY-MM-DD), 담당자/업체, 현장 상태 및 조치 필요사항 요약을 한국어로 추출하세요.',
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            date: { type: Type.STRING },
            worker: { type: Type.STRING },
            summary: { type: Type.STRING },
          },
        },
      },
    });
    res.status(200).json({ result: JSON.parse((response.text ?? '{}').trim()) });
  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : '이미지 분석 중 오류가 발생했습니다.';
    if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
      res.status(403).json({ error: 'GEMINI_API_KEY가 유효하지 않거나 권한이 없습니다.' });
      return;
    }
    if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
      res.status(429).json({ error: 'AI 요청 할당량이 일시적으로 초과되었습니다. 잠시 후 다시 시도해 주세요.' });
      return;
    }
    if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
      res.status(503).json({ error: '현재 AI 서버 요청이 일시적으로 몰려 있습니다. 잠시 후 다시 시도해 주세요.' });
      return;
    }
    res.status(500).json({ error: raw });
  }
}
