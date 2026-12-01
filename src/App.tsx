import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AdminControlPanel } from './components/AdminControlPanel';
import { AudioStudioPanel } from './components/AudioStudioPanel';
import { AuthGateView } from './components/AuthGateView';
import { BusinessSettingsModal } from './components/BusinessSettingsModal';
import { DeepThinkingPanel } from './components/DeepThinkingPanel';
import { EmployeesPayrollPanel } from './components/EmployeesPayrollPanel';
import { GoldOverviewPanel } from './components/GoldOverviewPanel';
import { SalesLedgerPanel } from './components/SalesLedgerPanel';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TransactionsPanel } from './components/TransactionsPanel';
import { VideoInspectorPanel } from './components/VideoInspectorPanel';
import { auth, googleProvider } from './firebase';
import {
  loadOrInitializeCloudWorkspace,
  persistWorkspaceToCloud,
  resolveUserAccessAndBootstrap,
  subscribeClientLicense,
  type CloudAccessState,
} from './utils/cloudLedgerService';
import { isLicenseCurrentlyValid, normalizeEmail } from './utils/firebasePayloadGuard';
import {
  DEFAULT_BUSINESS_CONFIG,
  INITIAL_EMPLOYEES,
  INITIAL_SALES,
  INITIAL_TRANSACTIONS,
  INITIAL_WORK_LOGS,
  buildMonthlyComparison,
  computePeriodComparison,
  filterByDateRange,
  getInitialDateFilter,
  getLocalTodayIso,
  listAvailableMonths,
  resolveDateRange,
  summarizeCashflow,
  summarizeEmployeePayroll,
  summarizeSales,
  type BusinessConfig,
  type DashboardSection,
  type DateRangeFilter,
  type EmployeeProfile,
  type EmployeeWorkLog,
  type SaleEntry,
  type TransactionEntry,
} from './utils/goldBusinessLogic';

const STORAGE_KEY = 'gold-bracelet-ledger-ar-v2';

interface PersistedLedger {
  config: BusinessConfig;
  sales: SaleEntry[];
  transactions: TransactionEntry[];
  employees: EmployeeProfile[];
  workLogs: EmployeeWorkLog[];
}

function loadLocalFallbackLedger(): PersistedLedger {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedLedger>;
      if (
        parsed.config &&
        Array.isArray(parsed.sales) &&
        Array.isArray(parsed.transactions) &&
        Array.isArray(parsed.employees) &&
        Array.isArray(parsed.workLogs)
      ) {
        return {
          config: parsed.config,
          sales: parsed.sales,
          transactions: parsed.transactions,
          employees: parsed.employees,
          workLogs: parsed.workLogs,
        };
      }
    }
  } catch {
    // Fallback to initial data
  }
  return {
    config: DEFAULT_BUSINESS_CONFIG,
    sales: INITIAL_SALES,
    transactions: INITIAL_TRANSACTIONS,
    employees: INITIAL_EMPLOYEES,
    workLogs: INITIAL_WORK_LOGS,
  };
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessState, setAccessState] = useState<CloudAccessState | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const [initial] = useState<PersistedLedger>(loadLocalFallbackLedger);
  const [config, setConfig] = useState<BusinessConfig>(initial.config);
  const [sales, setSales] = useState<SaleEntry[]>(initial.sales);
  const [transactions, setTransactions] = useState<TransactionEntry[]>(initial.transactions);
  const [employees, setEmployees] = useState<EmployeeProfile[]>(initial.employees);
  const [workLogs, setWorkLogs] = useState<EmployeeWorkLog[]>(initial.workLogs);

  const workspaceOwnerIdRef = useRef<string>('');
  const monthKeysRef = useRef<string[]>([]);
  const cloudReadyRef = useRef<boolean>(false);
  const skipNextSyncRef = useRef<boolean>(false);

  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>(() =>
    getInitialDateFilter(initial.sales, initial.transactions),
  );

  const [saleModalSignal, setSaleModalSignal] = useState(0);
  const [txModalSignal, setTxModalSignal] = useState(0);
  const [workModalSignal, setWorkModalSignal] = useState(0);

  const [thinkingPrefill, setThinkingPrefill] = useState<{
    title: string;
    content: string;
  } | null>(null);

  const verifyAndLoadSession = useCallback(async (user: User) => {
    setAccessLoading(true);
    setCloudError(null);
    cloudReadyRef.current = false;

    try {
      const resolved = await resolveUserAccessAndBootstrap({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'مستخدم',
        emailVerified: user.emailVerified,
      });
      setAccessState(resolved);

      if (resolved.role === 'admin' || resolved.role === 'client') {
        const localSeed = loadLocalFallbackLedger();
        const loaded = await loadOrInitializeCloudWorkspace({
          uid: user.uid,
          seedLedger: localSeed,
        });
        workspaceOwnerIdRef.current = loaded.ownerId;
        monthKeysRef.current = loaded.monthKeys;
        skipNextSyncRef.current = true;
        setConfig(loaded.config);
        setEmployees(loaded.employees);
        setSales(loaded.sales);
        setTransactions(loaded.transactions);
        setWorkLogs(loaded.workLogs);
        setDateFilter(getInitialDateFilter(loaded.sales, loaded.transactions));
        cloudReadyRef.current = true;
      }
    } catch {
      setCloudError('تعذر مزامنة البيانات السحابية. يرجى إعادة المحاولة.');
    } finally {
      setAccessLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      setAuthError(null);
      if (!user) {
        cloudReadyRef.current = false;
        setAccessState(null);
        setActiveSection('overview');
        return;
      }
      void verifyAndLoadSession(user);
    });
    return unsub;
  }, [verifyAndLoadSession]);

  // Real-time license watch for single licensed client account
  useEffect(() => {
    if (!firebaseUser || accessState?.role !== 'client') return;
    const userEmail = normalizeEmail(firebaseUser.email || '');

    const unsub = subscribeClientLicense(
      (nextLicense) => {
        if (!nextLicense) {
          cloudReadyRef.current = false;
          setAccessState({
            role: 'denied',
            reason: 'unassigned',
            ownership: null,
            license: null,
          });
          return;
        }
        const check = isLicenseCurrentlyValid(nextLicense, userEmail);
        if (!check.authorized) {
          cloudReadyRef.current = false;
          setAccessState({
            role: 'denied',
            reason: check.reason,
            ownership: null,
            license: nextLicense,
          });
        } else {
          setAccessState((prev) => (prev ? { ...prev, license: nextLicense } : prev));
        }
      },
      () => {
        cloudReadyRef.current = false;
        setAccessState({
          role: 'denied',
          reason: 'suspended',
          ownership: null,
          license: null,
        });
      },
    );

    return unsub;
  }, [firebaseUser, accessState?.role]);

  // Save locally & sync debounced to Firestore whenever ledger changes
  useEffect(() => {
    try {
      const snapshot: PersistedLedger = {
        config,
        sales,
        transactions,
        employees,
        workLogs,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota issues
    }

    if (!cloudReadyRef.current || !firebaseUser) return;
    if (accessState?.role !== 'admin' && accessState?.role !== 'client') return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      void persistWorkspaceToCloud({
        uid: firebaseUser.uid,
        ownerId: workspaceOwnerIdRef.current || firebaseUser.uid,
        previousMonthKeys: monthKeysRef.current,
        config,
        employees,
        sales,
        transactions,
        workLogs,
      })
        .then((nextMonthKeys) => {
          monthKeysRef.current = nextMonthKeys;
          setCloudError(null);
        })
        .catch(() => {
          setCloudError('تعذر حفظ التعديل الأخير في السحابة. تحقق من الاتصال أو الصلاحيات.');
        });
    }, 450);

    return () => window.clearTimeout(timer);
  }, [config, sales, transactions, employees, workLogs, firebaseUser, accessState?.role]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'المتصفح منع فتح نافذة تسجيل الدخول. افتح الرابط في Chrome أو Safari واسمح بالنوافذ المنبثقة.',
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'هذا الرابط غير مضاف بعد في قائمة النطاقات المصرح بها (Authorized domains) داخل إعدادات Firebase Authentication.',
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('تحقق من اتصال الإنترنت ثم أعد محاولة تسجيل الدخول.');
      } else {
        setAuthError('تعذر تسجيل الدخول عبر Google حالياً. حاول مرة أخرى.');
      }
    }
  };

  const handleSignOut = async () => {
    cloudReadyRef.current = false;
    await signOut(auth).catch(() => undefined);
    setAccessState(null);
    setActiveSection('overview');
  };

  const resolvedRange = useMemo(() => resolveDateRange(dateFilter), [dateFilter]);
  const availableMonths = useMemo(
    () => listAvailableMonths(sales, transactions, workLogs),
    [sales, transactions, workLogs],
  );
  const filteredSales = useMemo(
    () => filterByDateRange(sales, resolvedRange.startDate, resolvedRange.endDate),
    [sales, resolvedRange],
  );
  const filteredTransactions = useMemo(
    () => filterByDateRange(transactions, resolvedRange.startDate, resolvedRange.endDate),
    [transactions, resolvedRange],
  );
  const filteredWorkLogs = useMemo(
    () => filterByDateRange(workLogs, resolvedRange.startDate, resolvedRange.endDate),
    [workLogs, resolvedRange],
  );

  const salesSummary = useMemo(() => summarizeSales(filteredSales), [filteredSales]);
  const cashflow = useMemo(
    () => summarizeCashflow(filteredTransactions),
    [filteredTransactions],
  );
  const payroll = useMemo(
    () => summarizeEmployeePayroll(employees, workLogs),
    [employees, workLogs],
  );
  const periodComparison = useMemo(
    () => computePeriodComparison(sales, transactions, dateFilter),
    [sales, transactions, dateFilter],
  );
  const monthlyRows = useMemo(
    () => buildMonthlyComparison(sales, transactions, workLogs),
    [sales, transactions, workLogs],
  );

  const handleSelectMonth = (monthKey: string) => {
    setDateFilter({ preset: 'customMonth', selectedMonth: monthKey });
  };

  // Sales handlers
  const handleAddSale = (draft: Omit<SaleEntry, 'id'>) => {
    const id = `sale-${Date.now()}`;
    setSales((prev) => [{ ...draft, id }, ...prev]);
  };

  const handleUpdateSale = (updated: SaleEntry) => {
    setSales((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const handleDeleteSale = (id: string) => {
    setSales((prev) => prev.filter((s) => s.id !== id));
  };

  // Transactions handlers
  const handleAddTransaction = (draft: Omit<TransactionEntry, 'id'>) => {
    const id = `tx-${Date.now()}`;
    setTransactions((prev) => [{ ...draft, id }, ...prev]);
  };

  const handleUpdateTransaction = (updated: TransactionEntry) => {
    setTransactions((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  // Employee & Work Log handlers
  const handleAddEmployee = (draft: Omit<EmployeeProfile, 'id'>) => {
    setEmployees((prev) => [...prev, { ...draft, id: `emp-${Date.now()}` }]);
  };

  const handleUpdateEmployee = (updated: EmployeeProfile) => {
    setEmployees((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  };

  const handleDeleteEmployee = (id: string) => {
    setEmployees((prev) => prev.filter((e) => e.id !== id));
    setWorkLogs((prev) => prev.filter((w) => w.employeeId !== id));
  };

  const handleAddWorkLog = (draft: Omit<EmployeeWorkLog, 'id'>) => {
    setWorkLogs((prev) => [{ ...draft, id: `work-${Date.now()}` }, ...prev]);
  };

  const handleUpdateWorkLog = (updated: EmployeeWorkLog) => {
    setWorkLogs((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
  };

  const handleDeleteWorkLog = (id: string) => {
    setWorkLogs((prev) => prev.filter((w) => w.id !== id));
  };

  const handleSettleEmployeePayout = (
    employeeId: string,
    amountOwed: number,
    employeeName: string,
  ) => {
    if (amountOwed <= 0) return;
    const today = getLocalTodayIso();
    setWorkLogs((prev) =>
      prev.map((log) =>
        log.employeeId === employeeId && log.status === 'غير مدفوع'
          ? { ...log, status: 'مدفوع', paidDate: today }
          : log,
      ),
    );
    handleAddTransaction({
      date: today,
      direction: 'out',
      category: 'صرف مستحقات موظفين',
      goldOrigin: 'عام',
      description: `سداد مستحقات الموظف: ${employeeName}`,
      amount: amountOwed,
      paymentMethod: 'نقدي',
    });
  };

  // Backup / Reset / Clear handlers
  const handleExportBackup = () => {
    const payload: PersistedLedger = {
      config,
      sales,
      transactions,
      employees,
      workLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gold-ledger-backup-${getLocalTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<PersistedLedger>;
      if (
        !parsed.config ||
        !Array.isArray(parsed.sales) ||
        !Array.isArray(parsed.transactions) ||
        !Array.isArray(parsed.employees) ||
        !Array.isArray(parsed.workLogs)
      ) {
        return false;
      }
      setConfig(parsed.config);
      setSales(parsed.sales);
      setTransactions(parsed.transactions);
      setEmployees(parsed.employees);
      setWorkLogs(parsed.workLogs);
      return true;
    } catch {
      return false;
    }
  };

  const handleResetSampleData = () => {
    setConfig(DEFAULT_BUSINESS_CONFIG);
    setSales(INITIAL_SALES);
    setTransactions(INITIAL_TRANSACTIONS);
    setEmployees(INITIAL_EMPLOYEES);
    setWorkLogs(INITIAL_WORK_LOGS);
  };

  const handleClearAllData = () => {
    setSales([]);
    setTransactions([]);
    setEmployees([]);
    setWorkLogs([]);
  };

  const triggerQuickLogSale = () => {
    setActiveSection('sales');
    setSaleModalSignal((c) => c + 1);
  };

  const triggerQuickLogTx = () => {
    setActiveSection('transactions');
    setTxModalSignal((c) => c + 1);
  };

  const triggerQuickLogWork = () => {
    setActiveSection('employees');
    setWorkModalSignal((c) => c + 1);
  };

  const handleSendToThinking = (title: string, content: string) => {
    setThinkingPrefill({ title, content });
    setActiveSection('thinking');
  };

  // Auth / Access Gate rendering
  if (!authReady || (firebaseUser && accessLoading)) {
    return (
      <AuthGateView
        mode="loading"
        onGoogleSignIn={handleGoogleSignIn}
        onRetryAccess={() => {
          if (firebaseUser) void verifyAndLoadSession(firebaseUser);
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!firebaseUser) {
    return (
      <AuthGateView
        mode="login"
        authError={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onRetryAccess={() => undefined}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!accessState || accessState.role === 'denied') {
    return (
      <AuthGateView
        mode="denied"
        userEmail={firebaseUser.email}
        userName={firebaseUser.displayName}
        accessReason={accessState?.reason}
        licenseNote={accessState?.license?.note}
        onGoogleSignIn={handleGoogleSignIn}
        onRetryAccess={() => void verifyAndLoadSession(firebaseUser)}
        onSignOut={handleSignOut}
      />
    );
  }

  const isAdmin = accessState.role === 'admin';
  const accountLabel =
    accessState.role === 'client' && accessState.license?.clientUsername
      ? accessState.license.clientUsername
      : firebaseUser.email || 'مستخدم معتمد';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex" dir="rtl">
      <Sidebar
        config={config}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onQuickLogSale={triggerQuickLogSale}
        onOpenSettings={() => setSettingsOpen(true)}
        onSignOut={handleSignOut}
        isAdmin={isAdmin}
        accountLabel={accountLabel}
        salesSummary={salesSummary}
        cashflow={cashflow}
        payroll={payroll}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          businessName={config.businessName}
          activeSection={activeSection}
          isAdmin={isAdmin}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectSection={setActiveSection}
          onOpenSettings={() => setSettingsOpen(true)}
          onQuickLogSale={triggerQuickLogSale}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 max-w-[1320px] w-full mx-auto">
          {cloudError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs sm:text-sm text-red-800"
            >
              {cloudError}
            </div>
          )}

          {activeSection === 'overview' && (
            <GoldOverviewPanel
              config={config}
              allSales={sales}
              allTransactions={transactions}
              sales={filteredSales}
              salesSummary={salesSummary}
              transactions={filteredTransactions}
              cashflow={cashflow}
              payroll={payroll}
              dateFilter={dateFilter}
              resolvedRange={resolvedRange}
              availableMonths={availableMonths}
              periodComparison={periodComparison}
              monthlyRows={monthlyRows}
              onChangeDateFilter={setDateFilter}
              onSelectMonth={handleSelectMonth}
              onNavigate={setActiveSection}
              onQuickLogSale={triggerQuickLogSale}
              onQuickLogTransaction={triggerQuickLogTx}
              onQuickLogWork={triggerQuickLogWork}
            />
          )}

          {activeSection === 'sales' && (
            <SalesLedgerPanel
              config={config}
              sales={filteredSales}
              dateFilter={dateFilter}
              resolvedRange={resolvedRange}
              availableMonths={availableMonths}
              onChangeDateFilter={setDateFilter}
              onAddSale={handleAddSale}
              onUpdateSale={handleUpdateSale}
              onDeleteSale={handleDeleteSale}
              openModalSignal={saleModalSignal}
            />
          )}

          {activeSection === 'transactions' && (
            <TransactionsPanel
              config={config}
              transactions={filteredTransactions}
              dateFilter={dateFilter}
              resolvedRange={resolvedRange}
              availableMonths={availableMonths}
              onChangeDateFilter={setDateFilter}
              onAddTransaction={handleAddTransaction}
              onUpdateTransaction={handleUpdateTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              openModalSignal={txModalSignal}
            />
          )}

          {activeSection === 'employees' && (
            <EmployeesPayrollPanel
              config={config}
              employees={employees}
              allWorkLogs={workLogs}
              workLogs={filteredWorkLogs}
              dateFilter={dateFilter}
              resolvedRange={resolvedRange}
              availableMonths={availableMonths}
              onChangeDateFilter={setDateFilter}
              onAddEmployee={handleAddEmployee}
              onUpdateEmployee={handleUpdateEmployee}
              onDeleteEmployee={handleDeleteEmployee}
              onAddWorkLog={handleAddWorkLog}
              onUpdateWorkLog={handleUpdateWorkLog}
              onDeleteWorkLog={handleDeleteWorkLog}
              onSettleEmployeePayout={handleSettleEmployeePayout}
              openWorkModalSignal={workModalSignal}
            />
          )}

          {activeSection === 'audio' && (
            <AudioStudioPanel onSendToThinking={handleSendToThinking} />
          )}

          {activeSection === 'video' && (
            <VideoInspectorPanel onSendToThinking={handleSendToThinking} />
          )}

          {activeSection === 'thinking' && (
            <DeepThinkingPanel
              config={config}
              salesSummary={salesSummary}
              cashflow={cashflow}
              payroll={payroll}
              prefillTitle={thinkingPrefill?.title}
              prefillContext={thinkingPrefill?.content}
            />
          )}

          {activeSection === 'admin' && isAdmin && (
            <AdminControlPanel
              uid={firebaseUser.uid}
              currentUserEmail={firebaseUser.email || ''}
              ownership={accessState.ownership}
              license={accessState.license}
              onLicenseUpdated={(next) =>
                setAccessState((prev) => (prev ? { ...prev, license: next } : prev))
              }
              onOwnershipTransferred={() => {
                setActiveSection('overview');
                void verifyAndLoadSession(firebaseUser);
              }}
            />
          )}
        </main>
      </div>

      <BusinessSettingsModal
        key={settingsOpen ? `open-${config.businessName}` : 'closed'}
        open={settingsOpen}
        config={config}
        onClose={() => setSettingsOpen(false)}
        onSaveConfig={setConfig}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onResetSampleData={handleResetSampleData}
        onClearAllData={handleClearAllData}
      />
    </div>
  );
}
