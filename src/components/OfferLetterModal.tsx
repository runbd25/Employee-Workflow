import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import { Employee } from '../types';
import {
  DEFAULT_OFFER_SIGNATORY_NAME_BN,
  DEFAULT_OFFER_SIGNATORY_TITLE_BN,
  OfferLetterCustomOverrides,
  buildDefaultOfferLetter,
  buildDefaultOfferSerial,
  buildOfferLetterWhatsAppUrl,
  buildShortOfferLetterUrl,
  getDepartmentOfferProfile,
  getTodayIsoDate,
  readSavedOfferOverrides,
  saveOfferOverrides,
} from '../utils/offerLetterUtils';
import { OfferLetterDocument } from './OfferLetterDocument';

interface OfferLetterModalProps {
  employee: Employee | null;
  publicPortalUrl?: string;
  onClose: () => void;
  showToast?: (message: string, type?: 'success' | 'error') => void;
}

export const OfferLetterModal: React.FC<OfferLetterModalProps> = ({
  employee,
  publicPortalUrl,
  onClose,
  showToast,
}) => {
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('preview');
  const [copiedLink, setCopiedLink] = useState(false);

  const [serialNo, setSerialNo] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [initialSalary, setInitialSalary] = useState('');
  const [confirmedSalary, setConfirmedSalary] = useState('');
  const [roleTitleBn, setRoleTitleBn] = useState('');
  const [responsibilitiesBn, setResponsibilitiesBn] = useState('');
  const [employeeAddress, setEmployeeAddress] = useState('');
  const [signatoryNameBn, setSignatoryNameBn] = useState(DEFAULT_OFFER_SIGNATORY_NAME_BN);
  const [signatoryTitleBn, setSignatoryTitleBn] = useState(DEFAULT_OFFER_SIGNATORY_TITLE_BN);

  useEffect(() => {
    if (!employee) return;
    const saved = readSavedOfferOverrides(employee.id);
    const deptProfile = getDepartmentOfferProfile(employee.department, employee.role);
    const today = getTodayIsoDate();
    const baseJoining = (employee.hiredDate || '').trim() || today;

    setSerialNo(saved?.serialNo ?? buildDefaultOfferSerial(employee.id, baseJoining));
    setIssueDate(saved?.issueDate ?? today);
    setJoiningDate(saved?.joiningDate ?? baseJoining);
    setInitialSalary(
      String(
        typeof saved?.initialSalary === 'number'
          ? saved.initialSalary
          : Math.round(Number(employee.salary) || 0)
      )
    );
    setConfirmedSalary(
      saved?.confirmedSalary && saved.confirmedSalary > 0
        ? String(saved.confirmedSalary)
        : ''
    );
    setRoleTitleBn(saved?.roleTitleBn ?? deptProfile.roleTitleBn);
    setResponsibilitiesBn(saved?.responsibilitiesBn ?? deptProfile.responsibilitiesBn);
    setEmployeeAddress(saved?.employeeAddress ?? (employee.address || ''));
    setSignatoryNameBn(saved?.signatoryNameBn ?? DEFAULT_OFFER_SIGNATORY_NAME_BN);
    setSignatoryTitleBn(saved?.signatoryTitleBn ?? DEFAULT_OFFER_SIGNATORY_TITLE_BN);
    setMobilePane('preview');
    setCopiedLink(false);
  }, [employee?.id]);

  const parsedOverrides = useMemo<OfferLetterCustomOverrides>(() => {
    const initNum = Number(initialSalary);
    const confNum = Number(confirmedSalary);
    return {
      serialNo: serialNo.trim(),
      issueDate: issueDate.trim(),
      joiningDate: joiningDate.trim(),
      initialSalary:
        initialSalary.trim() !== '' && Number.isFinite(initNum) && initNum >= 0
          ? Math.round(initNum)
          : undefined,
      confirmedSalary:
        confirmedSalary.trim() !== '' && Number.isFinite(confNum) && confNum > 0
          ? Math.round(confNum)
          : undefined,
      roleTitleBn: roleTitleBn.trim(),
      responsibilitiesBn: responsibilitiesBn.trim(),
      employeeAddress: employeeAddress.trim(),
      signatoryNameBn: signatoryNameBn.trim() || DEFAULT_OFFER_SIGNATORY_NAME_BN,
      signatoryTitleBn: signatoryTitleBn.trim() || DEFAULT_OFFER_SIGNATORY_TITLE_BN,
    };
  }, [
    serialNo,
    issueDate,
    joiningDate,
    initialSalary,
    confirmedSalary,
    roleTitleBn,
    responsibilitiesBn,
    employeeAddress,
    signatoryNameBn,
    signatoryTitleBn,
  ]);

  // Persist admin customizations per employee locally (no DB migration required)
  useEffect(() => {
    if (!employee) return;
    saveOfferOverrides(employee.id, parsedOverrides);
  }, [employee, parsedOverrides]);

  const offer = useMemo(() => {
    if (!employee) return null;
    return buildDefaultOfferLetter(employee, parsedOverrides);
  }, [employee, parsedOverrides]);

  const shareUrl = useMemo(() => {
    if (!employee || !offer) return '';
    return buildShortOfferLetterUrl(employee, offer, publicPortalUrl);
  }, [employee, offer, publicPortalUrl]);

  const whatsappUrl = useMemo(() => {
    if (!employee || !offer) return '';
    return buildOfferLetterWhatsAppUrl(employee.phone, offer, shareUrl);
  }, [employee, offer, shareUrl]);

  if (!employee || !offer) return null;

  const handleResetDepartmentDefaults = () => {
    const deptProfile = getDepartmentOfferProfile(employee.department, employee.role);
    setRoleTitleBn(deptProfile.roleTitleBn);
    setResponsibilitiesBn(deptProfile.responsibilitiesBn);
    showToast?.('Department role & responsibilities reset to default.', 'success');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
      showToast?.(`Offer letter link copied for ${employee.name}!`, 'success');
    } catch {
      showToast?.('Failed to copy offer letter link.', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Offer Letter for ${employee.name}`}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:static print:bg-white print:p-0 print:block"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[1260px] h-[94vh] flex flex-col overflow-hidden print:h-auto print:max-w-none print:rounded-none print:border-0 print:shadow-none print:block">
        {/* Modal Header (hidden in print) */}
        <div className="print:hidden px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              Bangla Joining / Offer Letter — {employee.name}
            </h3>
            <p className="text-xs text-slate-500 truncate">
              {employee.department === employee.role
                ? employee.role
                : `${employee.department} · ${employee.role}`}{' '}
              · Exact 1-page A4 format
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close offer letter modal"
              className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile View Switcher */}
        <div className="print:hidden lg:hidden grid grid-cols-2 border-b border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={`py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              mobilePane === 'preview'
                ? 'bg-white text-indigo-600 border-b-2 border-indigo-600'
                : 'text-slate-600'
            }`}
          >
            A4 Preview
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('edit')}
            className={`py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              mobilePane === 'edit'
                ? 'bg-white text-indigo-600 border-b-2 border-indigo-600'
                : 'text-slate-600'
            }`}
          >
            Edit Details
          </button>
        </div>

        {/* Main Split Content */}
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 print:block">
          {/* Left Edit Panel (hidden in print) */}
          <aside
            className={`print:hidden w-full lg:w-[370px] shrink-0 border-r border-slate-200 bg-white overflow-y-auto p-4 sm:p-5 space-y-4 ${
              mobilePane === 'edit' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  ক্রমিক নং (Serial)
                </label>
                <input
                  type="text"
                  value={serialNo}
                  onChange={(e) => setSerialNo(e.target.value)}
                  placeholder="26-001"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  ইস্যু তারিখ (Issue)
                </label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                যোগদানের তারিখ (Joining Date)
              </label>
              <input
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  প্রারম্ভিক বেতন (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={initialSalary}
                  onChange={(e) => setInitialSalary(e.target.value)}
                  placeholder="13000"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 font-mono outline-none tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  স্থায়ী বেতন (ঐচ্ছিক)
                </label>
                <input
                  type="number"
                  min={0}
                  value={confirmedSalary}
                  onChange={(e) => setConfirmedSalary(e.target.value)}
                  placeholder="20000"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 font-mono outline-none tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  পদবি (Bangla Role Title)
                </label>
                <button
                  type="button"
                  onClick={handleResetDepartmentDefaults}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Dept Default</span>
                </button>
              </div>
              <input
                type="text"
                value={roleTitleBn}
                onChange={(e) => setRoleTitleBn(e.target.value)}
                placeholder="ম্যানেজার"
                className="font-bengali w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                প্রধান দায়িত্ব (Clause #1 — Department)
              </label>
              <textarea
                rows={3}
                value={responsibilitiesBn}
                onChange={(e) => setResponsibilitiesBn(e.target.value)}
                className="font-bengali w-full p-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 outline-none leading-relaxed resize-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                কর্মীর ঠিকানা (Employee Address)
              </label>
              <textarea
                rows={2}
                value={employeeAddress}
                onChange={(e) => setEmployeeAddress(e.target.value)}
                placeholder="ঢাকা, বাংলাদেশ"
                className="font-bengali w-full p-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 outline-none resize-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-slate-100">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  স্বাক্ষরকারী (Signatory Name)
                </label>
                <input
                  type="text"
                  value={signatoryNameBn}
                  onChange={(e) => setSignatoryNameBn(e.target.value)}
                  className="font-bengali w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  স্বাক্ষরকারীর পদবি (Signatory Title)
                </label>
                <input
                  type="text"
                  value={signatoryTitleBn}
                  onChange={(e) => setSignatoryTitleBn(e.target.value)}
                  className="font-bengali w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 outline-none"
                />
              </div>
            </div>

            {/* Shareable Short Link Box */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  Public Printable Link
                </p>
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 break-all select-all">
                {shareUrl}
              </div>
            </div>
          </aside>

          {/* Right Live A4 Preview */}
          <div
            className={`flex-1 bg-slate-100 overflow-y-auto p-3 sm:p-6 print:p-0 print:bg-white print:overflow-visible ${
              mobilePane === 'preview' ? 'block' : 'hidden lg:block'
            }`}
          >
            <OfferLetterDocument offer={offer} />
          </div>
        </div>

        {/* Footer Actions (hidden in print) */}
        <div className="print:hidden px-4 sm:px-6 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <p className="hidden md:block text-[11px] text-slate-500">
            Changes save automatically per employee. Employee can open the WhatsApp link with no login and print 1 A4 page.
          </p>
          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                copiedLink
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex sm:hidden items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-[#16A34A] hover:bg-[#15803D] text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Send on WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
