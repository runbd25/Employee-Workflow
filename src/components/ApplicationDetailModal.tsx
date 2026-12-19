import React, { useState, useEffect } from 'react';
import { EmployeeApplication } from '../types';
import { ApplicationLetterView } from './ApplicationLetterView';
import {
  DEFAULT_APPLICATION_WHATSAPP_NUMBER,
  buildApplicationWhatsAppUrl,
  formatApplicationPlainText,
} from '../utils/applicationUtils';
import { generateApplicationLetterPngBlob } from '../utils/applicationImageUtils';
import { downloadDataUrlFile } from '../utils/reportImageUtils';
import {
  X,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Download,
  Printer,
  Trash2,
  Loader2,
  CalendarCheck,
  MessageCircle,
} from 'lucide-react';

interface ApplicationDetailModalProps {
  application: EmployeeApplication | null;
  isOpen: boolean;
  onClose: () => void;
  companyName?: string;
  isAdmin?: boolean;
  allowDelete?: boolean;
  reviewerLabel?: string;
  whatsappNumber?: string;
  portalOrigin?: string;
  adminName?: string;
  isProcessing?: boolean;
  onDecision?: (
    application: EmployeeApplication,
    status: 'Approved' | 'Rejected',
    adminNote: string,
    syncLeaveToAttendance: boolean
  ) => Promise<void> | void;
  onDelete?: (applicationId: string) => Promise<void> | void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

export const ApplicationDetailModal: React.FC<ApplicationDetailModalProps> = ({
  application,
  isOpen,
  onClose,
  companyName = 'RunBD',
  isAdmin = false,
  allowDelete,
  reviewerLabel = 'Admin Review & Decision',
  whatsappNumber = DEFAULT_APPLICATION_WHATSAPP_NUMBER,
  portalOrigin = 'https://staff.runbd.org',
  isProcessing = false,
  onDecision,
  onDelete,
  showToast,
}) => {
  const [adminNote, setAdminNote] = useState<string>('');
  const [syncLeaveToAttendance, setSyncLeaveToAttendance] = useState<boolean>(true);
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [isDownloadingPng, setIsDownloadingPng] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  useEffect(() => {
    if (application) {
      setAdminNote(application.adminNote || '');
      setSyncLeaveToAttendance(application.type === 'leave');
      setConfirmDelete(false);
    }
  }, [application]);

  if (!isOpen || !application) return null;

  const handleCopyText = async () => {
    try {
      const text = formatApplicationPlainText(application, companyName);
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2500);
      showToast('Application text copied to clipboard!', 'success');
    } catch {
      showToast('Unable to copy text.', 'error');
    }
  };

  const handleDownloadImage = async () => {
    setIsDownloadingPng(true);
    try {
      const { dataUrl, fileName } = await generateApplicationLetterPngBlob(
        application,
        companyName
      );
      downloadDataUrlFile(dataUrl, fileName);
      showToast('Application letter PNG downloaded!', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to generate application image.',
        'error'
      );
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const canDelete =
    allowDelete !== undefined ? allowDelete : isAdmin || application.status === 'Pending';
  const whatsappUrl = buildApplicationWhatsAppUrl(
    application,
    whatsappNumber,
    companyName,
    portalOrigin
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Application ${application.referenceNo}`}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto print:static print:bg-white print:p-0"
    >
      <div className="bg-[#F8FAFC] rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden print:max-h-none print:shadow-none print:border-0 print:bg-white">
        {/* Top Action Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {application.employeeName} · {application.referenceNo}
            </h2>
            <p className="text-[11px] text-slate-500">
              Official application letterhead &amp; review panel
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={`Send WhatsApp notification to ${whatsappNumber}`}
              aria-label={`Send WhatsApp notification to ${whatsappNumber}`}
              className="h-8 px-2.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleCopyText}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedText ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{copiedText ? 'Copied' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadImage}
              disabled={isDownloadingPng}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              {isDownloadingPng ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Download PNG</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              aria-label="Print application letter"
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close application modal"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Letter + Review Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 print:overflow-visible print:p-0">
          <ApplicationLetterView application={application} companyName={companyName} />

          {/* Admin Review Panel */}
          {isAdmin && onDecision && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 print:hidden">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {reviewerLabel}
                </h3>
                <span className="text-[11px] font-medium text-slate-500">
                  Current status: <strong className="text-slate-800">{application.status}</strong>
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-decision-note"
                  className="block text-xs font-semibold text-slate-600"
                >
                  Management Remark (Optional)
                </label>
                <input
                  id="admin-decision-note"
                  type="text"
                  placeholder="e.g. Approved. Take care and resume on time."
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg px-3 text-xs sm:text-sm text-slate-900 outline-none"
                />
              </div>

              {application.type === 'leave' && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-indigo-50/70 border border-indigo-200/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncLeaveToAttendance}
                    onChange={(e) => setSyncLeaveToAttendance(e.target.checked)}
                    className="mt-0.5 accent-indigo-600"
                  />
                  <span className="text-xs text-indigo-950 leading-snug">
                    <span className="font-semibold inline-flex items-center gap-1">
                      <CalendarCheck className="w-3.5 h-3.5 text-indigo-600" />
                      Auto-mark {application.totalDays} day{application.totalDays === 1 ? '' : 's'} as
                      Leave in Daily Attendance
                    </span>
                    <span className="block text-[11px] text-indigo-700 mt-0.5">
                      Applies only when you click Approve ({application.fromDate} to{' '}
                      {application.toDate}).
                    </span>
                  </span>
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
                <div>
                  {canDelete && onDelete && !confirmDelete && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="h-9 px-3 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                  {canDelete && onDelete && confirmDelete && (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-xs text-rose-700 font-medium">Confirm delete?</span>
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={async () => {
                          await onDelete(application.id);
                          onClose();
                        }}
                        className="h-8 px-2.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-slate-600 text-xs font-medium cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() =>
                      onDecision(application, 'Rejected', adminNote.trim(), false)
                    }
                    className="h-9 px-4 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() =>
                      onDecision(
                        application,
                        'Approved',
                        adminNote.trim(),
                        application.type === 'leave' && syncLeaveToAttendance
                      )
                    }
                    className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>Approve</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Employee withdraw button (Pending only) */}
          {!isAdmin && canDelete && onDelete && (
            <div className="flex items-center justify-end gap-2 print:hidden">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="h-9 px-3.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Withdraw Pending Application</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-lg">
                  <span className="text-xs text-rose-800 font-medium">Withdraw this application?</span>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={async () => {
                      await onDelete(application.id);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Withdraw
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
