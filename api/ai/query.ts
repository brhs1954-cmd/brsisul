import { GoogleGenAI } from '@google/genai';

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
    const { question, context } = body as { question?: string; context?: unknown };

    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: '질문 내용을 입력해 주세요.' });
      return;
    }

    const serializedContext = JSON.stringify(context ?? {}).slice(0, 60000);
    const response = await generateWithRetry(ai, {
      contents: `현재 시스템 데이터(JSON 요약):\n${serializedContext}\n\n사용자 질문:\n${question.trim()}`,
      config: {
        systemInstruction:
          '당신은 "보령학사 시설물 통합관리 시스템"의 전문 시설관리 AI 어시스턴트입니다. 제공된 시설물, 설비, 차량, 수질, 조경, 공사, 점검 일정 JSON 데이터만을 근거로 정확하고 실무에 바로 쓸 수 있는 한국어 답변을 작성하세요. 없는 데이터는 추측하지 말고 데이터에 없다고 명확히 안내하세요. 금액, 날짜, 기준치 초과 여부, 담당자 연락처 등은 보기 좋게 정리해 주세요.',
      },
    });

    res.status(200).json({ answer: response.text ?? '답변을 생성하지 못했습니다.' });
  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : 'AI 질의 처리 중 오류가 발생했습니다.';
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
