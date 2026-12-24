import React, { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Check,
  Copy,
  ExternalLink,
  FileCheck2,
  MessageCircle,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { Employee } from '../types';
import {
  DEFAULT_OFFER_SIGNATORY_NAME_BN,
  DEFAULT_OFFER_SIGNATORY_TITLE_BN,
  OfferLetterCopyType,
  OfferLetterCustomOverrides,
  areOfferTermsEqual,
  buildDefaultOfferLetter,
  buildDefaultOfferSerial,
  buildDefaultOfferTerms,
  buildOfferLetterWhatsAppUrl,
  buildShortOfferLetterUrl,
  getDepartmentOfferProfile,
  getTodayIsoDate,
  normalizeCustomTerms,
  readSavedOfferOverrides,
  saveOfferOverrides,
  toBanglaDigits,
} from '../utils/offerLetterUtils';
import { upsertOfferLetterToSupabase } from '../services/workspaceSync';
import { OfferCompanyRecordMeta, OfferLetterDocument } from './OfferLetterDocument';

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
  const [editTab, setEditTab] = useState<'details' | 'terms'>('details');
  const [previewCopy, setPreviewCopy] = useState<OfferLetterCopyType>('both');
  const [printCopyMode, setPrintCopyMode] = useState<OfferLetterCopyType>('both');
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
  const [customTermsDraft, setCustomTermsDraft] = useState<string[] | undefined>(undefined);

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
    setCustomTermsDraft(saved?.customTerms ? [...saved.customTerms] : undefined);
    setMobilePane('preview');
    setEditTab('details');
    setPreviewCopy('both');
    setPrintCopyMode('both');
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
      customTerms: normalizeCustomTerms(customTermsDraft),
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
    customTermsDraft,
  ]);

  // Persist admin customizations per employee locally and debounced to Supabase
  useEffect(() => {
    if (!employee) return;
    saveOfferOverrides(employee.id, parsedOverrides);
    const timer = window.setTimeout(() => {
      void upsertOfferLetterToSupabase(employee.id, parsedOverrides).catch(() => {});
    }, 700);
    return () => window.clearTimeout(timer);
  }, [employee, parsedOverrides]);

  const offer = useMemo(() => {
    if (!employee) return null;
    return buildDefaultOfferLetter(employee, parsedOverrides);
  }, [employee, parsedOverrides]);

  const defaultTerms = useMemo(() => {
    if (!offer) return [];
    return buildDefaultOfferTerms(offer);
  }, [offer?.roleTitleBn, offer?.responsibilitiesBn, offer?.initialSalary, offer?.confirmedSalary]);

  const editableTerms = useMemo(() => {
    if (Array.isArray(customTermsDraft) && customTermsDraft.length > 0) {
      return customTermsDraft;
    }
    return defaultTerms;
  }, [customTermsDraft, defaultTerms]);

  const hasCustomizedTerms = useMemo(() => {
    if (!Array.isArray(customTermsDraft)) return false;
    const cleaned = normalizeCustomTerms(customTermsDraft);
    if (!cleaned) return false;
    return !areOfferTermsEqual(cleaned, defaultTerms);
  }, [customTermsDraft, defaultTerms]);

  const companyRecord = useMemo<OfferCompanyRecordMeta | undefined>(() => {
    if (!employee) return undefined;
    return {
      employeeId: employee.id,
      phone: employee.phone,
      email: employee.email,
      nid: employee.nid,
      fatherName: employee.fatherName,
      motherName: employee.motherName,
      department: employee.department,
      status: employee.status,
    };
  }, [employee]);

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

  const handleUpdateTerm = (index: number, value: string) => {
    const next = [...editableTerms];
    next[index] = value;
    setCustomTermsDraft(next);
  };

  const handleAddTerm = () => {
    setCustomTermsDraft([...editableTerms, '']);
  };

  const handleRemoveTerm = (index: number) => {
    if (editableTerms.length <= 1) return;
    const next = editableTerms.filter((_, i) => i !== index);
    setCustomTermsDraft(next);
  };

  const handleResetAllTerms = () => {
    setCustomTermsDraft(undefined);
    showToast?.('All terms reset to standard RunBD PDF format.', 'success');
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

  const handlePrintMode = (mode: OfferLetterCopyType) => {
    flushSync(() => {
      setPrintCopyMode(mode);
    });
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Offer Letter for ${employee.name}`}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:static print:bg-white print:p-0 print:block"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[1320px] h-[94vh] flex flex-col overflow-hidden print:h-auto print:max-w-none print:rounded-none print:border-0 print:shadow-none print:block">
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
              · Employee Copy + Company Proof Copy (A4)
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handlePrintMode('both')}
              className="hidden sm:inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Both (2 Pages)</span>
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
            Edit &amp; Terms
          </button>
        </div>

        {/* Main Split Content (hidden in print — dedicated print container below handles clean pagination) */}
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 print:hidden">
          {/* Left Edit Panel */}
          <aside
            className={`w-full lg:w-[390px] shrink-0 border-r border-slate-200 bg-white flex flex-col min-h-0 ${
              mobilePane === 'edit' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Details vs Terms Sub-tabs */}
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50/70 shrink-0">
              <button
                type="button"
                onClick={() => setEditTab('details')}
                className={`py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  editTab === 'details'
                    ? 'bg-white text-indigo-600 border-b-2 border-indigo-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Letter Details
              </button>
              <button
                type="button"
                onClick={() => setEditTab('terms')}
                className={`py-2.5 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  editTab === 'terms'
                    ? 'bg-white text-indigo-600 border-b-2 border-indigo-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Terms &amp; Conditions ({editableTerms.length})</span>
                {hasCustomizedTerms && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-amber-500"
                    title="Terms customized"
                  />
                )}
              </button>
            </div>

            {editTab === 'details' ? (
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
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
                    প্রধান দায়িত্ব (Department Responsibility)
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
                      Employee Public Link (Copy 1 Only)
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
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Edit Terms &amp; Conditions
                    </p>
                    <p className="text-[11px] text-slate-500 font-bengali">
                      যেকোনো শর্ত পরিবর্তন করলে উভয় কপিতেই আপডেট হবে।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetAllTerms}
                    disabled={!hasCustomizedTerms && !customTermsDraft}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700 disabled:text-slate-300 cursor-pointer disabled:cursor-not-allowed shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset All</span>
                  </button>
                </div>

                {hasCustomizedTerms && (
                  <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 font-bengali">
                    কাস্টম শর্তাবলি সক্রিয় আছে — এটি কর্মী কপি, অফিস কপি এবং হোয়াটসঅ্যাপ লিঙ্কে
                    স্বয়ংক্রিয়ভাবে দেখাবে।
                  </div>
                )}

                <div className="space-y-2.5">
                  {editableTerms.map((termText, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-700 font-bengali">
                          শর্ত {toBanglaDigits(idx + 1)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTerm(idx)}
                          disabled={editableTerms.length <= 1}
                          aria-label={`Remove term ${idx + 1}`}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={termText.length > 140 ? 4 : termText.length > 75 ? 3 : 2}
                        value={termText}
                        onChange={(e) => handleUpdateTerm(idx, e.target.value)}
                        placeholder={`শর্ত ${toBanglaDigits(idx + 1)} লিখুন...`}
                        className="font-bengali w-full p-2 rounded-md border border-slate-200 bg-white focus:border-indigo-500 text-xs text-slate-900 outline-none leading-relaxed resize-y"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddTerm}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Term (নতুন শর্ত যোগ করুন)</span>
                </button>
              </div>
            )}
          </aside>

          {/* Right Live A4 Preview */}
          <div
            className={`flex-1 bg-slate-100 flex flex-col min-h-0 ${
              mobilePane === 'preview' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Copy Switcher & Single-Copy Print Bar */}
            <div className="px-3 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 border border-slate-200">
                {(
                  [
                    { id: 'both', label: 'Both Copies (2)' },
                    { id: 'employee', label: 'Employee Copy' },
                    { id: 'company', label: 'Company Copy' },
                  ] as Array<{ id: OfferLetterCopyType; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreviewCopy(item.id)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      previewCopy === item.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handlePrintMode('employee')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-medium cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3 h-3" />
                  <span>Employee PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintMode('company')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-medium cursor-pointer whitespace-nowrap"
                >
                  <FileCheck2 className="w-3 h-3 text-indigo-600" />
                  <span>Company PDF</span>
                </button>
              </div>
            </div>

            {/* Scrollable Preview Sheets */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-6">
              {(previewCopy === 'employee' || previewCopy === 'both') && (
                <div className="space-y-1.5">
                  {previewCopy === 'both' && (
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 max-w-[794px] mx-auto px-1">
                      Page 1 — Employee Copy (কর্মীকে দেওয়ার কপি)
                    </p>
                  )}
                  <OfferLetterDocument offer={offer} copyType="employee" />
                </div>
              )}

              {(previewCopy === 'company' || previewCopy === 'both') && (
                <div className="space-y-1.5">
                  {previewCopy === 'both' && (
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 max-w-[794px] mx-auto px-1">
                      Page 2 — Company Proof Copy (অফিস সংরক্ষণ কপি — ID, NID, টিপসই ও সাক্ষীসহ)
                    </p>
                  )}
                  <OfferLetterDocument
                    offer={offer}
                    copyType="company"
                    companyRecord={companyRecord}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dedicated Print-Only Output (renders exact requested copy / 2-page pair with zero clipping) */}
        <div className="hidden print:block print:bg-white">
          {(printCopyMode === 'employee' || printCopyMode === 'both') && (
            <OfferLetterDocument
              offer={offer}
              copyType="employee"
              pageBreakAfter={printCopyMode === 'both'}
            />
          )}
          {(printCopyMode === 'company' || printCopyMode === 'both') && (
            <OfferLetterDocument
              offer={offer}
              copyType="company"
              companyRecord={companyRecord}
            />
          )}
        </div>

        {/* Footer Actions (hidden in print) */}
        <div className="print:hidden px-4 sm:px-6 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <p className="hidden md:block text-[11px] text-slate-500">
            Changes save automatically per employee. Print Both outputs 2 A4 pages (Employee Copy + Company Proof Copy).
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
              onClick={() => handlePrintMode('both')}
              className="inline-flex sm:hidden items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print (2)</span>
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
