import { useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { CloudAccessState } from '../utils/cloudLedgerService';

interface AuthGateViewProps {
  mode: 'login' | 'loading' | 'denied';
  userEmail?: string | null;
  userName?: string | null;
  accessReason?: CloudAccessState['reason'];
  licenseNote?: string;
  authError?: string | null;
  onGoogleSignIn: () => void;
  onRetryAccess: () => void;
  onSignOut: () => void;
}

export function AuthGateView({
  mode,
  userEmail,
  userName,
  accessReason,
  licenseNote,
  authError,
  onGoogleSignIn,
  onRetryAccess,
  onSignOut,
}: AuthGateViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    if (!userEmail) return;
    await navigator.clipboard.writeText(userEmail).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getDeniedMessage = () => {
    switch (accessReason) {
      case 'suspended':
        return {
          title: 'تم إيقاف ترخيص اللوحة مؤقتاً',
          body: 'قام مسؤول النظام بإيقاف تفعيل هذا الحساب مؤقتاً. تواصل مع المالك لإعادة تفعيل الاشتراك.',
        };
      case 'expired':
        return {
          title: 'انتهت صلاحية الاشتراك',
          body: 'انتهت الفترة المحددة لهذا الحساب. يمكنك تجديد الاشتراك أو طلب تفعيل الترخيص الدائم من لوحة الأدمن.',
        };
      case 'unverified':
        return {
          title: 'الحساب غير موثّق',
          body: 'يرجى استخدام حساب Google موثّق البريد الإلكتروني للمتابعة بأمان.',
        };
      default:
        return {
          title: 'الحساب غير مفعّل للوصول للوحة التحكم',
          body: 'هذا النظام مخصص لحساب متجر واحد معتمد أو لمدير النظام. أرسل بريدك الإلكتروني الظاهر أدناه إلى مدير النظام لتفعيل حسابك من لوحة تحكم الأدمن.',
        };
    }
  };

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center px-4 py-10"
      dir="rtl"
    >
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-700 text-white shadow-sm">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            لوحة إدارة مبيعات وأرباح الذهب
          </h1>
          <p className="text-sm text-slate-600">
            متابعة يومية وشهرية لأساور الذهب المصري والإيطالي · الخزينة · شؤون الموظفين
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm space-y-5">
          {mode === 'loading' && (
            <div className="py-8 text-center space-y-3" role="status" aria-live="polite">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-amber-700 border-t-transparent" />
              <p className="text-sm font-medium text-slate-700">
                جاري التحقق من الحساب وصلاحيات الوصول...
              </p>
            </div>
          )}

          {mode === 'login' && (
            <>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-slate-900">تسجيل الدخول الآمن</h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  سجّل الدخول بحساب Google المعتمد للوصول إلى سجل المتجر أو لوحة تحكم الأدمن.
                </p>
              </div>

              <button
                type="button"
                onClick={onGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <KeyRound className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>تسجيل الدخول بحساب Google</span>
              </button>

              {authError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  {authError}
                </div>
              )}

              <ul className="space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <li className="flex items-start gap-2">
                  <ShieldCheck
                    className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>صلاحية حصرية لحساب واحد فقط للمتجر + تحكم كامل من لوحة الأدمن.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Lock
                    className="h-4 w-4 text-amber-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>حفظ سحابي مشفر ومرتبط بتاريخ كل يوم وشهر مع إمكانية نقل الملكية.</span>
                </li>
              </ul>
            </>
          )}

          {mode === 'denied' && (
            <>
              {(() => {
                const msg = getDeniedMessage();
                return (
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 text-amber-800 font-semibold text-sm">
                      <Lock className="h-4 w-4" aria-hidden="true" />
                      <span>{msg.title}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {msg.body}
                    </p>
                    {licenseNote && (
                      <p className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                        ملاحظة المسؤول: {licenseNote}
                      </p>
                    )}
                  </div>
                );
              })()}

              {userEmail && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <p className="text-xs text-slate-500">
                    الحساب المسجل حالياً {userName ? `(${userName})` : ''}:
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs sm:text-sm font-semibold text-slate-900 truncate" dir="ltr">
                      {userEmail}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>نسخ البريد</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onRetryAccess}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 py-2.5 text-xs sm:text-sm font-medium text-white hover:bg-amber-800 transition-colors"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>إعادة فحص التفعيل</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
