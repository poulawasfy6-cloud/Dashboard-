import { useEffect, useRef, useState } from 'react';
import { Film, Loader2, Upload } from 'lucide-react';
import { authorizedFetch } from '../firebase';
import {
  formatBytes,
  parseGeminiErrorResponse,
  type VideoAnalysisResult,
} from '../utils/workspaceLogic';

interface VideoInspectorPanelProps {
  onSendToThinking: (title: string, content: string) => void;
}

const SAMPLE_ANALYSIS: VideoAnalysisResult = {
  summary:
    'مقطع فحص جودة دفعة أساور ذهب مصري عيار ٢١ وإيطالي عيار ١٨ داخل الورشة، يوضح سلامة الأقفال والتلميع.',
  keyMoments: [
    {
      timestamp: '00:08',
      title: 'فحص حلقات السوار المصري',
      detail: 'مراجعة تماسك اللحام وتساوي السماكة على طول السوار.',
    },
    {
      timestamp: '00:26',
      title: 'اختبار قفل الأمان الإيطالي',
      detail: 'فتح وإغلاق القفل المخفي للتأكد من ثباته وملاءمته للوزن.',
    },
    {
      timestamp: '00:44',
      title: 'المعاينة النهائية تحت الإضاءة',
      detail: 'تحقق من خلو السطح من الخدوش قبل التغليف والتسليم.',
    },
  ],
  visualObservations: [
    'سطح العمل منظم ومغطى بقماش مخملي لحماية الأساور من الاحتكاك.',
    'ظهر ختم الدمغة واضحاً على القفل الإيطالي عند الثانية 00:31.',
  ],
  audioAndDialogue:
    'تعليق صوتي من الفني يوضح وزن كل قطعة ومطابقتها لفاتورة التاجر.',
  actionItems: [
    'اعتماد تغليف القطع المفحوصة في علب مبطنة منفصلة.',
    'إضافة بطاقة الوزن والعيار لكل سوار قبل الشحن.',
  ],
};

const FOCUS_PRESETS = [
  {
    id: 'full',
    label: 'فحص شامل',
    prompt:
      'حلل هذا الفيديو باللغة العربية لاستخراج اللحظات الرئيسية بالتوقيت، الملاحظات البصرية، الحوار، والتوصيات.',
  },
  {
    id: 'moments',
    label: 'اللحظات والتوقيتات',
    prompt:
      'حدد كل مرحلة مهمة في الفيديو باللغة العربية مع التوقيت الدقيق MM:SS ووصف مختصر.',
  },
  {
    id: 'audit',
    label: 'فحص جودة المشغولات',
    prompt:
      'افحص تفاصيل الأساور والمشغولات الذهبية أو المحتوى الظاهر في الفيديو واذكر أي ملاحظات جودة باللغة العربية.',
  },
];

function parseTimestampToSec(ts: string): number {
  const parts = ts.split(':').map((n) => Number(n));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

export function VideoInspectorPanel({ onSendToThinking }: VideoInspectorPanelProps) {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [focusPreset, setFocusPreset] = useState<string>('full');
  const [prompt, setPrompt] = useState<string>(FOCUS_PRESETS[0].prompt);
  const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(SAMPLE_ANALYSIS);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [creatingDemo, setCreatingDemo] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setVideoFile(file);
    setVideoUrl(URL.createObjectURL(file));
    setAnalysis(null);
  };

  const handleGenerateSampleClip = async () => {
    if (typeof MediaRecorder === 'undefined') {
      setError('المتصفح لا يدعم إنشاء مقطع تجريبي. يرجى رفع ملف فيديو MP4 أو WebM.');
      return;
    }
    setError(null);
    setCreatingDemo(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      const stream = canvas.captureStream(24);
      const mimeType = MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : 'video/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      recorder.start();
      const start = performance.now();
      const durationMs = 2400;

      const drawFrame = (now: number) => {
        const elapsed = now - start;
        const progress = Math.min(1, elapsed / durationMs);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(36, 36, 568, 288);

        ctx.fillStyle = '#d97706';
        ctx.fillRect(60, 210, Math.round(520 * progress), 22);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 22px sans-serif';
        ctx.fillText('Gold Bracelet Showcase Clip', 60, 100);
        ctx.font = '400 16px monospace';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(`Stage: ${progress < 0.5 ? '21K Egyptian' : '18K Italian'}`, 60, 140);
        ctx.fillText(`Progress: ${Math.round(progress * 100)}%`, 60, 172);

        if (elapsed < durationMs) {
          requestAnimationFrame(drawFrame);
        } else {
          recorder.stop();
        }
      };

      requestAnimationFrame(drawFrame);
      const blob = await done;
      const sampleFile = new File([blob], 'bracelet-showcase-sample.webm', {
        type: mimeType,
      });
      setVideoFile(sampleFile);
      setVideoUrl(URL.createObjectURL(sampleFile));
      setAnalysis(null);
    } catch {
      setError('تعذر إنشاء المقطع التجريبي في هذا المتصفح.');
    } finally {
      setCreatingDemo(false);
    }
  };

  const handleAnalyzeVideo = async () => {
    if (!videoFile) {
      setError('يرجى رفع ملف فيديو أو إنشاء مقطع تجريبي أولاً.');
      return;
    }

    setError(null);
    setAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('video', videoFile, videoFile.name);
      formData.append('prompt', prompt);

      const res = await authorizedFetch('/api/gemini/analyze-video', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(parseGeminiErrorResponse(res.status, data));
        return;
      }
      setAnalysis(data.analysis);
    } catch {
      setError('حدث خطأ أثناء رفع الفيديو للتحليل.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSeek = (timestamp: string) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = parseTimestampToSec(timestamp);
    videoRef.current.play().catch(() => undefined);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          فحص مقاطع الفيديو للمشغولات والورشة
        </h1>
        <p className="mt-1 text-sm sm:text-base text-slate-600 max-w-2xl">
          ارفع فيديو عرض الأساور أو جرد الورشة لاستخراج أبرز اللحظات والتوصيات عبر نموذج Gemini 4 Neon.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="video-source-heading"
          className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="video-source-heading" className="text-lg font-semibold text-slate-900">
              مصدر الفيديو وسؤال الفحص
            </h2>
            {videoFile && (
              <span className="font-mono text-xs text-slate-500 tabular-nums" dir="ltr">
                {videoFile.name} · {formatBytes(videoFile.size)}
              </span>
            )}
          </div>

          {videoUrl ? (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
              <video
                ref={videoRef}
                controls
                src={videoUrl}
                className="w-full aspect-video object-contain"
              />
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-8 text-center space-y-3">
              <Film className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-900">
                  اختر ملف فيديو بصيغة MP4 أو WebM أو MOV
                </p>
                <p className="text-xs text-slate-500">
                  يُعرض حالياً نموذج استرشادي لنتيجة الفحص في الجهة المقابلة.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{videoFile ? 'تغيير الفيديو' : 'رفع فيديو'}</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateSampleClip}
              disabled={creatingDemo}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {creatingDemo && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{creatingDemo ? 'جاري الإنشاء...' : 'إنشاء مقطع تجريبي'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleFileChange}
              className="sr-only"
              aria-label="رفع ملف فيديو"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700">نطاق الفحص</span>
            <div className="flex flex-wrap gap-1.5">
              {FOCUS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setFocusPreset(preset.id);
                    setPrompt(preset.prompt);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    focusPreset === preset.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="video-prompt" className="block text-xs font-medium text-slate-700 mb-1.5">
              سؤال التحليل المخصص
            </label>
            <textarea
              id="video-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleAnalyzeVideo}
            disabled={analyzing || !videoFile}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {analyzing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{analyzing ? 'جاري التحليل عبر Gemini 4 Neon...' : 'تحليل الفيديو (Gemini 4 Neon)'}</span>
          </button>
        </section>

        <section
          aria-labelledby="video-results-heading"
          className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="video-results-heading" className="text-lg font-semibold text-slate-900">
                نتائج تحليل الفيديو
              </h2>
              <p className="text-xs text-slate-500 font-mono">
                gemini-4-neon
              </p>
            </div>

            {analysis && (
              <button
                type="button"
                onClick={() =>
                  onSendToThinking(
                    videoFile ? `تحليل فيديو: ${videoFile.name}` : 'تقرير فحص الفيديو',
                    `${analysis.summary}\n\nالتوصيات:\n${analysis.actionItems.join('\n')}`,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <span>إرسال للمستشار العميق</span>
              </button>
            )}
          </div>

          {!analysis ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center">
              <p className="text-sm text-slate-600">
                شغّل التحليل على الفيديو المختار لاستخراج التوقيتات والملاحظات والتوصيات.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-slate-500">الملخص التنفيذي</h3>
                <p className="mt-1.5 text-sm text-slate-800 leading-relaxed">
                  {analysis.summary}
                </p>
              </div>

              {analysis.keyMoments.length > 0 && (
                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                    أبرز اللحظات
                  </h3>
                  <ul className="divide-y divide-slate-100">
                    {analysis.keyMoments.map((moment, idx) => (
                      <li key={idx} className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => handleSeek(moment.timestamp)}
                          disabled={!videoUrl}
                          className="font-mono text-xs font-semibold text-blue-700 hover:underline disabled:text-slate-600 disabled:no-underline shrink-0 tabular-nums pt-0.5"
                        >
                          {moment.timestamp}
                        </button>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{moment.title}</p>
                          <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                            {moment.detail}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.visualObservations.length > 0 && (
                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold text-slate-500 mb-2">
                    الملاحظات البصرية
                  </h3>
                  <ul className="space-y-1.5 list-disc pr-4 text-xs sm:text-sm text-slate-700">
                    {analysis.visualObservations.map((obs, idx) => (
                      <li key={idx}>{obs}</li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.audioAndDialogue && (
                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                    الصوت والتعليق
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {analysis.audioAndDialogue}
                  </p>
                </div>
              )}

              {analysis.actionItems.length > 0 && (
                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold text-slate-500 mb-2">
                    إجراءات مقترحة
                  </h3>
                  <ul className="space-y-1.5 list-disc pr-4 text-xs sm:text-sm text-slate-800">
                    {analysis.actionItems.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
