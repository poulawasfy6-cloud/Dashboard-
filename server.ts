import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import os from 'os';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  isAllowedAudioMime,
  isAllowedVideoMime,
  verifyFirebaseIdTokenAndWorkspaceAccess,
} from './src/utils/serverAuth.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const MAX_PROMPT_CHARS = 12000;
const MAX_CONTEXT_CHARS = 24000;

interface FirebaseClientConfigFile {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseServerConfig(): { projectId: string; firestoreDatabaseId: string } {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(
      fs.readFileSync(configPath, 'utf8'),
    ) as FirebaseClientConfigFile;
    return {
      projectId: String(parsed.projectId || ''),
      firestoreDatabaseId: String(parsed.firestoreDatabaseId || '(default)'),
    };
  } catch {
    return { projectId: '', firestoreDatabaseId: '(default)' };
  }
}

const firebaseServerConfig = loadFirebaseServerConfig();

const ALLOWED_INTELLIGENCE_MODELS = new Set([
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-carbon',
]);

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractErrorDetails(err: unknown): { status: number; message: string; code: string } {
  const anyErr = err as {
    status?: number;
    statusCode?: number;
    code?: string | number;
    message?: string;
    error?: { code?: number; status?: string; message?: string };
  };

  const rawMessage =
    anyErr?.error?.message ||
    anyErr?.message ||
    'Unexpected Gemini API error.';

  let status = Number(anyErr?.status || anyErr?.statusCode || anyErr?.error?.code || 500);
  if (!Number.isFinite(status) || status < 400 || status > 599) {
    status = 500;
  }

  const upper = rawMessage.toUpperCase();
  if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429')) status = 429;
  else if (upper.includes('PERMISSION_DENIED') || upper.includes('403')) status = 403;
  else if (upper.includes('API_KEY_INVALID')) status = 400;
  else if (upper.includes('NOT_FOUND')) status = 404;

  const code = String(anyErr?.error?.status || anyErr?.code || `HTTP_${status}`);
  return { status, message: rawMessage, code };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 45 * 1024 * 1024, // 45 MB cap
  },
});

async function startServer() {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '4mb' }));

  const requireAuthorizedCaller: express.RequestHandler = async (req, res, next) => {
    const result = await verifyFirebaseIdTokenAndWorkspaceAccess({
      authHeader: req.header('authorization'),
      projectId: firebaseServerConfig.projectId,
      firestoreDatabaseId: firebaseServerConfig.firestoreDatabaseId,
    });
    if (!result.ok) {
      res.status(result.status).json({
        error: result.error,
        code: result.status === 401 ? 'UNAUTHENTICATED' : 'PERMISSION_DENIED',
      });
      return;
    }
    next();
  };

  app.get('/api/health', (_req, res) => {
    const hasApiKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
    );
    res.json({ ok: true, hasApiKey });
  });

  app.use('/api/gemini', requireAuthorizedCaller);

  // 1. Multi-model Gemini Intelligence endpoint
  app.post('/api/gemini/intelligence', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: 'Gemini API key is not configured in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const { model, prompt, context, taskType } = req.body ?? {};
    if (typeof model !== 'string' || !ALLOWED_INTELLIGENCE_MODELS.has(model)) {
      res.status(400).json({
        error: 'Unsupported model requested.',
        code: 'INVALID_MODEL',
      });
      return;
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({
        error: 'Prompt text is required.',
        code: 'EMPTY_PROMPT',
      });
      return;
    }
    if (prompt.length > MAX_PROMPT_CHARS) {
      res.status(400).json({
        error: 'Prompt exceeds maximum allowed length.',
        code: 'PROMPT_TOO_LONG',
      });
      return;
    }

    const safeContext =
      typeof context === 'string' && context.trim()
        ? context.trim().slice(0, MAX_CONTEXT_CHARS)
        : '';

    const fullPrompt = safeContext
      ? `Context:\n${safeContext}\n\nTask (${typeof taskType === 'string' ? taskType.slice(0, 48) : 'General'}):\n${prompt.trim()}`
      : prompt.trim();

    try {
      const config: {
        systemInstruction: string;
        thinkingConfig?: { thinkingLevel: ThinkingLevel };
      } = {
        systemInstruction:
          'You are an analytical studio collaborator inside Lumen Workspace. Provide clear, well-structured, accurate markdown output without filler.',
      };

      if (model === 'gemini-4-carbon') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
      }

      const response = await ai.models.generateContent({
        model,
        contents: fullPrompt,
        config,
      });

      res.json({
        text: response.text ?? '',
        model,
      });
    } catch (err) {
      const { status, message, code } = extractErrorDetails(err);
      res.status(status).json({ error: message, code });
    }
  });

  // 2. Audio Transcription endpoint using gemini-3.5-transcribe
  app.post('/api/gemini/transcribe', upload.single('audio'), async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: 'Gemini API key is not configured in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    if (!req.file) {
      res.status(400).json({
        error: 'Please record or upload an audio file.',
        code: 'AUDIO_REQUIRED',
      });
      return;
    }
    if (!isAllowedAudioMime(req.file.mimetype || '')) {
      res.status(400).json({
        error: 'Unsupported audio MIME type.',
        code: 'INVALID_AUDIO_TYPE',
      });
      return;
    }

    const instruction =
      typeof req.body?.prompt === 'string' && req.body.prompt.trim()
        ? req.body.prompt.trim().slice(0, MAX_PROMPT_CHARS)
        : 'Transcribe this audio accurately. Preserve speaker turns if distinguishable and use clean punctuation.';

    try {
      const base64Audio = req.file.buffer.toString('base64');
      const mimeType = req.file.mimetype || 'audio/webm';

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
            { text: instruction },
          ],
        },
      });

      res.json({
        transcript: response.text ?? '',
        model: 'gemini-3.5-transcribe',
        mimeType,
        sizeBytes: req.file.size,
      });
    } catch (err) {
      const { status, message, code } = extractErrorDetails(err);
      res.status(status).json({ error: message, code });
    }
  });

  // 3. Video Analysis endpoint using gemini-4-neon
  app.post('/api/gemini/analyze-video', upload.single('video'), async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: 'Gemini API key is not configured in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    if (!req.file) {
      res.status(400).json({
        error: 'Please upload a video file to analyze.',
        code: 'VIDEO_REQUIRED',
      });
      return;
    }
    if (!isAllowedVideoMime(req.file.mimetype || '')) {
      res.status(400).json({
        error: 'Unsupported video MIME type.',
        code: 'INVALID_VIDEO_TYPE',
      });
      return;
    }

    const userFocus =
      typeof req.body?.prompt === 'string' && req.body.prompt.trim()
        ? req.body.prompt.trim().slice(0, MAX_PROMPT_CHARS)
        : 'Analyze this video thoroughly for key moments with timestamps, visual observations, audio/dialogue, and concrete action items.';

    const mimeType = req.file.mimetype || 'video/mp4';
    const inlineThresholdBytes = 18 * 1024 * 1024;
    let tempFilePath: string | null = null;
    let uploadedFileName: string | null = null;

    try {
      let videoPart:
        | { inlineData: { mimeType: string; data: string } }
        | { fileData: { fileUri: string; mimeType: string } };

      if (req.file.size <= inlineThresholdBytes) {
        videoPart = {
          inlineData: {
            mimeType,
            data: req.file.buffer.toString('base64'),
          },
        };
      } else {
        const ext = path.extname(req.file.originalname || '') || '.mp4';
        tempFilePath = path.join(os.tmpdir(), `lumen-video-${Date.now()}${ext}`);
        await fs.promises.writeFile(tempFilePath, req.file.buffer);

        const uploaded = await ai.files.upload({
          file: tempFilePath,
          config: { mimeType },
        });

        uploadedFileName = uploaded.name ?? null;
        let fileState = uploaded.state;
        let fileUri = uploaded.uri;

        let attempts = 0;
        while (fileState === 'PROCESSING' && attempts < 24 && uploadedFileName) {
          await new Promise((r) => setTimeout(r, 2500));
          const latest = await ai.files.get({ name: uploadedFileName });
          fileState = latest.state;
          fileUri = latest.uri;
          attempts += 1;
        }

        if (fileState === 'FAILED' || !fileUri) {
          throw new Error('Video processing failed on Gemini File API.');
        }

        videoPart = {
          fileData: {
            fileUri,
            mimeType,
          },
        };
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-neon',
        contents: {
          parts: [
            videoPart,
            {
              text: `${userFocus}\n\nReturn structured JSON matching the schema.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Concise executive summary of the video content.',
              },
              keyMoments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timestamp: {
                      type: Type.STRING,
                      description: 'Timestamp in MM:SS format.',
                    },
                    title: {
                      type: Type.STRING,
                      description: 'Short label for the moment.',
                    },
                    detail: {
                      type: Type.STRING,
                      description: 'What happens at this moment.',
                    },
                  },
                },
              },
              visualObservations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Notable visual scenes, UI, objects, or environmental cues.',
              },
              audioAndDialogue: {
                type: Type.STRING,
                description: 'Summary of spoken dialogue, narration, or notable audio cues.',
              },
              actionItems: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Recommended follow-up actions based on the video.',
              },
            },
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson);

      res.json({
        analysis: {
          summary: String(parsed.summary || ''),
          keyMoments: Array.isArray(parsed.keyMoments) ? parsed.keyMoments : [],
          visualObservations: Array.isArray(parsed.visualObservations)
            ? parsed.visualObservations
            : [],
          audioAndDialogue: String(parsed.audioAndDialogue || ''),
          actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
        },
        model: 'gemini-4-neon',
        sizeBytes: req.file.size,
      });
    } catch (err) {
      const { status, message, code } = extractErrorDetails(err);
      res.status(status).json({ error: message, code });
    } finally {
      if (tempFilePath) {
        fs.promises.unlink(tempFilePath).catch(() => undefined);
      }
      if (uploadedFileName) {
        ai.files.delete({ name: uploadedFileName }).catch(() => undefined);
      }
    }
  });

  // 4. High-Thinking Deep Reasoning endpoint using gemini-4-carbon + ThinkingLevel.HIGH
  // Explicitly DO NOT set maxOutputTokens.
  app.post('/api/gemini/think', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: 'Gemini API key is not configured in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const { query, attachedContext } = req.body ?? {};
    if (typeof query !== 'string' || !query.trim()) {
      res.status(400).json({
        error: 'Please enter a complex query to analyze.',
        code: 'EMPTY_QUERY',
      });
      return;
    }
    if (query.length > MAX_PROMPT_CHARS) {
      res.status(400).json({
        error: 'Query exceeds maximum allowed length.',
        code: 'QUERY_TOO_LONG',
      });
      return;
    }

    const safeAttached =
      typeof attachedContext === 'string' && attachedContext.trim()
        ? attachedContext.trim().slice(0, MAX_CONTEXT_CHARS)
        : '';

    const combinedPrompt = safeAttached
      ? `${safeAttached}\n\n${query.trim()}`
      : query.trim();

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-carbon',
        contents: combinedPrompt,
        config: {
          systemInstruction:
            'You are a principal systems and research strategist. Break down complex, multi-constraint problems thoroughly, examine tradeoffs and edge cases, and present a decisive, structured recommendation.',
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
        },
      });

      res.json({
        answer: response.text ?? '',
        model: 'gemini-4-carbon',
        thinkingLevel: 'HIGH',
      });
    } catch (err) {
      const { status, message, code } = extractErrorDetails(err);
      res.status(status).json({ error: message, code });
    }
  });

  // Multer error handler
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (err instanceof multer.MulterError) {
        res.status(400).json({ error: err.message, code: err.code });
        return;
      }
      next(err);
    },
  );

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumen Workspace server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
