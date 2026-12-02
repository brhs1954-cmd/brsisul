import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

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
        if (!isTransient) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown, fallback: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : fallback;
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return {
      status: 403,
      message: 'GEMINI_API_KEY가 유효하지 않거나 권한이 없습니다. Settings > Secrets에서 API 키를 확인해 주세요.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI 요청 할당량이 일시적으로 초과되었습니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: '현재 AI 서버 요청이 일시적으로 몰려 있습니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  return { status: 500, message: raw || fallback };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '12mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiEnabled: Boolean(process.env.GEMINI_API_KEY) });
  });

  // OCR / Vision extraction for Water Quality reports, Equipment nameplates, or Maintenance receipts
  app.post('/api/ai/analyze-image', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY가 설정되어 있지 않습니다. Settings > Secrets에서 API 키를 확인해 주세요.',
        });
        return;
      }

      const { imageData, mimeType, targetType } = req.body as {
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
        mimeType ||
        (imageData.startsWith('data:image/png') ? 'image/png' : 'image/jpeg');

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
                date: { type: Type.STRING, description: 'YYYY-MM-DD format if present' },
                ph: { type: Type.STRING, description: 'Numeric pH value as string' },
                chlorine: { type: Type.STRING, description: 'Residual chlorine mg/L as string' },
                turbidity: { type: Type.STRING, description: 'Turbidity NTU as string' },
                temperature: { type: Type.STRING, description: 'Water temperature Celsius as string' },
                worker: { type: Type.STRING, description: 'Inspector or worker name' },
                remarks: { type: Type.STRING, description: 'Summary of notes or test remarks in Korean' },
              },
            },
          },
        });
        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json({ result: parsed });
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
        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json({ result: parsed });
        return;
      }

      // Default: maintenance / inspection photo summary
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
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ result: parsed });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, '이미지 분석 중 오류가 발생했습니다.');
      console.error('[AI analyze-image error]', formatted.message);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Natural-language facility briefing & Q&A
  app.post('/api/ai/query', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY가 설정되어 있지 않습니다. Settings > Secrets에서 API 키를 확인해 주세요.',
        });
        return;
      }

      const { question, context } = req.body as {
        question?: string;
        context?: unknown;
      };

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

      res.json({ answer: response.text ?? '답변을 생성하지 못했습니다.' });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, 'AI 질의 처리 중 오류가 발생했습니다.');
      console.error('[AI query error]', formatted.message);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Boryeong Haksa FM server listening on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
