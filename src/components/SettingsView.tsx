import React, { useState, useEffect } from 'react';
import { CompanySettings, Department, AdminAccount, IntegrationConfig } from '../types';
import {
  Settings,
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
} from 'lucide-react';
import { validatePasswordChangeInput, changeAdminPassword } from '../services/auth';
import { calculateShiftMetrics, formatTime12Hour } from '../utils/attendanceUtils';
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
import { GOOGLE_APPS_SCRIPT_SNIPPET } from '../services/googleSheets';

interface SettingsViewProps {
  settings: CompanySettings;
  onSaveSettings: (settings: CompanySettings) => void;
  departments: Department[];
  onSaveDepartments: (departments: Department[]) => void;
  onResetData: () => void;
  onAdminUpdated: (account: AdminAccount) => void;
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
  onAdminUpdated,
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
  const [googleSheetsUrl, setGoogleSheetsUrl] = useState<string>(integrationConfig.googleSheetsWebhookUrl);
  const [showAnonKey, setShowAnonKey] = useState<boolean>(false);
  const [isTestingConnection, setIsTestingConnection] = useState<boolean>(false);
  const [integrationStatus, setIntegrationStatus] = useState<{ ok: boolean; message: string } | null>(null);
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

  // Change password state
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [showCurrentPw, setShowCurrentPw] = useState<boolean>(false);
  const [showNewPw, setShowNewPw] = useState<boolean>(false);
  const [showConfirmNewPw, setShowConfirmNewPw] = useState<boolean>(false);
  const [pwError, setPwError] = useState<string>('');
  const [pwSuccess, setPwSuccess] = useState<string>('');
  const [isUpdatingPw, setIsUpdatingPw] = useState<boolean>(false);

  const shiftPreview = calculateShiftMetrics(
    formData.workStartTime,
    formData.workEndTime,
    formData.workStartTime,
    formData.workEndTime
  );

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...formData,
      lateGraceMinutes: Math.max(0, Number(formData.lateGraceMinutes) || 0),
    });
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
      setIntegrationStatus({ ok: false, message: 'Please enter a valid Supabase Project URL (https://...).' });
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

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    const check = validatePasswordChangeInput({
      currentPassword,
      newPassword,
      confirmNewPassword,
    });

    if (!check.valid) {
      setPwError(check.error || 'Invalid password input.');
      return;
    }

    setIsUpdatingPw(true);
    try {
      const result = await changeAdminPassword(currentPassword, newPassword);
      if (!result.success || !result.account) {
        setPwError(result.error || 'Could not update password.');
        return;
      }
      onAdminUpdated(result.account);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwSuccess('Administrator password updated successfully.');
      showToast('Password updated successfully!', 'success');
    } catch {
      setPwError('Unable to update password.');
    } finally {
      setIsUpdatingPw(false);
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
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-[#5B32E5] flex items-center justify-center shrink-0">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">System Settings & Configuration</h3>
            <p className="text-xs text-slate-500 font-medium">Manage company profile, 10 AM – 7 PM office shift, cloud integrations, departments, and security</p>
          </div>
        </div>
        <div className="text-xs font-bold bg-purple-50 text-[#5B32E5] px-3.5 py-2 rounded-xl border border-purple-100">
          Official Shift: {formatTime12Hour(formData.workStartTime)} – {formatTime12Hour(formData.workEndTime)} • {shiftPreview.scheduledHours} hrs/day
        </div>
      </div>

      {/* Integrations (Supabase & Google Sheets) Card */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-[#5B32E5] flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">Integrations (Supabase & Google Sheets)</h4>
              <p className="text-xs text-slate-500 font-medium">
                Connect your live Supabase PostgreSQL tables and Google Apps Script webhook URL for real-time syncing
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border ${
                supabaseActive
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              Supabase: {supabaseActive ? 'Configured & Active' : 'Pending'}
            </span>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border ${
                sheetsActive
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              Google Sheets: {sheetsActive ? 'Webhook Ready' : 'Pending'}
            </span>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border ${
                usingCustomOverrides
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-purple-50 text-[#5B32E5] border-purple-200'
              }`}
            >
              {usingCustomOverrides ? 'Custom Override' : 'Code Defaults'}
            </span>
          </div>
        </div>

        {integrationStatus && (
          <div
            role={integrationStatus.ok ? 'status' : 'alert'}
            className={`flex items-center space-x-2.5 p-3.5 rounded-2xl border text-xs font-semibold ${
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
              <label htmlFor="supabase-url" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Supabase Project URL
              </label>
              <input
                id="supabase-url"
                type="url"
                placeholder="https://your-project-id.supabase.co"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl px-4 py-2.5 outline-none transition-all font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="supabase-anon-key" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Supabase Anon Public Key
              </label>
              <div className="relative">
                <input
                  id="supabase-anon-key"
                  type={showAnonKey ? 'text' : 'password'}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                  value={supabaseAnonKey}
                  onChange={(e) => setSupabaseAnonKey(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-4 pr-10 py-2.5 outline-none transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowAnonKey((v) => !v)}
                  aria-label={showAnonKey ? 'Hide Supabase Anon Key' : 'Show Supabase Anon Key'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#5B32E5] cursor-pointer"
                >
                  {showAnonKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="google-sheets-url" className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Google Sheets Apps Script Web App URL
            </label>
            <div className="relative">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="google-sheets-url"
                type="url"
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                value={googleSheetsUrl}
                onChange={(e) => setGoogleSheetsUrl(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => setShowSetupGuide((v) => !v)}
              className="text-xs font-bold text-[#5B32E5] hover:underline flex items-center space-x-1 cursor-pointer"
            >
              {showSetupGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              <span>{showSetupGuide ? 'Hide SQL & Apps Script Setup Guide' : 'View Supabase SQL & Apps Script Setup Guide'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleResetIntegrationsToDefaults}
                disabled={isTestingConnection}
                className="bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 px-4 py-3 rounded-xl font-bold text-xs transition-all flex items-center space-x-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Code Defaults</span>
              </button>

              <button
                type="submit"
                disabled={isTestingConnection}
                className="bg-[#5B32E5] hover:bg-[#4C24C9] disabled:opacity-60 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-md transition-all flex items-center space-x-2 cursor-pointer"
              >
                {isTestingConnection ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{isTestingConnection ? 'Testing Connection...' : 'Test & Save Connection'}</span>
              </button>
            </div>
          </div>
        </form>

        {showSetupGuide && (
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900 text-slate-100 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-purple-300">1. Supabase SQL Schema (employees & attendance)</span>
                <button
                  type="button"
                  onClick={() => handleCopySnippet('Supabase SQL', SUPABASE_SCHEMA_SQL)}
                  className="text-[11px] bg-slate-800 hover:bg-slate-700 text-white px-2.5 py-1 rounded-lg flex items-center space-x-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy SQL</span>
                </button>
              </div>
              <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto max-h-48 leading-relaxed">
                {SUPABASE_SCHEMA_SQL}
              </pre>
            </div>

            <div className="bg-slate-900 text-slate-100 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-300">2. Google Apps Script (doPost Webhook)</span>
                <button
                  type="button"
                  onClick={() => handleCopySnippet('Apps Script', GOOGLE_APPS_SCRIPT_SNIPPET)}
                  className="text-[11px] bg-slate-800 hover:bg-slate-700 text-white px-2.5 py-1 rounded-lg flex items-center space-x-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Script</span>
                </button>
              </div>
              <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto max-h-48 leading-relaxed">
                {GOOGLE_APPS_SCRIPT_SNIPPET}
              </pre>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Company Profile Form */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex items-center space-x-3 border-b border-slate-100 pb-4">
            <Building className="w-5 h-5 text-[#5B32E5]" />
            <h4 className="font-bold text-slate-900">Company Profile & Schedule</h4>
          </div>

          <form onSubmit={handleSaveCompany} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="company-name" className="text-xs font-bold uppercase tracking-wider text-slate-500">Company Name</label>
              <input
                id="company-name"
                type="text"
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl px-4 py-2.5 outline-none transition-all"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="work-start-time" className="text-xs font-bold uppercase tracking-wider text-slate-500">Work Start Time</label>
                <input
                  id="work-start-time"
                  type="time"
                  value={formData.workStartTime}
                  onChange={(e) => setFormData({ ...formData, workStartTime: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl px-3.5 py-2.5 outline-none transition-all font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="work-end-time" className="text-xs font-bold uppercase tracking-wider text-slate-500">Work End Time</label>
                <input
                  id="work-end-time"
                  type="time"
                  value={formData.workEndTime}
                  onChange={(e) => setFormData({ ...formData, workEndTime: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl px-3.5 py-2.5 outline-none transition-all font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="late-grace-minutes" className="text-xs font-bold uppercase tracking-wider text-slate-500">Grace Period (Min)</label>
                <input
                  id="late-grace-minutes"
                  type="number"
                  min={0}
                  max={120}
                  value={formData.lateGraceMinutes ?? 0}
                  onChange={(e) => setFormData({ ...formData, lateGraceMinutes: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl px-4 py-2.5 outline-none transition-all font-mono"
                />
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 font-medium">
              Shift summary: <strong className="text-slate-900">{formatTime12Hour(formData.workStartTime)} – {formatTime12Hour(formData.workEndTime)}</strong> ({shiftPreview.scheduledHours} hours). Check-ins after{' '}
              <strong className="text-slate-900">{formatTime12Hour(formData.workStartTime)}</strong>
              {(formData.lateGraceMinutes ?? 0) > 0 ? ` + ${formData.lateGraceMinutes} min grace` : ''} are automatically flagged as <strong>Late</strong>.
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="company-currency" className="text-xs font-bold uppercase tracking-wider text-slate-500">Currency</label>
                <div className="relative">
                  <span className="text-slate-500 font-bold text-sm absolute left-3.5 top-1/2 -translate-y-1/2">৳</span>
                  <input
                    id="company-currency"
                    type="text"
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-9 pr-4 py-2.5 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="company-timezone" className="text-xs font-bold uppercase tracking-wider text-slate-500">Timezone</label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="company-timezone"
                    type="text"
                    value={formData.timezone}
                    onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="bg-[#5B32E5] hover:bg-[#4C24C9] text-white px-6 py-3 rounded-xl font-bold text-sm shadow-md transition-all flex items-center space-x-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Settings</span>
            </button>
          </form>
        </div>

        {/* Department Management */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-6 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center space-x-3 border-b border-slate-100 pb-4">
              <Building className="w-5 h-5 text-[#5B32E5]" />
              <h4 className="font-bold text-slate-900">Department Management</h4>
            </div>

            {/* List existing departments */}
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {depts.map((d) => (
                <div key={d.id} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{d.name}</p>
                    <p className="text-xs text-slate-500">{d.description} • Head: {d.head}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteDept(d.id)}
                    aria-label={`Delete department ${d.name}`}
                    className="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                    title="Delete Department"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add new department form */}
            <form onSubmit={handleAddDept} className="space-y-3 pt-2 border-t border-slate-100">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Add New Department</p>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  aria-label="New department name"
                  placeholder="Department Name"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-3 py-2 outline-none focus:border-[#5B32E5]"
                />
                <input
                  type="text"
                  aria-label="New department head"
                  placeholder="Department Head"
                  value={newDeptHead}
                  onChange={(e) => setNewDeptHead(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-3 py-2 outline-none focus:border-[#5B32E5]"
                />
              </div>
              <div className="flex items-center space-x-3">
                <input
                  type="text"
                  aria-label="New department description"
                  placeholder="Description"
                  value={newDeptDesc}
                  onChange={(e) => setNewDeptDesc(e.target.value)}
                  className="flex-1 bg-slate-50 border border-slate-200 text-xs rounded-xl px-3 py-2 outline-none focus:border-[#5B32E5]"
                />
                <button
                  type="submit"
                  className="bg-purple-50 hover:bg-purple-100 text-[#5B32E5] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </form>
          </div>

          {/* Clear workspace data */}
          <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-900">Clear Workspace Data</p>
              <p className="text-xs text-slate-400">Remove all local employees and attendance logs (keeps admin login)</p>
            </div>
            <button
              type="button"
              onClick={onResetData}
              className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center space-x-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Clear Data</span>
            </button>
          </div>
        </div>
      </div>

      {/* Security / Change Password Card */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex items-center space-x-3 border-b border-slate-100 pb-4">
          <div className="w-9 h-9 rounded-xl bg-purple-50 text-[#5B32E5] flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900">Security / Change Password</h4>
            <p className="text-xs text-slate-500 font-medium">Update your administrator password used to unlock RunBD</p>
          </div>
        </div>

        {pwError && (
          <div
            role="alert"
            className="flex items-center space-x-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{pwError}</span>
          </div>
        )}

        {pwSuccess && (
          <div
            role="status"
            className="flex items-center space-x-2.5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{pwSuccess}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
          <div className="space-y-1.5">
            <label htmlFor="current-password" className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Current Password
            </label>
            <div className="relative">
              <input
                id="current-password"
                type={showCurrentPw ? 'text' : 'password'}
                required
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-4 pr-10 py-2.5 outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((v) => !v)}
                aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#5B32E5] cursor-pointer"
              >
                {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-password" className="text-xs font-bold uppercase tracking-wider text-slate-500">
              New Password
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showNewPw ? 'text' : 'password'}
                required
                placeholder="Minimum 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-4 pr-10 py-2.5 outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#5B32E5] cursor-pointer"
              >
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirm-new-password" className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="confirm-new-password"
                type={showConfirmNewPw ? 'text' : 'password'}
                required
                placeholder="Re-enter new password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-4 pr-10 py-2.5 outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShowConfirmNewPw((v) => !v)}
                aria-label={showConfirmNewPw ? 'Hide confirm new password' : 'Show confirm new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#5B32E5] cursor-pointer"
              >
                {showConfirmNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="md:col-span-3 flex justify-end pt-2">
            <button
              type="submit"
              disabled={isUpdatingPw}
              className="bg-[#5B32E5] hover:bg-[#4C24C9] disabled:opacity-60 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-md transition-all flex items-center space-x-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{isUpdatingPw ? 'Updating Password...' : 'Update Password'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
