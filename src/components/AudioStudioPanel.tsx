import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square, Upload } from 'lucide-react';
import { authorizedFetch } from '../firebase';
import {
  formatBytes,
  formatDuration,
  parseGeminiErrorResponse,
} from '../utils/workspaceLogic';

interface AudioStudioPanelProps {
  onSendToThinking: (title: string, content: string) => void;
}

export function AudioStudioPanel({ onSendToThinking }: AudioStudioPanelProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>(() => Array(20).fill(12));
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [transcript, setTranscript] = useState<string>('');
  const [customInstruction, setCustomInstruction] = useState<string>(
    'فرّغ هذا التسجيل الصوتي باللغة العربية بدقة مع تنظيم النقاط والأرقام.',
  );
  const [transcribing, setTranscribing] = useState(false);
  const [polishing, setPolishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const stopTracks = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setAudioLevels(Array(20).fill(12));
  };

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('التسجيل عبر الميكروفون غير مدعوم في هذا المتصفح. يمكنك رفع ملف صوتي بالأسفل.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        setFileName(`voice-note.${mimeType.includes('webm') ? 'webm' : 'm4a'}`);
        stopTracks();
      };

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(data);
          const bars: number[] = [];
          for (let i = 0; i < 20; i += 1) {
            const val = data[i % data.length] || 0;
            bars.push(Math.max(10, Math.round((val / 255) * 100)));
          }
          setAudioLevels(bars);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }

      recorder.start();
      setIsRecording(true);
      setElapsedSec(0);
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch {
      setError('تم رفض إذن الميكروفون أو لا يوجد ميكروفون متصل. يمكنك رفع ملف صوتي بدلاً من ذلك.');
      stopTracks();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setAudioBlob(file);
    setFileName(file.name);
    setElapsedSec(0);
    setAudioUrl(URL.createObjectURL(file));
  };

  const handleTranscribe = async () => {
    if (!audioBlob) {
      setError('قم بالتسجيل عبر الميكروفون أو برفع ملف صوتي أولاً.');
      return;
    }

    setError(null);
    setTranscribing(true);

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, fileName || 'recording.webm');
      formData.append('prompt', customInstruction);

      const res = await authorizedFetch('/api/gemini/transcribe', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(parseGeminiErrorResponse(res.status, data));
        return;
      }
      setTranscript(data.transcript || '');
    } catch {
      setError('تعذر رفع الملف الصوتي للتفريغ. يرجى المحاولة مرة أخرى.');
    } finally {
      setTranscribing(false);
    }
  };

  const handleQuickPolish = async () => {
    if (!transcript.trim()) return;
    setError(null);
    setPolishing(true);
    try {
      const res = await authorizedFetch('/api/gemini/intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-3.1-flash-lite',
          prompt: 'رتّب هذا التفريغ الصوتي في نقاط واضحة للمبيعات والأوزان والملاحظات باللغة العربية.',
          context: transcript,
          taskType: 'transcript-polish',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(parseGeminiErrorResponse(res.status, data));
        return;
      }
      if (data.text) setTranscript(data.text);
    } catch {
      setError('تعذر تنسيق النص.');
    } finally {
      setPolishing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          التفريغ الصوتي لملاحظات الورشة والمبيعات
        </h1>
        <p className="mt-1 text-sm sm:text-base text-slate-600 max-w-2xl">
          سجّل ملخص مبيعات اليوم أو أعمال الموظفين عبر الميكروفون ليتم تحويله إلى نص منظم باستخدام Gemini 3.5 Transcribe.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="audio-capture-heading"
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 id="audio-capture-heading" className="text-lg font-semibold text-slate-900">
              التسجيل أو رفع ملف صوتي
            </h2>
            <span className="font-mono text-sm font-medium text-slate-700 tabular-nums" dir="ltr">
              {formatDuration(elapsedSec)}
            </span>
          </div>

          <div
            aria-label="مؤشر مستوى الصوت"
            className="h-20 rounded-lg bg-slate-50 border border-slate-200 px-4 flex items-center justify-between gap-1.5"
          >
            {audioLevels.map((lvl, i) => (
              <div
                key={i}
                style={{ height: `${Math.min(100, Math.max(10, lvl))}%` }}
                className={`flex-1 rounded-sm transition-all duration-100 ${
                  isRecording ? 'bg-blue-600' : 'bg-slate-300'
                }`}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            {!isRecording ? (
              <button
                type="button"
                onClick={startRecording}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>تسجيل بالميكروفون</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 transition-colors whitespace-nowrap"
              >
                <Square className="h-4 w-4" aria-hidden="true" />
                <span>إيقاف التسجيل</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>رفع ملف صوتي</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFileChange}
              className="sr-only"
              aria-label="رفع ملف صوتي"
            />
          </div>

          {audioUrl && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600 gap-2">
                <span className="font-medium text-slate-900 truncate">{fileName}</span>
                {audioBlob && (
                  <span className="font-mono shrink-0 tabular-nums" dir="ltr">
                    {formatBytes(audioBlob.size)}
                  </span>
                )}
              </div>
              <audio controls src={audioUrl} className="w-full h-9" />
            </div>
          )}

          <div>
            <label htmlFor="audio-instruction" className="block text-xs font-medium text-slate-700 mb-1.5">
              تعليمات التفريغ
            </label>
            <input
              id="audio-instruction"
              type="text"
              value={customInstruction}
              onChange={(e) => setCustomInstruction(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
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
            onClick={handleTranscribe}
            disabled={transcribing || isRecording || !audioBlob}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {transcribing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{transcribing ? 'جاري تفريغ الصوت...' : 'تحويل الصوت إلى نص (Gemini 3.5)'}</span>
          </button>
        </section>

        <section
          aria-labelledby="transcript-output-heading"
          className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="transcript-output-heading" className="text-lg font-semibold text-slate-900">
                النص المفرّغ
              </h2>
              <p className="text-xs text-slate-500">
                يمكنك تعديله يدوياً أو تنسيقه بسرعة عبر Gemini 3.1 Flash Lite.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleQuickPolish}
                disabled={polishing || !transcript.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                {polishing && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>تنسيق سريع</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendToThinking(fileName || 'مذكرة صوتية', transcript)
                }
                disabled={!transcript.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
              >
                <span>إرسال للمستشار العميق</span>
              </button>
            </div>
          </div>

          <textarea
            aria-label="محرر النص المفرغ"
            rows={14}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="سجّل صوتك من الميكروفون أو ارفع ملفاً صوتياً ليظهر التفريغ هنا..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/50 p-4 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </section>
      </div>
    </div>
  );
}
