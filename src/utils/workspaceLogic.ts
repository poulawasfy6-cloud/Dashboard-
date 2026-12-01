export type WorkspaceSection = 'overview' | 'audio' | 'video' | 'thinking' | 'library';

export type GeminiModelId =
  | 'gemini-3.1-flash-lite'
  | 'gemini-4-hydrogen'
  | 'gemini-4-neon'
  | 'gemini-4-carbon';

export type SessionKind = 'audio' | 'video' | 'thinking' | 'note';

export interface VideoMoment {
  timestamp: string;
  title: string;
  detail: string;
}

export interface VideoAnalysisResult {
  summary: string;
  keyMoments: VideoMoment[];
  visualObservations: string[];
  audioAndDialogue: string;
  actionItems: string[];
}

export interface MediaSessionItem {
  id: string;
  title: string;
  kind: SessionKind;
  model: string;
  createdAt: string;
  durationSec?: number;
  fileSizeBytes?: number;
  summary: string;
  content: string;
  videoAnalysis?: VideoAnalysisResult;
  tags: string[];
}

export interface ModelProfile {
  id: GeminiModelId;
  label: string;
  role: string;
  description: string;
  latencyTier: 'الأسرع' | 'متوازن' | 'عميق' | 'أقصى عمق';
  requiresPaidKey: boolean;
}

export const MODEL_PROFILES: readonly ModelProfile[] = [
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite',
    role: 'صياغة وتلخيص سريع',
    description: 'تعديلات سريعة واستخلاص النقاط الفورية بأقل زمن استجابة.',
    latencyTier: 'الأسرع',
    requiresPaidKey: false,
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    role: 'تحليل يومي عام',
    description: 'ملخصات المبيعات اليومية، تقارير الأرباح، وصياغة الملاحظات.',
    latencyTier: 'متوازن',
    requiresPaidKey: false,
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    role: 'تحليل تفاعلي وفيديو',
    description: 'تحليل مقاطع الفيديو للمشغولات واستراتيجيات التسعير التفاعلية.',
    latencyTier: 'عميق',
    requiresPaidKey: true,
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon (تفكير عميق)',
    role: 'تفكير معماري ومالي عميق',
    description: 'أقصى عمق تحليل للقرارات المالية المعقدة مع تفعيل ThinkingLevel.HIGH.',
    latencyTier: 'أقصى عمق',
    requiresPaidKey: true,
  },
];

export const INITIAL_SESSIONS: MediaSessionItem[] = [];

export function filterSessions(
  sessions: readonly MediaSessionItem[],
  query: string,
  kindFilter: 'all' | SessionKind,
): MediaSessionItem[] {
  const normalized = query.trim().toLowerCase();
  return sessions.filter((item) => {
    if (kindFilter !== 'all' && item.kind !== kindFilter) {
      return false;
    }
    if (!normalized) {
      return true;
    }
    const haystack = [
      item.title,
      item.summary,
      item.content,
      item.model,
      ...item.tags,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalized);
  });
}

export interface WorkspaceMetrics {
  totalSessions: number;
  audioCount: number;
  videoCount: number;
  thinkingCount: number;
  totalDurationSec: number;
  totalWords: number;
}

export function computeWorkspaceMetrics(
  sessions: readonly MediaSessionItem[],
): WorkspaceMetrics {
  let audioCount = 0;
  let videoCount = 0;
  let thinkingCount = 0;
  let totalDurationSec = 0;
  let totalWords = 0;

  for (const s of sessions) {
    if (s.kind === 'audio') audioCount += 1;
    if (s.kind === 'video') videoCount += 1;
    if (s.kind === 'thinking') thinkingCount += 1;
    if (typeof s.durationSec === 'number' && Number.isFinite(s.durationSec)) {
      totalDurationSec += Math.max(0, s.durationSec);
    }
    const words = `${s.title} ${s.summary} ${s.content}`.trim().split(/\s+/).filter(Boolean);
    totalWords += words.length;
  }

  return {
    totalSessions: sessions.length,
    audioCount,
    videoCount,
    thinkingCount,
    totalDurationSec,
    totalWords,
  };
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validatePromptInput(
  prompt: string,
  maxLength = 12000,
): { valid: true; trimmed: string } | { valid: false; error: string } {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return { valid: false, error: 'يرجى كتابة السؤال أو التعليمات قبل التشغيل.' };
  }
  if (trimmed.length > maxLength) {
    return {
      valid: false,
      error: `يتجاوز النص الحد الأقصى (${maxLength.toLocaleString()} حرف). يرجى اختصاره أولاً.`,
    };
  }
  return { valid: true, trimmed };
}

export function buildThinkingContext(
  baseQuery: string,
  attachedSessions: readonly MediaSessionItem[],
): string {
  const trimmed = baseQuery.trim();
  if (attachedSessions.length === 0) {
    return trimmed;
  }
  const blocks = attachedSessions.map((session, idx) => {
    const header = `[مرجع ${idx + 1}: ${session.title} (${session.kind}, ${session.model})]`;
    return `${header}\nالملخص: ${session.summary}\nالتفاصيل:\n${session.content}`;
  });
  return `${blocks.join('\n\n---\n\n')}\n\n=== السؤال المعقد ===\n${trimmed}`;
}

export function parseGeminiErrorResponse(
  status: number,
  rawPayload: unknown,
): string {
  const payload =
    rawPayload && typeof rawPayload === 'object'
      ? (rawPayload as { error?: string; message?: string; code?: string })
      : {};
  const msg = (payload.error || payload.message || '').trim();
  const upper = `${msg} ${payload.code || ''}`.toUpperCase();

  if (status === 401) {
    return 'انتهت جلسة تسجيل الدخول أو أنك غير مسجل الدخول. يرجى تسجيل الدخول بحساب Google المعتمد ثم إعادة المحاولة.';
  }
  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED')) {
    return 'تم الوصول إلى حد الحصة أو أن هذا النموذج يتطلب مفتاح API مدفوع (429 RESOURCE_EXHAUSTED). يرجى التحقق من Settings > Secrets أو تجربة نموذج Gemini 4 Hydrogen.';
  }
  if (status === 403 || upper.includes('PERMISSION_DENIED')) {
    return 'تم رفض الصلاحية (403). تأكد من أن حسابك مفعّل في لوحة الأدمن أو من إعداد مفتاح Gemini API في Settings > Secrets.';
  }
  if (status === 400 && upper.includes('API_KEY_INVALID')) {
    return 'مفتاح API غير صالح (400). يرجى مراجعة الإعدادات في Settings > Secrets.';
  }
  if (status === 404 || upper.includes('NOT_FOUND')) {
    return msg || 'النموذج المطلوب غير متاح (404).';
  }
  return msg || `فشل الطلب برمز الحالة ${status}.`;
}
