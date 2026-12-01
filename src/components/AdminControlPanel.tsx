import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  saveClientLicenseSettings,
  transferAdminOwnership,
} from '../utils/cloudLedgerService';
import {
  normalizeEmail,
  type ClientLicenseRecord,
  type LicenseStatus,
  type PlanType,
  type SystemOwnershipRecord,
} from '../utils/firebasePayloadGuard';

interface AdminControlPanelProps {
  uid: string;
  currentUserEmail: string;
  ownership: SystemOwnershipRecord | null;
  license: ClientLicenseRecord | null;
  onLicenseUpdated: (next: ClientLicenseRecord) => void;
  onOwnershipTransferred: () => void;
}

function msToIsoDateInput(ms: number): string {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  if (year >= 2090) return '';
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${m}-${day}`;
}

export function AdminControlPanel({
  uid,
  currentUserEmail,
  ownership,
  license,
  onLicenseUpdated,
  onOwnershipTransferred,
}: AdminControlPanelProps) {
  const [clientEmail, setClientEmail] = useState(license?.clientEmail || '');
  const [clientUsername, setClientUsername] = useState(
    license?.clientUsername || 'حساب المتجر الرئيسي',
  );
  const [status, setStatus] = useState<LicenseStatus>(license?.status || 'active');
  const [planType, setPlanType] = useState<PlanType>(license?.planType || 'trial');
  const [hasExpiry, setHasExpiry] = useState<boolean>(license?.hasExpiry ?? false);
  const [expiresAtDate, setExpiresAtDate] = useState<string>(() =>
    msToIsoDateInput(license?.expiresAtMs ?? Date.UTC(2099, 11, 31)),
  );
  const [note, setNote] = useState(license?.note || '');
  const [savingLicense, setSavingLicense] = useState(false);
  const [licenseFeedback, setLicenseFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Ownership transfer state
  const [newAdminEmail, setNewAdminEmail] = useState(license?.clientEmail || '');
  const [confirmAdminEmail, setConfirmAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState(license?.clientUsername || '');
  const [ackTransfer, setAckTransfer] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [transferFeedback, setTransferFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const handleSaveLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    setLicenseFeedback(null);

    if (hasExpiry && !expiresAtDate) {
      setLicenseFeedback({ type: 'err', text: 'اختر تاريخ انتهاء الصلاحية أولاً.' });
      return;
    }

    setSavingLicense(true);
    try {
      const result = await saveClientLicenseSettings({
        uid,
        clientEmail,
        clientUsername,
        status,
        planType,
        hasExpiry: planType === 'lifetime' ? false : hasExpiry,
        expiresAtIsoDate: expiresAtDate,
        note,
      });

      if (!result.ok) {
        setLicenseFeedback({ type: 'err', text: result.error });
        return;
      }

      onLicenseUpdated(result.data);
      setLicenseFeedback({
        type: 'ok',
        text: 'تم حفظ إعدادات الحساب والترخيص وتطبيقها فوراً في قاعدة البيانات.',
      });
    } catch {
      setLicenseFeedback({
        type: 'err',
        text: 'تعذر حفظ إعدادات الترخيص. تأكد من اتصالك وصلاحيات الأدمن.',
      });
    } finally {
      setSavingLicense(false);
    }
  };

  const handleQuickSuspendToggle = async () => {
    const nextStatus: LicenseStatus = status === 'suspended' ? 'active' : 'suspended';
    setStatus(nextStatus);
    setSavingLicense(true);
    setLicenseFeedback(null);
    try {
      const result = await saveClientLicenseSettings({
        uid,
        clientEmail,
        clientUsername,
        status: nextStatus,
        planType,
        hasExpiry: planType === 'lifetime' ? false : hasExpiry,
        expiresAtIsoDate: expiresAtDate,
        note,
      });
      if (result.ok) {
        onLicenseUpdated(result.data);
        setLicenseFeedback({
          type: 'ok',
          text:
            nextStatus === 'suspended'
              ? 'تم إيقاف حساب العميل فوراً ولن يتمكن من الدخول.'
              : 'تم إعادة تفعيل حساب العميل بنجاح.',
        });
      } else {
        setLicenseFeedback({ type: 'err', text: result.error });
      }
    } finally {
      setSavingLicense(false);
    }
  };

  const handleTransferOwnership = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferFeedback(null);

    const target = normalizeEmail(newAdminEmail);
    const confirmTarget = normalizeEmail(confirmAdminEmail);

    if (!target || target !== confirmTarget) {
      setTransferFeedback({
        type: 'err',
        text: 'تأكد من كتابة البريد الإلكتروني للمالك الجديد وتطابقه في خانة التأكيد.',
      });
      return;
    }
    if (target === normalizeEmail(currentUserEmail)) {
      setTransferFeedback({
        type: 'err',
        text: 'البريد المدخل هو بريدك الحالي بالفعل.',
      });
      return;
    }
    if (!ackTransfer) {
      setTransferFeedback({
        type: 'err',
        text: 'يرجى تحديد مربع الموافقة على نقل ملكية الأدمن بالكامل.',
      });
      return;
    }

    setTransferring(true);
    try {
      const res = await transferAdminOwnership({
        uid,
        currentAdminEmail: ownership?.adminEmail || currentUserEmail,
        newAdminEmail: target,
        newAdminName: newAdminName.trim() || 'المالك الجديد',
        clientUsername: clientUsername.trim() || newAdminName.trim() || 'حساب المتجر',
      });
      if (!res.ok) {
        setTransferFeedback({ type: 'err', text: res.error });
        return;
      }
      onOwnershipTransferred();
    } catch {
      setTransferFeedback({
        type: 'err',
        text: 'تعذر إتمام نقل الملكية. حاول مرة أخرى.',
      });
    } finally {
      setTransferring(false);
    }
  };

  const statusBadge =
    status === 'suspended'
      ? { label: 'موقوف مؤقتاً', cls: 'bg-red-50 text-red-800 border-red-200' }
      : status === 'sold'
        ? { label: 'مباع نهائياً', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
        : { label: 'نشط ويعمل', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 mb-1">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>لوحة تحكم المالك والأدمن (Admin Control Panel)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            التحكم في الترخيص وحساب العميل ونقل الملكية
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            حدّد الحساب الوحيد المسموح له بتشغيل لوحة المتجر، أوقف أو فعّل الاستخدام في أي لحظة، وعند البيع النهائي انقل ملكية الأدمن كاملةً إلى المشتري.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs space-y-0.5 shrink-0">
          <p className="text-slate-500">الأدمن الحالي للنظام</p>
          <p className="font-mono font-semibold text-slate-900" dir="ltr">
            {ownership?.adminEmail || currentUserEmail}
          </p>
        </div>
      </div>

      {/* Section 1: Single Client License Control */}
      <section
        aria-labelledby="client-license-heading"
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700 shrink-0">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="client-license-heading" className="text-base font-bold text-slate-900">
                إعداد حساب العميل الواحد والترخيص
              </h2>
              <p className="text-xs text-slate-500">
                لا يُسمح لأي بريد إلكتروني آخر بالدخول غير بريدك كأدمن وهذا الحساب المعتمد فقط.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${statusBadge.cls}`}
            >
              {statusBadge.label}
            </span>
            <button
              type="button"
              onClick={handleQuickSuspendToggle}
              disabled={savingLicense}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                status === 'suspended'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{status === 'suspended' ? 'إعادة تفعيل فوري' : 'إيقاف مؤقت فوري'}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveLicense} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="lic-email" className="block text-xs font-medium text-slate-700 mb-1">
                بريد Google المعتمد للعميل (حساب واحد)
              </label>
              <input
                id="lic-email"
                type="email"
                dir="ltr"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="brother@gmail.com"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                اتركه فارغاً لقفل اللوحة على حسابك أنت فقط قبل التسليم.
              </p>
            </div>

            <div>
              <label
                htmlFor="lic-username"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                اسم المستخدم / اسم حساب المتجر
              </label>
              <input
                id="lic-username"
                type="text"
                value={clientUsername}
                onChange={(e) => setClientUsername(e.target.value)}
                placeholder="مثال: أحمد - ورشة النور"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label htmlFor="lic-status" className="block text-xs font-medium text-slate-700 mb-1">
                حالة التفعيل
              </label>
              <select
                id="lic-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as LicenseStatus)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                <option value="active">نشط — مسموح بالدخول والعمل</option>
                <option value="suspended">موقوف مؤقتاً — إغلاق اللوحة فوراً</option>
                <option value="sold">مباع نهائياً — ترخيص دائم</option>
              </select>
            </div>

            <div>
              <label htmlFor="lic-plan" className="block text-xs font-medium text-slate-700 mb-1">
                نوع الباقة / الاتفاق
              </label>
              <select
                id="lic-plan"
                value={planType}
                onChange={(e) => {
                  const nextPlan = e.target.value as PlanType;
                  setPlanType(nextPlan);
                  if (nextPlan === 'lifetime') setHasExpiry(false);
                }}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                <option value="trial">فترة تجربة / معاينة</option>
                <option value="monthly">اشتراك بتاريخ انتهاء</option>
                <option value="lifetime">بيع نهائي مدى الحياة</option>
              </select>
            </div>
          </div>

          {planType !== 'lifetime' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg bg-slate-50 border border-slate-200 p-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasExpiry}
                  onChange={(e) => setHasExpiry(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-amber-700"
                />
                <span>تفعيل تاريخ انتهاء تلقائي للوصول</span>
              </label>
              {hasExpiry && (
                <div className="flex items-center gap-2">
                  <label htmlFor="lic-expiry" className="text-xs text-slate-600">
                    ينتهي في:
                  </label>
                  <input
                    id="lic-expiry"
                    type="date"
                    dir="ltr"
                    value={expiresAtDate}
                    onChange={(e) => setExpiresAtDate(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="lic-note" className="block text-xs font-medium text-slate-700 mb-1">
              ملاحظة إدارية (تظهر للمستخدم إذا تم الإيقاف)
            </label>
            <input
              id="lic-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثال: حساب التجربة قبل التسليم النهائي"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          {licenseFeedback && (
            <div
              role="status"
              className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
                licenseFeedback.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{licenseFeedback.text}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingLicense}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{savingLicense ? 'جاري الحفظ...' : 'حفظ وتطبيق صلاحيات العميل'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Section 2: Full Ownership Transfer (Sell & Handover) */}
      <section
        aria-labelledby="transfer-heading"
        className="rounded-xl border border-amber-200 bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-800 shrink-0">
            <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="transfer-heading" className="text-base font-bold text-slate-900">
              نقل ملكية الأدمن بالكامل عند البيع النهائي
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              استخدم هذا القسم فقط بعد استلام المقابل المادي وإتمام البيع لأخيك أو المشتري. بمجرد النقل، يصبح البريد الجديد هو المالك والأدمن الوحيد للوحة وتفقد صلاحية الأدمن من حسابك الحالي.
            </p>
          </div>
        </div>

        <form onSubmit={handleTransferOwnership} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="tr-email" className="block text-xs font-medium text-slate-700 mb-1">
                بريد Google للمالك الجديد
              </label>
              <input
                id="tr-email"
                type="email"
                dir="ltr"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="new-owner@gmail.com"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="tr-confirm-email"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                تأكيد البريد الإلكتروني للمالك الجديد
              </label>
              <input
                id="tr-confirm-email"
                type="email"
                dir="ltr"
                value={confirmAdminEmail}
                onChange={(e) => setConfirmAdminEmail(e.target.value)}
                placeholder="أعد كتابة البريد للتأكيد"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label htmlFor="tr-name" className="block text-xs font-medium text-slate-700 mb-1">
                اسم المالك الجديد
              </label>
              <input
                id="tr-name"
                type="text"
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="مثال: أحمد (مالك المتجر)"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950 cursor-pointer">
            <input
              type="checkbox"
              checked={ackTransfer}
              onChange={(e) => setAckTransfer(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-amber-400 text-amber-700"
            />
            <span>
              أقر برغبتي في نقل ملكية الأدمن والتحكم الكامل باللوحة إلى الحساب المحدد أعلاه، وأعلم أن هذا الإجراء يسلم الصلاحيات للمالك الجديد فوراً.
            </span>
          </label>

          {transferFeedback && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-center gap-2"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{transferFeedback.text}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={transferring}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-50"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              <span>{transferring ? 'جاري نقل الملكية...' : 'نقل الملكية النهائية وتسليم اللوحة'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
