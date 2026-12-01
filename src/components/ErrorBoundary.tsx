import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  details: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    details: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendly = error.message || 'حدث خطأ غير متوقع.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
      };
      if (parsed && typeof parsed === 'object' && parsed.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          friendly =
            'تعذر إتمام العملية بسبب صلاحيات الوصول في قاعدة البيانات. تأكد من تفعيل حسابك من لوحة الأدمن.';
        } else {
          friendly = parsed.error;
        }
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, details: friendly };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6"
          dir="rtl"
        >
          <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h1 className="text-lg font-bold text-slate-900">
                تعذر إكمال العملية بأمان
              </h1>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">{this.state.details}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>إعادة تحميل لوحة التحكم</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
