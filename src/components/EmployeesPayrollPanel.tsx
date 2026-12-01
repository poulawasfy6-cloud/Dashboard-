import { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { TimePeriodBar } from './TimePeriodBar';
import {
  formatMoney,
  getLocalTodayIso,
  summarizeEmployeePayroll,
  type BusinessConfig,
  type DateRangeFilter,
  type EmployeeProfile,
  type EmployeeWorkLog,
  type GoldOrigin,
  type PayModel,
  type ResolvedDateRange,
  type WorkStatus,
} from '../utils/goldBusinessLogic';

interface EmployeesPayrollPanelProps {
  config: BusinessConfig;
  employees: readonly EmployeeProfile[];
  allWorkLogs: readonly EmployeeWorkLog[];
  workLogs: readonly EmployeeWorkLog[];
  dateFilter: DateRangeFilter;
  resolvedRange: ResolvedDateRange;
  availableMonths: readonly string[];
  onChangeDateFilter: (next: DateRangeFilter) => void;
  onAddEmployee: (emp: Omit<EmployeeProfile, 'id'>) => void;
  onUpdateEmployee: (emp: EmployeeProfile) => void;
  onDeleteEmployee: (id: string) => void;
  onAddWorkLog: (log: Omit<EmployeeWorkLog, 'id'>) => void;
  onUpdateWorkLog: (log: EmployeeWorkLog) => void;
  onDeleteWorkLog: (id: string) => void;
  onSettleEmployeePayout: (employeeId: string, amountOwed: number, employeeName: string) => void;
  openWorkModalSignal?: number;
}

export function EmployeesPayrollPanel({
  config,
  employees,
  allWorkLogs,
  workLogs,
  dateFilter,
  resolvedRange,
  availableMonths,
  onChangeDateFilter,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onAddWorkLog,
  onUpdateWorkLog,
  onDeleteWorkLog,
  onSettleEmployeePayout,
  openWorkModalSignal,
}: EmployeesPayrollPanelProps) {
  const [filterEmployeeId, setFilterEmployeeId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | WorkStatus>('all');

  // Employee modal state
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<EmployeeProfile | null>(null);
  const [empName, setEmpName] = useState('');
  const [empRole, setEmpRole] = useState('');
  const [empPayModel, setEmpPayModel] = useState<PayModel>('بالقطعة');
  const [empRate, setEmpRate] = useState('250');
  const [empNote, setEmpNote] = useState('');
  const [empError, setEmpError] = useState<string | null>(null);

  // Work log modal state
  const [workModalOpen, setWorkModalOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<EmployeeWorkLog | null>(null);
  const [workDate, setWorkDate] = useState(() => getLocalTodayIso());
  const [workEmpId, setWorkEmpId] = useState<string>(employees[0]?.id || '');
  const [workOrigin, setWorkOrigin] = useState<GoldOrigin | 'عام'>('ذهب مصري');
  const [workDesc, setWorkDesc] = useState('');
  const [workUnits, setWorkUnits] = useState('1');
  const [workRate, setWorkRate] = useState('300');
  const [workStatus, setWorkStatus] = useState<WorkStatus>('غير مدفوع');
  const [workError, setWorkError] = useState<string | null>(null);

  const payroll = summarizeEmployeePayroll(employees, allWorkLogs);
  const periodPayroll = summarizeEmployeePayroll(employees, workLogs);
  const totalOwedAll = payroll.reduce((sum, item) => sum + item.amountOwed, 0);
  const periodEarnedAll = periodPayroll.reduce((sum, item) => sum + item.totalEarned, 0);

  const openNewWorkModal = () => {
    const defaultEmp = employees[0];
    setEditingWork(null);
    setWorkDate(getLocalTodayIso());
    setWorkEmpId(defaultEmp?.id || '');
    setWorkOrigin('ذهب مصري');
    setWorkDesc('');
    setWorkUnits('1');
    setWorkRate(defaultEmp ? String(defaultEmp.defaultRate) : '250');
    setWorkStatus('غير مدفوع');
    setWorkError(null);
    setWorkModalOpen(true);
  };

  useEffect(() => {
    if (openWorkModalSignal && openWorkModalSignal > 0) {
      openNewWorkModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openWorkModalSignal]);

  const openNewEmployeeModal = () => {
    setEditingEmp(null);
    setEmpName('');
    setEmpRole('صائغ');
    setEmpPayModel('بالقطعة');
    setEmpRate('250');
    setEmpNote('');
    setEmpError(null);
    setEmpModalOpen(true);
  };

  const openEditEmployeeModal = (emp: EmployeeProfile) => {
    setEditingEmp(emp);
    setEmpName(emp.name);
    setEmpRole(emp.role);
    setEmpPayModel(emp.payModel);
    setEmpRate(String(emp.defaultRate));
    setEmpNote(emp.phoneOrNote);
    setEmpError(null);
    setEmpModalOpen(true);
  };

  const handleEmpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rateNum = Number(empRate);
    if (!empName.trim() || !empRole.trim()) {
      setEmpError('اسم الموظف والوظيفة مطلوبان.');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum < 0) {
      setEmpError('يرجى إدخال أجر صحيح.');
      return;
    }

    const payload: Omit<EmployeeProfile, 'id'> = {
      name: empName.trim(),
      role: empRole.trim(),
      payModel: empPayModel,
      defaultRate: rateNum,
      phoneOrNote: empNote.trim(),
    };

    if (editingEmp) {
      onUpdateEmployee({ ...payload, id: editingEmp.id });
    } else {
      onAddEmployee(payload);
    }
    setEmpModalOpen(false);
  };

  const openEditWorkModal = (log: EmployeeWorkLog) => {
    setEditingWork(log);
    setWorkDate(log.date);
    setWorkEmpId(log.employeeId);
    setWorkOrigin(log.goldOrigin);
    setWorkDesc(log.taskDescription);
    setWorkUnits(String(log.unitsCompleted));
    setWorkRate(String(log.rateApplied));
    setWorkStatus(log.status);
    setWorkError(null);
    setWorkModalOpen(true);
  };

  const handleWorkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const unitsNum = Number(workUnits);
    const rateNum = Number(workRate);
    if (!workEmpId) {
      setWorkError('يرجى اختيار الموظف.');
      return;
    }
    if (!workDesc.trim()) {
      setWorkError('يرجى كتابة وصف العمل المنجز.');
      return;
    }
    if (!Number.isFinite(unitsNum) || unitsNum <= 0 || !Number.isFinite(rateNum) || rateNum < 0) {
      setWorkError('العدد والأجر يجب أن يكونا قيمتين صحيحتين.');
      return;
    }

    const payload: Omit<EmployeeWorkLog, 'id'> = {
      date: workDate,
      employeeId: workEmpId,
      goldOrigin: workOrigin,
      taskDescription: workDesc.trim(),
      unitsCompleted: unitsNum,
      rateApplied: rateNum,
      status: workStatus,
      paidDate: workStatus === 'مدفوع' ? workDate : undefined,
    };

    if (editingWork) {
      onUpdateWorkLog({ ...payload, id: editingWork.id });
    } else {
      onAddWorkLog(payload);
    }
    setWorkModalOpen(false);
  };

  const filteredLogs = workLogs.filter((log) => {
    if (filterEmployeeId !== 'all' && log.employeeId !== filterEmployeeId) return false;
    if (filterStatus !== 'all' && log.status !== filterStatus) return false;
    return true;
  });

  const getEmployeeName = (id: string) =>
    employees.find((e) => e.id === id)?.name || 'موظف محذوف';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            أعمال الموظفين والمستحقات المالية
          </h1>
          <p className="mt-1 text-sm sm:text-base text-slate-600">
            تابع ما أنجزه كل موظف يومياً، واحسب المبالغ المستحقة له، وسجّل الصرف مباشرة في سجل المعاملات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openNewEmployeeModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>إضافة موظف</span>
          </button>
          <button
            type="button"
            onClick={openNewWorkModal}
            disabled={employees.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>تسجيل عمل منجز</span>
          </button>
        </div>
      </div>

      <TimePeriodBar
        filter={dateFilter}
        resolvedRange={resolvedRange}
        availableMonths={availableMonths}
        onChange={onChangeDateFilter}
      />

      {/* Total Payroll Summary Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500">إجمالي المستحقات غير المدفوعة (الكل)</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
              {formatMoney(totalOwedAll, config.currency)}
            </p>
          </div>
          <div className="border-r border-slate-200 pr-6">
            <p className="text-xs font-medium text-slate-500">إجمالي شغل الفترة ({resolvedRange.label})</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {formatMoney(periodEarnedAll, config.currency)}
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-500 max-w-md">
          عند الضغط على «تسوية ودفع المستحق» لأي موظف، يتم تحديث حالة أعماله إلى مدفوع وإضافة معاملة صادر تلقائياً في سجل المعاملات اليومية.
        </p>
      </div>

      {/* Employee Cards Grid */}
      <section aria-label="ملخص مستحقات الموظفين" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {payroll.map((item) => (
          <div key={item.employee.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900 truncate">
                  {item.employee.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {item.employee.role} · {item.employee.payModel} ({formatMoney(item.employee.defaultRate, config.currency)})
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditEmployeeModal(item.employee)}
                  aria-label={`تعديل بيانات ${item.employee.name}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteEmployee(item.employee.id)}
                  aria-label={`حذف ${item.employee.name}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {item.employee.phoneOrNote && (
              <p className="text-xs text-slate-600">{item.employee.phoneOrNote}</p>
            )}

            <dl className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs">
              <div>
                <dt className="text-slate-500">الإجمالي</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {formatMoney(item.totalEarned, config.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">المدفوع</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-600 tabular-nums">
                  {formatMoney(item.totalPaid, config.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">المتبقي له</dt>
                <dd className="mt-0.5 font-mono font-semibold text-amber-700 tabular-nums">
                  {formatMoney(item.amountOwed, config.currency)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              disabled={item.amountOwed <= 0}
              onClick={() =>
                onSettleEmployeePayout(item.employee.id, item.amountOwed, item.employee.name)
              }
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {item.amountOwed > 0
                  ? `تسوية ودفع المستحق (${formatMoney(item.amountOwed, config.currency)})`
                  : 'تم دفع كل المستحقات'}
              </span>
            </button>
          </div>
        ))}
      </section>

      {/* Work Done Filter & Table */}
      <section aria-labelledby="work-log-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="work-log-heading" className="text-lg font-semibold text-slate-900">
            سجل الأعمال المنجزة يومياً
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="تصفية حسب الموظف"
              value={filterEmployeeId}
              onChange={(e) => setFilterEmployeeId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">كل الموظفين</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="تصفية حسب حالة الدفع">
              {(['all', 'غير مدفوع', 'مدفوع'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilterStatus(status)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    filterStatus === status
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status === 'all' ? 'الكل' : status}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              لا توجد أعمال مسجلة مطابقة للتصفية الحالية.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">التاريخ</th>
                      <th className="py-3 px-3">الموظف</th>
                      <th className="py-3 px-3">العمل المنجز</th>
                      <th className="py-3 px-3 text-left">الكمية × الأجر</th>
                      <th className="py-3 px-3 text-left">المستحق</th>
                      <th className="py-3 px-3">الحالة</th>
                      <th className="py-3 px-4 text-left">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredLogs.map((log) => {
                      const earned = log.unitsCompleted * log.rateApplied;
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {log.date}
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                            {getEmployeeName(log.employeeId)}
                          </td>
                          <td className="py-3 px-3">
                            <p className="text-slate-900">{log.taskDescription}</p>
                            <p className="text-xs text-slate-500">{log.goldOrigin}</p>
                          </td>
                          <td className="py-3 px-3 text-left font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {log.unitsCompleted} × {formatMoney(log.rateApplied, config.currency)}
                          </td>
                          <td className="py-3 px-3 text-left font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatMoney(earned, config.currency)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateWorkLog({
                                  ...log,
                                  status: log.status === 'مدفوع' ? 'غير مدفوع' : 'مدفوع',
                                  paidDate:
                                    log.status === 'مدفوع'
                                      ? undefined
                                      : getLocalTodayIso(),
                                })
                              }
                              className={`text-xs font-semibold hover:underline ${
                                log.status === 'مدفوع' ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {log.status}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-left whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditWorkModal(log)}
                                aria-label={`تعديل عمل ${log.taskDescription}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteWorkLog(log.id)}
                                aria-label={`حذف عمل ${log.taskDescription}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="md:hidden divide-y divide-slate-200">
                {filteredLogs.map((log) => {
                  const earned = log.unitsCompleted * log.rateApplied;
                  return (
                    <li key={log.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {getEmployeeName(log.employeeId)}
                          </p>
                          <p className="text-xs text-slate-600">{log.taskDescription}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {log.date} · {log.goldOrigin}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditWorkModal(log)}
                            aria-label={`تعديل عمل ${log.taskDescription}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteWorkLog(log.id)}
                            aria-label={`حذف عمل ${log.taskDescription}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatMoney(earned, config.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateWorkLog({
                              ...log,
                              status: log.status === 'مدفوع' ? 'غير مدفوع' : 'مدفوع',
                              paidDate:
                                log.status === 'مدفوع'
                                  ? undefined
                                  : getLocalTodayIso(),
                            })
                          }
                          className={`font-semibold ${
                            log.status === 'مدفوع' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {log.status}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </section>

      {/* Employee Modal */}
      {empModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
          role="dialog"
          aria-modal="true"
          aria-labelledby="emp-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="emp-modal-title" className="text-lg font-semibold text-slate-900">
                {editingEmp ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
                aria-label="إغلاق نافذة الموظف"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleEmpSubmit} className="space-y-4">
              <div>
                <label htmlFor="emp-name" className="block text-xs font-medium text-slate-700 mb-1">
                  اسم الموظف
                </label>
                <input
                  id="emp-name"
                  type="text"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="emp-role" className="block text-xs font-medium text-slate-700 mb-1">
                    التخصص / الدور
                  </label>
                  <input
                    id="emp-role"
                    type="text"
                    value={empRole}
                    onChange={(e) => setEmpRole(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="emp-model" className="block text-xs font-medium text-slate-700 mb-1">
                    نظام الحساب
                  </label>
                  <select
                    id="emp-model"
                    value={empPayModel}
                    onChange={(e) => setEmpPayModel(e.target.value as PayModel)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="بالقطعة">بالقطعة</option>
                    <option value="يومية">يومية</option>
                    <option value="بالساعة">بالساعة</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="emp-rate" className="block text-xs font-medium text-slate-700 mb-1">
                  الأجر الافتراضي ({config.currency})
                </label>
                <input
                  id="emp-rate"
                  type="number"
                  min="0"
                  value={empRate}
                  onChange={(e) => setEmpRate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="emp-note" className="block text-xs font-medium text-slate-700 mb-1">
                  ملاحظات العمل
                </label>
                <input
                  id="emp-note"
                  type="text"
                  value={empNote}
                  onChange={(e) => setEmpNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              {empError && <p role="alert" className="text-xs text-red-700">{empError}</p>}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEmpModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  حفظ الموظف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Work Log Modal */}
      {workModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
          role="dialog"
          aria-modal="true"
          aria-labelledby="work-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="work-modal-title" className="text-lg font-semibold text-slate-900">
                {editingWork ? 'تعديل سجل العمل' : 'تسجيل عمل منجز لموظف'}
              </h2>
              <button
                type="button"
                onClick={() => setWorkModalOpen(false)}
                aria-label="إغلاق نافذة العمل"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleWorkSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="work-emp" className="block text-xs font-medium text-slate-700 mb-1">
                    الموظف
                  </label>
                  <select
                    id="work-emp"
                    value={workEmpId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setWorkEmpId(nextId);
                      const found = employees.find((emp) => emp.id === nextId);
                      if (found) setWorkRate(String(found.defaultRate));
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} ({e.payModel})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="work-date" className="block text-xs font-medium text-slate-700 mb-1">
                    التاريخ
                  </label>
                  <input
                    id="work-date"
                    type="date"
                    value={workDate}
                    onChange={(e) => setWorkDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="work-origin" className="block text-xs font-medium text-slate-700 mb-1">
                    نوع الذهب
                  </label>
                  <select
                    id="work-origin"
                    value={workOrigin}
                    onChange={(e) => setWorkOrigin(e.target.value as GoldOrigin | 'عام')}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="ذهب مصري">ذهب مصري</option>
                    <option value="ذهب إيطالي">ذهب إيطالي</option>
                    <option value="عام">عام</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="work-units" className="block text-xs font-medium text-slate-700 mb-1">
                    الكمية / الوحدات
                  </label>
                  <input
                    id="work-units"
                    type="number"
                    min="1"
                    value={workUnits}
                    onChange={(e) => setWorkUnits(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="work-rate" className="block text-xs font-medium text-slate-700 mb-1">
                    الأجر للوحدة ({config.currency})
                  </label>
                  <input
                    id="work-rate"
                    type="number"
                    min="0"
                    value={workRate}
                    onChange={(e) => setWorkRate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="work-desc" className="block text-xs font-medium text-slate-700 mb-1">
                  وصف العمل المنجز
                </label>
                <input
                  id="work-desc"
                  type="text"
                  value={workDesc}
                  onChange={(e) => setWorkDesc(e.target.value)}
                  placeholder="مثال: تصنيع وتلميع ١٠ أساور ذهب مصري عيار ٢١"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs">
                <span className="text-slate-600">إجمالي الأجر المستحق لهذا العمل</span>
                <span className="font-mono text-sm font-semibold text-amber-700 tabular-nums" dir="ltr">
                  {formatMoney((Number(workUnits) || 0) * (Number(workRate) || 0), config.currency)}
                </span>
              </div>

              {workError && <p role="alert" className="text-xs text-red-700">{workError}</p>}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setWorkModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
                >
                  حفظ العمل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
