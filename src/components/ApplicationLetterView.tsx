import React from 'react';
import { EmployeeApplication } from '../types';
import {
  formatApplicationDateRange,
  formatDisplayDate,
  getApplicationTypeLabel,
  getLeaveSubtypeLabel,
} from '../utils/applicationUtils';

interface ApplicationLetterViewProps {
  application: EmployeeApplication;
  companyName?: string;
  compact?: boolean;
}

export const ApplicationLetterView: React.FC<ApplicationLetterViewProps> = ({
  application,
  companyName = 'RunBD',
  compact = false,
}) => {
  const isBn = application.language === 'bn';
  const submittedDate = formatDisplayDate(
    (application.submittedAt || new Date().toISOString()).slice(0, 10),
    application.language
  );
  const rangeLabel = formatApplicationDateRange(
    application.fromDate,
    application.toDate,
    application.language
  );
  const typeLabel = getApplicationTypeLabel(application.type, application.language);
  const subtypeLabel =
    application.type === 'leave' && application.leaveSubtype
      ? getLeaveSubtypeLabel(application.leaveSubtype, application.language)
      : '';

  const statusClasses =
    application.status === 'Approved'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : application.status === 'Rejected'
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : 'bg-amber-50 text-amber-700 border-amber-200';

  const statusLabel =
    application.status === 'Approved'
      ? isBn
        ? 'অনুমোদিত'
        : 'Approved'
      : application.status === 'Rejected'
        ? isBn
          ? 'বাতিল'
          : 'Rejected'
        : isBn
          ? 'বিবেচনাধীন'
          : 'Pending';

  return (
    <article
      className={`bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden print:border-slate-300 print:shadow-none ${
        compact ? 'text-[13px]' : 'text-sm'
      }`}
    >
      {/* Top Indigo Bar */}
      <div className="h-1.5 bg-indigo-600 print:bg-indigo-600" />

      <div className={compact ? 'p-4 sm:p-5 space-y-4' : 'p-6 sm:p-8 space-y-6'}>
        {/* Letterhead */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-800/80 flex-nowrap">
          <div className={`flex items-center ${compact ? 'gap-2.5' : 'gap-3'} min-w-0`}>
            <div
              className={`${
                compact ? 'h-9 px-1.5' : 'h-10 px-2'
              } rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0`}
            >
              <img
                src="/assets/aistudio/logo_24b51984.png"
                alt={`${companyName} logo`}
                className={`${compact ? 'h-5' : 'h-6'} w-auto object-contain`}
              />
            </div>
            <div className="min-w-0">
              <h3
                className={`${
                  compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
                } font-bold text-slate-900 leading-tight truncate`}
              >
                {companyName}
              </h3>
              <p
                className={`${
                  compact ? 'text-[10px]' : 'text-[11px]'
                } font-medium text-slate-500 uppercase tracking-wider truncate`}
              >
                {isBn ? 'অফিসিয়াল এমপ্লয়ি আবেদনপত্র' : 'Official Employee Application'}
              </p>
            </div>
          </div>

          <div className="text-right space-y-1 shrink-0">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${statusClasses}`}
            >
              {statusLabel}
            </span>
            <p className="text-[10px] sm:text-[11px] font-mono text-slate-500 tabular-nums whitespace-nowrap">
              Ref: {application.referenceNo}
            </p>
          </div>
        </div>

        {/* Date, Recipient & Meta Box */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1 text-slate-700">
            <p className="text-xs text-slate-500 tabular-nums">
              {isBn ? 'তারিখ:' : 'Date:'} <span className="font-medium text-slate-800">{submittedDate}</span>
            </p>
            <p className="font-semibold text-slate-900 pt-1">
              {isBn ? 'বরাবর,' : 'To,'}
            </p>
            <p className="text-slate-700">
              {isBn ? 'ব্যবস্থাপনা কর্তৃপক্ষ / এইচআর বিভাগ' : 'Management / HR Department'}
            </p>
            <p className="font-medium text-slate-800">{companyName}</p>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-3.5 py-2.5 space-y-1 shrink-0 sm:max-w-[260px]">
            <p className="text-xs font-semibold text-indigo-700">
              {typeLabel}
              {subtypeLabel ? ` · ${subtypeLabel}` : ''}
            </p>
            <p className="text-xs text-slate-600 tabular-nums">
              {rangeLabel || '—'}
            </p>
            <p className="text-[11px] font-medium text-slate-500 tabular-nums">
              {isBn ? 'মোট সময়কাল:' : 'Duration:'}{' '}
              <span className="text-slate-900 font-semibold">
                {application.totalDays} {isBn ? 'দিন' : application.totalDays === 1 ? 'day' : 'days'}
              </span>
            </p>
          </div>
        </div>

        {/* Subject */}
        <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-lg px-4 py-3">
          <p className="text-slate-900 font-semibold leading-snug break-words">
            <span className="text-indigo-700">{isBn ? 'বিষয়:' : 'Subject:'}</span>{' '}
            {application.subject || (isBn ? '(বিষয় লিখুন)' : '(Enter subject)')}
          </p>
        </div>

        {/* Body */}
        <div className="text-slate-800 leading-relaxed whitespace-pre-wrap break-words min-h-[96px]">
          {application.body ||
            (isBn
              ? 'এখানে আপনার আবেদনের মূল বক্তব্য দেখাবে...'
              : 'Your formatted application letter will appear here...')}
        </div>

        {/* Optional Handover & Emergency Contact */}
        {(application.handoverNote?.trim() || application.emergencyContact?.trim()) && (
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3 space-y-1.5 text-xs text-slate-700">
            {application.handoverNote?.trim() && (
              <p>
                <span className="font-semibold text-slate-900">
                  {isBn ? 'দায়িত্ব হস্তান্তর:' : 'Handover Note:'}
                </span>{' '}
                {application.handoverNote}
              </p>
            )}
            {application.emergencyContact?.trim() && (
              <p>
                <span className="font-semibold text-slate-900">
                  {isBn ? 'জরুরি যোগাযোগ:' : 'Emergency Contact:'}
                </span>{' '}
                <span className="tabular-nums">{application.emergencyContact}</span>
              </p>
            )}
          </div>
        )}

        {/* Admin Review Remark */}
        {application.adminNote?.trim() && (
          <div className={`rounded-lg border px-4 py-3 text-xs ${statusClasses}`}>
            <p className="font-semibold">
              {isBn ? 'কর্তৃপক্ষের মন্তব্য:' : 'Management Remark:'}
            </p>
            <p className="mt-0.5">{application.adminNote}</p>
          </div>
        )}

        {/* Signature Block */}
        <div className="pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="space-y-0.5">
            <p className="text-xs text-slate-500">{isBn ? 'বিনীত নিবেদক,' : 'Sincerely,'}</p>
            <p className="text-sm font-bold text-slate-900 pt-1">{application.employeeName}</p>
            <p className="text-xs text-slate-600">
              {application.employeeRole} · {application.employeeDepartment}
            </p>
            {application.employeePhone && (
              <p className="text-xs text-slate-500 tabular-nums">
                {isBn ? 'ফোন:' : 'Phone:'} {application.employeePhone}
              </p>
            )}
          </div>

          <div className="sm:text-right space-y-1 shrink-0">
            <div className="w-44 border-t border-slate-400 sm:ml-auto" />
            <p className="text-xs font-semibold text-slate-800">
              {isBn ? 'অনুমোদনকারীর স্বাক্ষর' : 'Authorized Signature'}
            </p>
            <p className="text-[11px] text-slate-500">
              {application.reviewedBy
                ? `${application.reviewedBy} · ${companyName}`
                : `${companyName} HR / Management`}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
};
