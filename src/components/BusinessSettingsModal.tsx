import { useRef, useState } from 'react';
import { Download, RotateCcw, Trash, Upload, X } from 'lucide-react';
import type { BusinessConfig, KaratType } from '../utils/goldBusinessLogic';

interface BusinessSettingsModalProps {
  open: boolean;
  config: BusinessConfig;
  onClose: () => void;
  onSaveConfig: (next: BusinessConfig) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => boolean;
  onResetSampleData: () => void;
  onClearAllData: () => void;
}

export function BusinessSettingsModal({
  open,
  config,
  onClose,
  onSaveConfig,
  onExportBackup,
  onImportBackup,
  onResetSampleData,
  onClearAllData,
}: BusinessSettingsModalProps) {
  const [businessName, setBusinessName] = useState(config.businessName);
  const [ownerNote, setOwnerNote] = useState(config.ownerNote);
  const [currency, setCurrency] = useState<BusinessConfig['currency']>(config.currency);
  const [egyptianDefaultKarat, setEgyptianDefaultKarat] = useState<KaratType>(
    config.egyptianDefaultKarat,
  );
  const [italianDefaultKarat, setItalianDefaultKarat] = useState<KaratType>(
    config.italianDefaultKarat,
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      setStatusMsg('اسم المتجر مطلوب.');
      return;
    }
    onSaveConfig({
      businessName: businessName.trim(),
      ownerNote: ownerNote.trim() || 'إدارة مبيعات وأرباح الذهب',
      currency,
      egyptianDefaultKarat,
      italianDefaultKarat,
    });
    onClose();
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportBackup(String(reader.result || ''));
      setStatusMsg(ok ? 'تم استيراد النسخة الاحتياطية بنجاح.' : 'ملف النسخة الاحتياطية غير صالح.');
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-5 my-8">
        <div className="flex items-center justify-between">
          <h2 id="settings-modal-title" className="text-lg font-semibold text-slate-900">
            إعدادات المتجر وإعادة استخدام اللوحة
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="cfg-name" className="block text-xs font-medium text-slate-700 mb-1">
              اسم المحل / النشاط التجاري
            </label>
            <input
              id="cfg-name"
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="cfg-note" className="block text-xs font-medium text-slate-700 mb-1">
              وصف النشاط
            </label>
            <input
              id="cfg-note"
              type="text"
              value={ownerNote}
              onChange={(e) => setOwnerNote(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="cfg-currency" className="block text-xs font-medium text-slate-700 mb-1">
                العملة
              </label>
              <select
                id="cfg-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as BusinessConfig['currency'])}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                <option value="EGP">جنيه مصري (EGP)</option>
                <option value="SAR">ريال سعودي (SAR)</option>
                <option value="AED">درهم إماراتي (AED)</option>
                <option value="USD">دولار أمريكي (USD)</option>
                <option value="EUR">يورو (EUR)</option>
              </select>
            </div>
            <div>
              <label htmlFor="cfg-eg-karat" className="block text-xs font-medium text-slate-700 mb-1">
                عيار المصري الافتراضي
              </label>
              <select
                id="cfg-eg-karat"
                value={egyptianDefaultKarat}
                onChange={(e) => setEgyptianDefaultKarat(e.target.value as KaratType)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                <option value="21K">21K</option>
                <option value="18K">18K</option>
                <option value="24K">24K</option>
              </select>
            </div>
            <div>
              <label htmlFor="cfg-it-karat" className="block text-xs font-medium text-slate-700 mb-1">
                عيار الإيطالي الافتراضي
              </label>
              <select
                id="cfg-it-karat"
                value={italianDefaultKarat}
                onChange={(e) => setItalianDefaultKarat(e.target.value as KaratType)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                <option value="18K">18K</option>
                <option value="21K">21K</option>
                <option value="24K">24K</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              حفظ الإعدادات
            </button>
          </div>
        </form>

        <div className="border-t border-slate-200 pt-4 space-y-3">
          <p className="text-xs font-semibold text-slate-700">
            إدارة البيانات والنسخ الاحتياطي (إعادة استخدام الدفتر)
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تصدير نسخة احتياطية (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>استيراد نسخة (JSON)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileImport}
              className="sr-only"
              aria-label="استيراد ملف JSON"
            />

            <button
              type="button"
              onClick={() => {
                onResetSampleData();
                setStatusMsg('تمت استعادة البيانات التجريبية.');
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>استعادة البيانات التجريبية</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClearAllData();
                setStatusMsg('تم تفريغ الدفتر للبدء من الصفر.');
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              <Trash className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تفريغ كل البيانات (بدء جديد)</span>
            </button>
          </div>

          {statusMsg && (
            <p className="text-xs text-slate-700 font-medium">{statusMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
}
