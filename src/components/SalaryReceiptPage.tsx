import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  Printer,
  ShieldCheck,
  ReceiptText,
  AlertCircle,
  MessageCircle,
  Link2,
} from 'lucide-react';
import {
  DecodedReceiptData,
  DigitalSalaryReceiptPayload,
  DigitalSalaryStatementPayload,
  getReceiptTheme,
} from '../utils/salaryReceiptUtils';
import {
  PAYMENT_METHOD_ORDER,
  formatPaymentDateDisplay,
  formatSalaryMonthLabel,
  getPaymentMethodMeta,
} from '../utils/salaryUtils';
import { formatBDT } from '../utils/attendanceUtils';

interface SalaryReceiptPageProps {
  data: DecodedReceiptData | null;
  receiptUrl?: string;
  whatsappUrl?: string | null;
  embedded?: boolean;
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

const DEFAULT_LOGO_SRC = '/assets/aistudio/logo_24b51984.png';

export const SalaryReceiptPage: React.FC<SalaryReceiptPageProps> = ({
  data,
  receiptUrl,
  whatsappUrl,
  embedded = false,
  onNotify,
}) => {
  const [copiedField, setCopiedField] = useState<string>('');

  const handleCopyText = async (field: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(''), 2000);
      onNotify?.(`${label} copied!`, 'success');
    } catch {
      onNotify?.('Unable to copy to clipboard.', 'error');
    }
  };

  if (!data) {
    return (
      <div
        className={
          embedded
            ? 'p-6 text-center'
            : 'min-h-screen bg-slate-100 flex items-center justify-center p-4'
        }
      >
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-sm w-full p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">রসিদ লিঙ্কটি পাওয়া যায়নি</h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            This digital salary receipt link is incomplete or expired. Please ask your HR /
            Attendance Manager to resend the WhatsApp payment receipt link.
          </p>
        </div>
      </div>
    );
  }

  const shareUrl =
    receiptUrl ||
    (typeof window !== 'undefined' ? window.location.href : 'https://staff.runbd.org');

  if (data.kind === 'statement') {
    return (
      <StatementReceiptCard
        data={data}
        shareUrl={shareUrl}
        whatsappUrl={whatsappUrl}
        embedded={embedded}
        copiedField={copiedField}
        onCopy={handleCopyText}
      />
    );
  }

  return (
    <SinglePaymentReceiptCard
      data={data}
      shareUrl={shareUrl}
      whatsappUrl={whatsappUrl}
      embedded={embedded}
      copiedField={copiedField}
      onCopy={handleCopyText}
    />
  );
};

interface SingleCardProps {
  data: DigitalSalaryReceiptPayload;
  shareUrl: string;
  whatsappUrl?: string | null;
  embedded: boolean;
  copiedField: string;
  onCopy: (field: string, value: string, label: string) => Promise<void>;
}

const SinglePaymentReceiptCard: React.FC<SingleCardProps> = ({
  data,
  shareUrl,
  whatsappUrl,
  embedded,
  copiedField,
  onCopy,
}) => {
  const theme = getReceiptTheme(data.method);
  const meta = getPaymentMethodMeta(data.method);
  const progressPercent =
    data.monthlySalary > 0
      ? Math.min(100, Math.round((data.paidAmount / data.monthlySalary) * 100))
      : data.paidAmount > 0
        ? 100
        : 0;
  const isSettled = data.monthlySalary > 0 && data.remainingAmount === 0 && data.overpaidAmount === 0;

  const wrapperClass = embedded
    ? 'w-full'
    : 'min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 print:bg-white print:p-0';

  return (
    <div className={wrapperClass}>
      <article className="w-full max-w-[420px] bg-white rounded-[24px] shadow-xl shadow-slate-900/10 border border-slate-200/80 overflow-hidden print:shadow-none print:border-slate-300 print:rounded-xl print:max-w-md mx-auto">
        {/* Top Brand + Method Gradient Header (bKash-inspired digital slip) */}
        <header className={`${theme.headerBgClass} text-white px-5 pt-5 pb-7 relative overflow-hidden`}>
          {/* Subtle decorative rings */}
          <div
            aria-hidden
            className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/10 pointer-events-none"
          />
          <div
            aria-hidden
            className="absolute -bottom-14 -left-10 w-32 h-32 rounded-full bg-white/5 pointer-events-none"
          />

          <div className="relative z-10 space-y-5">
            {/* Brand row */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 bg-white/95 rounded-xl px-2.5 py-1.5 shadow-sm">
                <img
                  src={DEFAULT_LOGO_SRC}
                  alt={`${data.companyName} logo`}
                  className="h-5 w-auto object-contain"
                />
                <span className="text-xs font-bold text-slate-900 tracking-tight pr-0.5">
                  {data.companyName}
                </span>
              </div>

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/15 backdrop-blur-xs border border-white/25 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verified Slip</span>
              </span>
            </div>

            {/* Confirmation badge + Hero Amount */}
            <div className="text-center space-y-2 pt-1">
              <div className="w-14 h-14 rounded-full bg-white/20 ring-4 ring-white/20 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white tracking-tight">
                  পেমেন্ট সফল হয়েছে
                </p>
                <p className="text-[11px] text-white/80">
                  Salary Payment Confirmed · {theme.subtitleEn}
                </p>
              </div>
              <p className="text-4xl font-extrabold tracking-tight tabular-nums pt-1">
                {formatBDT(data.amount)}
              </p>
              <div className="inline-flex items-center gap-1.5 bg-white text-slate-900 text-xs font-bold px-3 py-1 rounded-full shadow-sm">
                <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                <span>{meta.label}</span>
                <span className="text-slate-400">·</span>
                <span className={theme.accentTextClass}>{meta.labelBn}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Ticket Perforation Cutout Divider */}
        <div className="relative h-5 bg-white flex items-center">
          <span
            aria-hidden
            className={`w-5 h-5 rounded-full -ml-2.5 shrink-0 ${
              embedded ? 'bg-slate-900/50' : 'bg-slate-100'
            } print:hidden`}
          />
          <div className="flex-1 border-t-2 border-dashed border-slate-200 mx-2" />
          <span
            aria-hidden
            className={`w-5 h-5 rounded-full -mr-2.5 shrink-0 ${
              embedded ? 'bg-slate-900/50' : 'bg-slate-100'
            } print:hidden`}
          />
        </div>

        {/* Receipt Body Details */}
        <div className="px-5 pb-5 space-y-4">
          {/* Recipient Card */}
          <div className={`${theme.softBgClass} border ${theme.accentBorderClass} rounded-xl px-3.5 py-3 flex items-center justify-between gap-3`}>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                প্রাপক · Recipient
              </p>
              <p className="text-sm sm:text-base font-bold text-slate-900 truncate mt-0.5">
                {data.employeeName}
              </p>
              {(data.employeeRole || data.employeeDepartment) && (
                <p className="text-[11px] text-slate-600 truncate">
                  {[data.employeeRole, data.employeeDepartment].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                মাস
              </p>
              <p className={`text-xs font-bold ${theme.accentTextClass} mt-0.5`}>
                {formatSalaryMonthLabel(data.salaryMonth)}
              </p>
            </div>
          </div>

          {/* Key-Value Receipt Rows */}
          <dl className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden text-xs">
            <ReceiptRow
              label="তারিখ / Date"
              value={formatPaymentDateDisplay(data.paymentDate)}
              valueClass="font-semibold text-slate-900 tabular-nums"
            />
            <ReceiptRow
              label="মাধ্যম / Method"
              value={`${meta.label} (${meta.labelBn})`}
              valueClass="font-semibold text-slate-900"
            />
            {data.accountNumber && (
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white">
                <dt className="text-slate-500 shrink-0">নম্বর / Account</dt>
                <dd className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums truncate">
                    {data.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void onCopy('account', data.accountNumber!, 'Account number')
                    }
                    aria-label="Copy account number"
                    className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer print:hidden shrink-0"
                  >
                    {copiedField === 'account' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </dd>
              </div>
            )}
            {data.transactionId && (
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-slate-50/60">
                <dt className="text-slate-500 shrink-0">TrxID / Ref</dt>
                <dd className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono font-bold text-slate-900 tracking-wide truncate">
                    {data.transactionId}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void onCopy('trx', data.transactionId!, 'Transaction ID')
                    }
                    aria-label="Copy transaction ID"
                    className="p-1 rounded hover:bg-slate-200/70 text-slate-500 hover:text-slate-900 cursor-pointer print:hidden shrink-0"
                  >
                    {copiedField === 'trx' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </dd>
              </div>
            )}
            {data.note && (
              <ReceiptRow
                label="নোট / Note"
                value={data.note}
                valueClass="font-medium text-slate-800 text-right"
              />
            )}
            {data.recordedBy && (
              <ReceiptRow
                label="পরিশোধকারী / Paid By"
                value={data.recordedBy}
                valueClass="font-medium text-slate-700"
              />
            )}
            <ReceiptRow
              label="রসিদ নং / Receipt ID"
              value={data.id}
              valueClass="font-mono text-[11px] text-slate-500"
            />
          </dl>

          {/* Monthly Salary Progress Summary */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-700">
                {formatSalaryMonthLabel(data.salaryMonth)} হিসাব সারাংশ
              </span>
              <span
                className={`font-bold tabular-nums ${
                  isSettled ? 'text-emerald-700' : theme.accentTextClass
                }`}
              >
                {progressPercent}% {isSettled ? 'পরিশোধিত' : 'পরিশোধ'}
              </span>
            </div>
            <div className="h-2 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  isSettled ? 'bg-emerald-500' : theme.progressBarClass
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 pt-0.5 text-center tabular-nums">
              <div className="bg-white rounded-lg border border-slate-200/70 py-2 px-1">
                <p className="text-[10px] text-slate-500">মাসিক বেতন</p>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  {formatBDT(data.monthlySalary)}
                </p>
              </div>
              <div className="bg-white rounded-lg border border-emerald-200/70 py-2 px-1">
                <p className="text-[10px] text-emerald-700">মোট পরিশোধ</p>
                <p className="text-xs font-bold text-emerald-700 mt-0.5">
                  {formatBDT(data.paidAmount)}
                </p>
              </div>
              <div className="bg-white rounded-lg border border-amber-200/70 py-2 px-1">
                <p className="text-[10px] text-amber-700">
                  {data.overpaidAmount > 0 ? 'অতিরিক্ত' : 'বাকি আছে'}
                </p>
                <p className="text-xs font-bold text-amber-700 mt-0.5">
                  {formatBDT(
                    data.overpaidAmount > 0 ? data.overpaidAmount : data.remainingAmount
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1 print:hidden">
            <button
              type="button"
              onClick={() => void onCopy('link', shareUrl, 'Receipt link')}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedField === 'link' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copiedField === 'link' ? 'Link Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
          </div>

          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer print:hidden"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Send Receipt on WhatsApp</span>
            </a>
          )}

          {/* Subtle Brand Footer */}
          <p className="text-[10px] text-center text-slate-400 pt-1">
            Digital Salary Receipt · {data.companyName} Payroll Hub
          </p>
        </div>
      </article>
    </div>
  );
};

interface StatementCardProps {
  data: DigitalSalaryStatementPayload;
  shareUrl: string;
  whatsappUrl?: string | null;
  embedded: boolean;
  copiedField: string;
  onCopy: (field: string, value: string, label: string) => Promise<void>;
}

const StatementReceiptCard: React.FC<StatementCardProps> = ({
  data,
  shareUrl,
  whatsappUrl,
  embedded,
  copiedField,
  onCopy,
}) => {
  const progressPercent =
    data.monthlySalary > 0
      ? Math.min(100, Math.round((data.paidAmount / data.monthlySalary) * 100))
      : data.paidAmount > 0
        ? 100
        : 0;
  const isSettled =
    data.monthlySalary > 0 && data.remainingAmount === 0 && data.overpaidAmount === 0;

  const wrapperClass = embedded
    ? 'w-full'
    : 'min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 print:bg-white print:p-0';

  return (
    <div className={wrapperClass}>
      <article className="w-full max-w-[440px] bg-white rounded-[24px] shadow-xl shadow-slate-900/10 border border-slate-200/80 overflow-hidden print:shadow-none print:border-slate-300 print:rounded-xl print:max-w-md mx-auto">
        <header className="bg-gradient-to-br from-indigo-700 via-indigo-600 to-slate-900 text-white px-5 pt-5 pb-7 relative overflow-hidden">
          <div
            aria-hidden
            className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/10 pointer-events-none"
          />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 bg-white/95 rounded-xl px-2.5 py-1.5 shadow-sm">
                <img
                  src={DEFAULT_LOGO_SRC}
                  alt={`${data.companyName} logo`}
                  className="h-5 w-auto object-contain"
                />
                <span className="text-xs font-bold text-slate-900 tracking-tight pr-0.5">
                  {data.companyName}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/15 border border-white/25 px-2.5 py-1 rounded-full">
                <ReceiptText className="w-3.5 h-3.5" />
                <span>Statement</span>
              </span>
            </div>

            <div className="text-center space-y-1.5">
              <p className="text-xs font-medium text-indigo-100">
                {formatSalaryMonthLabel(data.salaryMonth)} · স্যালারি স্টেটমেন্ট
              </p>
              <p className="text-lg font-bold tracking-tight">{data.employeeName}</p>
              {(data.employeeRole || data.employeeDepartment) && (
                <p className="text-[11px] text-indigo-100/85">
                  {[data.employeeRole, data.employeeDepartment].filter(Boolean).join(' · ')}
                </p>
              )}
              <p className="text-3xl font-extrabold tracking-tight tabular-nums pt-2">
                {formatBDT(data.paidAmount)}
              </p>
              <p className="text-[11px] text-indigo-100">
                মোট পরিশোধিত ({data.installmentCount} কিস্তি) ·{' '}
                {isSettled ? 'সম্পূর্ণ পরিশোধিত' : data.status}
              </p>
            </div>
          </div>
        </header>

        <div className="relative h-5 bg-white flex items-center">
          <span
            aria-hidden
            className={`w-5 h-5 rounded-full -ml-2.5 shrink-0 ${
              embedded ? 'bg-slate-900/50' : 'bg-slate-100'
            } print:hidden`}
          />
          <div className="flex-1 border-t-2 border-dashed border-slate-200 mx-2" />
          <span
            aria-hidden
            className={`w-5 h-5 rounded-full -mr-2.5 shrink-0 ${
              embedded ? 'bg-slate-900/50' : 'bg-slate-100'
            } print:hidden`}
          />
        </div>

        <div className="px-5 pb-5 space-y-4">
          {/* KPIs */}
          <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
            <div className="bg-slate-50 rounded-xl border border-slate-200/80 py-2.5 px-1.5">
              <p className="text-[10px] text-slate-500">মাসিক বেতন</p>
              <p className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                {formatBDT(data.monthlySalary)}
              </p>
            </div>
            <div className="bg-emerald-50/70 rounded-xl border border-emerald-200/80 py-2.5 px-1.5">
              <p className="text-[10px] text-emerald-700">মোট পরিশোধ</p>
              <p className="text-xs sm:text-sm font-bold text-emerald-700 mt-0.5">
                {formatBDT(data.paidAmount)}
              </p>
            </div>
            <div className="bg-amber-50/70 rounded-xl border border-amber-200/80 py-2.5 px-1.5">
              <p className="text-[10px] text-amber-700">
                {data.overpaidAmount > 0 ? 'অতিরিক্ত' : 'বাকি আছে'}
              </p>
              <p className="text-xs sm:text-sm font-bold text-amber-700 mt-0.5">
                {formatBDT(
                  data.overpaidAmount > 0 ? data.overpaidAmount : data.remainingAmount
                )}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-600">পেমেন্ট অগ্রগতি</span>
              <span className="font-bold text-slate-900 tabular-nums">{progressPercent}%</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  isSettled ? 'bg-emerald-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Method Breakdown */}
          {PAYMENT_METHOD_ORDER.some((m) => data.methodBreakdown[m] > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_METHOD_ORDER.map((m) => {
                const amt = data.methodBreakdown[m];
                if (amt <= 0) return null;
                const meta = getPaymentMethodMeta(m);
                return (
                  <span
                    key={m}
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums ${meta.chipClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                    {meta.label}: {formatBDT(amt)}
                  </span>
                );
              })}
            </div>
          )}

          {/* Installments list */}
          <div className="border border-slate-200/80 rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200/70 flex items-center justify-between text-[11px] font-semibold text-slate-700">
              <span>পেমেন্ট হিস্ট্রি ({data.payments.length})</span>
              <span>BDT</span>
            </div>
            {data.payments.length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-500">
                এই মাসে এখনো কোনো পেমেন্ট এন্ট্রি নেই।
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.payments.map((p, idx) => {
                  const meta = getPaymentMethodMeta(p.method);
                  return (
                    <li
                      key={p.id || idx}
                      className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900 tabular-nums">
                            {formatPaymentDateDisplay(p.paymentDate)}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${meta.badgeClass}`}
                          >
                            {meta.label} · {meta.labelBn}
                          </span>
                        </div>
                        {(p.accountNumber || p.transactionId || p.note) && (
                          <p className="text-[11px] text-slate-500 font-mono truncate">
                            {[
                              p.accountNumber,
                              p.transactionId ? `TrxID: ${p.transactionId}` : '',
                              p.note,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                      <span className="font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatBDT(p.amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 print:hidden">
            <button
              type="button"
              onClick={() => void onCopy('link', shareUrl, 'Statement link')}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedField === 'link' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copiedField === 'link' ? 'Link Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
          </div>

          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer print:hidden"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Send Statement on WhatsApp</span>
            </a>
          )}

          <p className="text-[10px] text-center text-slate-400 pt-1">
            Digital Salary Statement · {data.companyName} Payroll Hub
          </p>
        </div>
      </article>
    </div>
  );
};

function ReceiptRow({
  label,
  value,
  valueClass = 'font-medium text-slate-900',
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="px-3.5 py-2.5 flex items-start justify-between gap-3 bg-white">
      <dt className="text-slate-500 shrink-0">{label}</dt>
      <dd className={`min-w-0 break-words text-right ${valueClass}`}>{value}</dd>
    </div>
  );
}
