import React, { useState, useEffect } from 'react';
import { CompanySettings, Department, AdminAccount, IntegrationConfig } from '../types';
import {
  Building,
  Globe,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Loader2,
  ChevronDown,
  ChevronUp,
  Copy,
  RotateCcw,
  ShieldCheck,
  LogOut,
  UserCheck,
  MessageCircle,
} from 'lucide-react';
import {
  FIXED_OPERATOR_USERNAME,
  FIXED_OPERATOR_PASSWORD,
  DEFAULT_PUBLIC_PORTAL_ORIGIN,
  normalizePublicPortalOrigin,
} from '../services/auth';
import { calculateShiftMetrics, formatTime12Hour } from '../utils/attendanceUtils';
import { DEFAULT_APPLICATION_WHATSAPP_NUMBER } from '../utils/applicationUtils';
import {
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
  DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL,
  isValidHttpUrl,
  saveIntegrationConfig,
  resetIntegrationConfigToDefaults,
  hasCustomIntegrationOverrides,
  isSupabaseConfigured,
  isGoogleSheetsConfigured,
} from '../services/integrations';
import { testSupabaseConnection, SUPABASE_SCHEMA_SQL } from '../services/supabaseClient';
import { APPLICATIONS_TABLE_SQL } from '../services/applications';
import { SALARY_PAYMENTS_TABLE_SQL } from '../services/salary';
import { GOOGLE_APPS_SCRIPT_SNIPPET } from '../services/googleSheets';

interface SettingsViewProps {
  settings: CompanySettings;
  onSaveSettings: (settings: CompanySettings) => void;
  departments: Department[];
  onSaveDepartments: (departments: Department[]) => void;
  onResetData: () => void;
  adminAccount: AdminAccount;
  onLogout: () => void;
  integrationConfig: IntegrationConfig;
  onIntegrationsUpdated: (config: IntegrationConfig) => Promise<void> | void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  departments,
  onSaveDepartments,
  onResetData,
  adminAccount,
  onLogout,
  integrationConfig,
  onIntegrationsUpdated,
  showToast,
}) => {
  const [formData, setFormData] = useState<CompanySettings>(settings);
  const [depts, setDepts] = useState<Department[]>(departments);
  const [newDeptName, setNewDeptName] = useState<string>('');
  const [newDeptDesc, setNewDeptDesc] = useState<string>('');
  const [newDeptHead, setNewDeptHead] = useState<string>('');

  // Integration state
  const [supabaseUrl, setSupabaseUrl] = useState<string>(integrationConfig.supabaseUrl);
  const [supabaseAnonKey, setSupabaseAnonKey] = useState<string>(integrationConfig.supabaseAnonKey);
  const [googleSheetsUrl, setGoogleSheetsUrl] = useState<string>(
    integrationConfig.googleSheetsWebhookUrl
  );
  const [showAnonKey, setShowAnonKey] = useState<boolean>(false);
  const [showOperatorPassword, setShowOperatorPassword] = useState<boolean>(false);
  const [isTestingConnection, setIsTestingConnection] = useState<boolean>(false);
  const [integrationStatus, setIntegrationStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState<boolean>(false);

  useEffect(() => {
    setFormData(settings);
  }, [settings]);

  useEffect(() => {
    setDepts(departments);
  }, [departments]);

  useEffect(() => {
    setSupabaseUrl(integrationConfig.supabaseUrl);
    setSupabaseAnonKey(integrationConfig.supabaseAnonKey);
    setGoogleSheetsUrl(integrationConfig.googleSheetsWebhookUrl);
  }, [integrationConfig]);

  const shiftPreview = calculateShiftMetrics(
    formData.workStartTime,
    formData.workEndTime,
    formData.workStartTime,
    formData.workEndTime
  );

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedPortalUrl = normalizePublicPortalOrigin(formData.publicPortalUrl);
    const nextSettings: CompanySettings = {
      ...formData,
      publicPortalUrl: normalizedPortalUrl,
      applicationWhatsAppNumber:
        (formData.applicationWhatsAppNumber || '').trim() || DEFAULT_APPLICATION_WHATSAPP_NUMBER,
      lateGraceMinutes: Math.max(0, Number(formData.lateGraceMinutes) || 0),
    };
    setFormData(nextSettings);
    onSaveSettings(nextSettings);
    showToast('Company settings updated successfully!', 'success');
  };

  const handleAddDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptName.trim()) return;

    const newDept: Department = {
      id: `d-${Date.now()}`,
      name: newDeptName.trim(),
      description: newDeptDesc.trim() || 'Department unit',
      head: newDeptHead.trim() || 'Department Lead',
    };

    const updated = [...depts, newDept];
    setDepts(updated);
    onSaveDepartments(updated);
    setNewDeptName('');
    setNewDeptDesc('');
    setNewDeptHead('');
    showToast('Department added successfully!', 'success');
  };

  const handleDeleteDept = (id: string) => {
    const updated = depts.filter((d) => d.id !== id);
    setDepts(updated);
    onSaveDepartments(updated);
    showToast('Department removed successfully!', 'success');
  };

  const handleTestAndSaveIntegrations = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntegrationStatus(null);

    const rawUrl = supabaseUrl.trim();
    const rawKey = supabaseAnonKey.trim();
    const rawSheetUrl = googleSheetsUrl.trim();

    if ((rawUrl && !rawKey) || (!rawUrl && rawKey)) {
      setIntegrationStatus({
        ok: false,
        message: 'Provide both Supabase Project URL and Anon Public Key together.',
      });
      return;
    }

    const effectiveUrl = rawUrl || DEFAULT_SUPABASE_URL;
    const effectiveKey = rawKey || DEFAULT_SUPABASE_ANON_KEY;
    const effectiveSheetUrl = rawSheetUrl || DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL;

    if (!isValidHttpUrl(effectiveUrl)) {
      setIntegrationStatus({
        ok: false,
        message: 'Please enter a valid Supabase Project URL (https://...).',
      });
      return;
    }

    if (!isValidHttpUrl(effectiveSheetUrl)) {
      setIntegrationStatus({
        ok: false,
        message: 'Please enter a valid Google Apps Script Web App URL (https://...).',
      });
      return;
    }

    setIsTestingConnection(true);
    try {
      const saved = saveIntegrationConfig({
        supabaseUrl: effectiveUrl,
        supabaseAnonKey: effectiveKey,
        googleSheetsWebhookUrl: effectiveSheetUrl,
        lastGoogleSheetsSyncAt: integrationConfig.lastGoogleSheetsSyncAt,
      });

      setSupabaseUrl(saved.supabaseUrl);
      setSupabaseAnonKey(saved.supabaseAnonKey);
      setGoogleSheetsUrl(saved.googleSheetsWebhookUrl);

      const result = await testSupabaseConnection(saved.supabaseUrl, saved.supabaseAnonKey);
      if (!result.ok) {
        setIntegrationStatus(result);
        if (result.needsSqlSetup) {
          setShowSetupGuide(true);
        }
        showToast(result.message, 'error');
        return;
      }

      await onIntegrationsUpdated(saved);
      const successMsg = `${result.message} Google Sheets webhook URL saved.`;
      setIntegrationStatus({ ok: true, message: successMsg });
      showToast('Supabase & Google Sheets settings saved!', 'success');
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleResetIntegrationsToDefaults = async () => {
    const restored = resetIntegrationConfigToDefaults();
    setSupabaseUrl(restored.supabaseUrl);
    setSupabaseAnonKey(restored.supabaseAnonKey);
    setGoogleSheetsUrl(restored.googleSheetsWebhookUrl);
    await onIntegrationsUpdated(restored);
    setIntegrationStatus({
      ok: true,
      message: 'Restored pre-configured RunBD Supabase & Google Sheets code defaults.',
    });
    showToast('Integration settings reset to code defaults!', 'success');
  };

  const handleCopySnippet = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied to clipboard!`, 'success');
    } catch {
      showToast(`Unable to copy ${label}. Select and copy manually.`, 'error');
    }
  };

  const activeConfigForBadges: IntegrationConfig = {
    supabaseUrl: supabaseUrl.trim() || integrationConfig.supabaseUrl,
    supabaseAnonKey: supabaseAnonKey.trim() || integrationConfig.supabaseAnonKey,
    googleSheetsWebhookUrl: googleSheetsUrl.trim() || integrationConfig.googleSheetsWebhookUrl,
  };
  const supabaseActive = isSupabaseConfigured(activeConfigForBadges);
  const sheetsActive = isGoogleSheetsConfigured(activeConfigForBadges);
  const usingCustomOverrides = hasCustomIntegrationOverrides(activeConfigForBadges);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
            System Settings &amp; Configuration
          </h2>
          <p className="text-xs text-slate-500">
            Manage company profile, office schedule, cloud integrations, and departments
          </p>
        </div>
        <div className="inline-flex items-center text-xs font-medium bg-white text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 tabular-nums shrink-0">
          Official Shift: {formatTime12Hour(formData.workStartTime)} –{' '}
          {formatTime12Hour(formData.workEndTime)} · {shiftPreview.scheduledHours} hrs/day
        </div>
      </div>

      {/* Integrations (Supabase & Google Sheets) Card */}
      <div className="bg-white p-5 sm:p-6 rounded-xl border border-slate-200/80 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <Database className="w-4 h-4 text-indigo-600 shrink-0" />
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                Integrations (Supabase &amp; Google Sheets)
              </h3>
              <p className="text-xs text-slate-500">
                Connect your live Supabase PostgreSQL tables and Google Apps Script webhook URL
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-xs font-medium px-2.5 py-1 rounded-md border ${
                supabaseActive
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              Supabase: {supabaseActive ? 'Configured & Active' : 'Pending'}
            </span>
            <span
              className={`text-xs font-medium px-2.5 py-1 rounded-md border ${
                sheetsActive
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              Google Sheets: {sheetsActive ? 'Webhook Ready' : 'Pending'}
            </span>
            <span
              className={`text-xs font-medium px-2.5 py-1 rounded-md border ${
                usingCustomOverrides
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
              }`}
            >
              {usingCustomOverrides ? 'Custom Override' : 'Code Defaults'}
            </span>
          </div>
        </div>

        {integrationStatus && (
          <div
            role={integrationStatus.ok ? 'status' : 'alert'}
            className={`flex items-center gap-2.5 p-3 rounded-lg border text-xs font-medium ${
              integrationStatus.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {integrationStatus.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{integrationStatus.message}</span>
          </div>
        )}

        <form onSubmit={handleTestAndSaveIntegrations} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="supabase-url"
                className="text-xs font-semibold text-slate-600 block"
              >
                Supabase Project URL
              </label>
              <input
                id="supabase-url"
                type="url"
                placeholder="https://your-project-id.supabase.co"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-xs sm:text-sm text-slate-900 rounded-lg px-3 outline-none transition-colors font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="supabase-anon-key"
                className="text-xs font-semibold text-slate-600 block"
              >
                Supabase Anon Public Key
              </label>
              <div className="relative">
                <input
                  id="supabase-anon-key"
                  type={showAnonKey ? 'text' : 'password'}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                  value={supabaseAnonKey}
                  onChange={(e) => setSupabaseAnonKey(e.target.value)}
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-xs sm:text-sm text-slate-900 rounded-lg pl-3 pr-9 outline-none transition-colors font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowAnonKey((v) => !v)}
                  aria-label={showAnonKey ? 'Hide Supabase Anon Key' : 'Show Supabase Anon Key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 cursor-pointer"
                >
                  {showAnonKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="google-sheets-url"
              className="text-xs font-semibold text-slate-600 block"
            >
              Google Sheets Apps Script Web App URL
            </label>
            <div className="relative">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="google-sheets-url"
                type="url"
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                value={googleSheetsUrl}
                onChange={(e) => setGoogleSheetsUrl(e.target.value)}
                className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-xs sm:text-sm text-slate-900 rounded-lg pl-9 pr-3 outline-none transition-colors font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowSetupGuide((v) => !v)}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              {showSetupGuide ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
              <span>
                {showSetupGuide
                  ? 'Hide SQL & Apps Script Setup Guide'
                  : 'View Supabase SQL & Apps Script Setup Guide'}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleResetIntegrationsToDefaults}
                disabled={isTestingConnection}
                className="h-9 bg-white hover:bg-slate-50 border border-slate-200 disabled:opacity-60 text-slate-700 px-3.5 rounded-lg font-medium text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Code Defaults</span>
              </button>

              <button
                type="submit"
                disabled={isTestingConnection}
                className="h-9 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white px-4 rounded-lg font-medium text-xs sm:text-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isTestingConnection ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{isTestingConnection ? 'Testing Connection...' : 'Test & Save Connection'}</span>
              </button>
            </div>
          </div>
        </form>

        {showSetupGuide && (
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900 text-slate-100 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-300">
                  1. Supabase SQL Schema (employees, attendance, applications &amp; salary)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopySnippet(
                      'Supabase SQL',
                      `${SUPABASE_SCHEMA_SQL}\n\n${APPLICATIONS_TABLE_SQL}\n\n${SALARY_PAYMENTS_TABLE_SQL}`
                    )
                  }
                  className="text-[11px] bg-slate-800 hover:bg-slate-700 text-white px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy SQL</span>
                </button>
              </div>
              <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto max-h-48 leading-relaxed">
                {`${SUPABASE_SCHEMA_SQL}\n\n${APPLICATIONS_TABLE_SQL}\n\n${SALARY_PAYMENTS_TABLE_SQL}`}
              </pre>
            </div>

            <div className="bg-slate-900 text-slate-100 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-300">
                  2. Google Apps Script (Multi-Tab Per-Employee Sheets)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopySnippet('Multi-Tab Apps Script', GOOGLE_APPS_SCRIPT_SNIPPET)}
                  className="text-[11px] bg-slate-800 hover:bg-slate-700 text-white px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Script</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Creates main <code className="text-emerald-300">Employees</code>,{' '}
                <code className="text-emerald-300">Attendance</code> &amp;{' '}
                <code className="text-emerald-300">Salary Payments</code> sheets plus separate
                per-employee attendance and{' '}
                <code className="text-emerald-300">&lt;Name&gt; - Salary</code> payout tabs with
                live totals formulas. Updates edited payments in place by Payment ID (no re-entry),
                syncs deletes across both tabs, and blocks duplicate TrxIDs. Paste into Apps Script
                and deploy a new Web App version.
              </p>
              <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto max-h-44 leading-relaxed">
                {GOOGLE_APPS_SCRIPT_SNIPPET}
              </pre>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        {/* Company Profile Form */}
        <div className="bg-white p-5 sm:p-6 rounded-xl border border-slate-200/80 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
            <Building className="w-4 h-4 text-indigo-600 shrink-0" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              Company Profile &amp; Schedule
            </h3>
          </div>

          <form onSubmit={handleSaveCompany} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="company-name"
                className="text-xs font-semibold text-slate-600 block"
              >
                Company Name
              </label>
              <input
                id="company-name"
                type="text"
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg px-3 outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="public-portal-url"
                className="text-xs font-semibold text-slate-600 block"
              >
                Public Domain URL (for Employee Check-In Links)
              </label>
              <div className="relative">
                <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="public-portal-url"
                  type="url"
                  placeholder={DEFAULT_PUBLIC_PORTAL_ORIGIN}
                  value={formData.publicPortalUrl ?? DEFAULT_PUBLIC_PORTAL_ORIGIN}
                  onChange={(e) => setFormData({ ...formData, publicPortalUrl: e.target.value })}
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-xs sm:text-sm font-mono text-slate-900 rounded-lg pl-8 pr-3 outline-none transition-colors"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                All staff check-in links use this domain (default: {DEFAULT_PUBLIC_PORTAL_ORIGIN}/checkin/...)
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="application-whatsapp-number"
                className="text-xs font-semibold text-slate-600 block"
              >
                WhatsApp Number for Application Notifications
              </label>
              <div className="relative">
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="application-whatsapp-number"
                  type="tel"
                  placeholder={DEFAULT_APPLICATION_WHATSAPP_NUMBER}
                  value={formData.applicationWhatsAppNumber ?? DEFAULT_APPLICATION_WHATSAPP_NUMBER}
                  onChange={(e) =>
                    setFormData({ ...formData, applicationWhatsAppNumber: e.target.value })
                  }
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white text-xs sm:text-sm font-mono tabular-nums text-slate-900 rounded-lg pl-8 pr-3 outline-none transition-colors"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Receives instant WhatsApp notification links whenever an employee submits an application
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="work-start-time"
                  className="text-xs font-semibold text-slate-600 block"
                >
                  Work Start Time
                </label>
                <input
                  id="work-start-time"
                  type="time"
                  value={formData.workStartTime}
                  onChange={(e) => setFormData({ ...formData, workStartTime: e.target.value })}
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg px-3 outline-none transition-colors font-mono tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="work-end-time"
                  className="text-xs font-semibold text-slate-600 block"
                >
                  Work End Time
                </label>
                <input
                  id="work-end-time"
                  type="time"
                  value={formData.workEndTime}
                  onChange={(e) => setFormData({ ...formData, workEndTime: e.target.value })}
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg px-3 outline-none transition-colors font-mono tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="late-grace-minutes"
                  className="text-xs font-semibold text-slate-600 block"
                >
                  Grace Period (Min)
                </label>
                <input
                  id="late-grace-minutes"
                  type="number"
                  min={0}
                  max={120}
                  value={formData.lateGraceMinutes ?? 0}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      lateGraceMinutes: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg px-3 outline-none transition-colors font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/70 text-xs text-slate-600 tabular-nums">
              Shift summary:{' '}
              <strong className="text-slate-900">
                {formatTime12Hour(formData.workStartTime)} – {formatTime12Hour(formData.workEndTime)}
              </strong>{' '}
              ({shiftPreview.scheduledHours} hours). Check-ins after{' '}
              <strong className="text-slate-900">{formatTime12Hour(formData.workStartTime)}</strong>
              {(formData.lateGraceMinutes ?? 0) > 0
                ? ` + ${formData.lateGraceMinutes} min grace`
                : ''}{' '}
              are automatically flagged as <strong>Late</strong>.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="company-currency"
                  className="text-xs font-semibold text-slate-600 block"
                >
                  Currency
                </label>
                <div className="relative">
                  <span className="text-slate-500 font-semibold text-sm absolute left-3 top-1/2 -translate-y-1/2">
                    ৳
                  </span>
                  <input
                    id="company-currency"
                    type="text"
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                    className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-8 pr-3 outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="company-timezone"
                  className="text-xs font-semibold text-slate-600 block"
                >
                  Timezone
                </label>
                <div className="relative">
                  <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="company-timezone"
                    type="text"
                    value={formData.timezone}
                    onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                    className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-8 pr-3 outline-none transition-colors"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="h-9 bg-indigo-600 hover:bg-indigo-700 text-white px-4 rounded-lg font-medium text-xs sm:text-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Settings</span>
            </button>
          </form>
        </div>

        {/* Department Management */}
        <div className="bg-white p-5 sm:p-6 rounded-xl border border-slate-200/80 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <Building className="w-4 h-4 text-indigo-600 shrink-0" />
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                Department Management
              </h3>
            </div>

            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto pr-1">
              {depts.map((d) => (
                <div key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{d.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {d.description} · Head: {d.head}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteDept(d.id)}
                    aria-label={`Delete department ${d.name}`}
                    className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    title="Delete Department"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddDept} className="space-y-2.5 pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500">Add New Department</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  aria-label="New department name"
                  placeholder="Department Name"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="h-9 bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  aria-label="New department head"
                  placeholder="Department Head"
                  value={newDeptHead}
                  onChange={(e) => setNewDeptHead(e.target.value)}
                  className="h-9 bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="text"
                  aria-label="New department description"
                  placeholder="Description"
                  value={newDeptDesc}
                  onChange={(e) => setNewDeptDesc(e.target.value)}
                  className="flex-1 h-9 bg-slate-50 border border-slate-200 text-xs rounded-lg px-3 outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  className="h-9 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </form>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Clear Workspace Data</p>
              <p className="text-xs text-slate-500">
                Remove local employees and attendance logs (keeps admin login)
              </p>
            </div>
            <button
              type="button"
              onClick={onResetData}
              className="h-9 bg-slate-900 hover:bg-slate-800 text-white px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Clear Data</span>
            </button>
          </div>
        </div>
      </div>

      {/* Attendance Taker Access Card (Admin-only view) */}
      <div className="bg-white p-5 sm:p-6 rounded-xl border border-slate-200/80 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <UserCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                  Attendance Taker Access (Restricted Portal)
                </h3>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Daily Attendance Only
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Share these credentials with your designated attendance employee. They can mark and
                submit today&apos;s attendance and download or copy the daily report image, while
                submitted entries are locked for Admin-only editing.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              void handleCopySnippet(
                'Attendance Taker Credentials',
                `Username: ${FIXED_OPERATOR_USERNAME}\nPassword: ${FIXED_OPERATOR_PASSWORD}`
              )
            }
            className="h-9 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-3.5 rounded-lg font-medium text-xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Credentials</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
            <p className="text-[11px] font-semibold text-slate-500">Username / Email</p>
            <p className="text-xs sm:text-sm font-mono font-semibold text-slate-900 mt-1 select-all">
              {FIXED_OPERATOR_USERNAME}
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-500">Password</p>
              <p className="text-xs sm:text-sm font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                {showOperatorPassword ? FIXED_OPERATOR_PASSWORD : '•••••••••'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOperatorPassword((prev) => !prev)}
              aria-label={
                showOperatorPassword ? 'Hide attendance password' : 'Show attendance password'
              }
              className="w-8 h-8 rounded-lg hover:bg-white text-slate-500 hover:text-indigo-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {showOperatorPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
            <p className="text-[11px] font-semibold text-slate-500">Isolated Portal URL</p>
            <p className="text-xs sm:text-sm font-mono font-medium text-indigo-700 mt-1">
              /attendance-portal
            </p>
          </div>
        </div>
      </div>

      {/* Administrator Access Card */}
      <div className="bg-white p-5 sm:p-6 rounded-xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                Administrator Access
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3 h-3" />
                <span>Single-Admin Protected</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Signed in as <strong className="text-slate-800">{adminAccount.email}</strong>. Session
              remains active across page refreshes until you log out.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="h-9 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-4 rounded-lg font-medium text-xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout &amp; Lock Dashboard</span>
        </button>
      </div>
    </div>
  );
};
