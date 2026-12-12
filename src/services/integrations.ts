import { IntegrationConfig } from '../types';
import {
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
  DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL,
  LEGACY_DEFAULT_GOOGLE_SHEETS_WEBHOOK_URLS,
  DEFAULT_INTEGRATION_CONFIG,
} from '../config/integrations';

export {
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
  DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL,
  LEGACY_DEFAULT_GOOGLE_SHEETS_WEBHOOK_URLS,
  DEFAULT_INTEGRATION_CONFIG,
};

const INTEGRATIONS_STORAGE_KEY = 'workforce_integrations_v1';

function resolveGoogleSheetsWebhookUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed || LEGACY_DEFAULT_GOOGLE_SHEETS_WEBHOOK_URLS.includes(trimmed)) {
    return DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL;
  }
  return trimmed;
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getIntegrationConfig(): IntegrationConfig {
  if (typeof localStorage === 'undefined') {
    return { ...DEFAULT_INTEGRATION_CONFIG };
  }

  try {
    const raw = localStorage.getItem(INTEGRATIONS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_INTEGRATION_CONFIG };
    }
    const parsed = JSON.parse(raw) as Partial<IntegrationConfig>;
    return {
      supabaseUrl: (parsed.supabaseUrl ?? '').trim() || DEFAULT_SUPABASE_URL,
      supabaseAnonKey: (parsed.supabaseAnonKey ?? '').trim() || DEFAULT_SUPABASE_ANON_KEY,
      googleSheetsWebhookUrl: resolveGoogleSheetsWebhookUrl(parsed.googleSheetsWebhookUrl),
      lastGoogleSheetsSyncAt: parsed.lastGoogleSheetsSyncAt,
    };
  } catch {
    return { ...DEFAULT_INTEGRATION_CONFIG };
  }
}

export function saveIntegrationConfig(config: IntegrationConfig): IntegrationConfig {
  const normalized: IntegrationConfig = {
    supabaseUrl: config.supabaseUrl.trim() || DEFAULT_SUPABASE_URL,
    supabaseAnonKey: config.supabaseAnonKey.trim() || DEFAULT_SUPABASE_ANON_KEY,
    googleSheetsWebhookUrl: resolveGoogleSheetsWebhookUrl(config.googleSheetsWebhookUrl),
    lastGoogleSheetsSyncAt: config.lastGoogleSheetsSyncAt,
  };
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(INTEGRATIONS_STORAGE_KEY, JSON.stringify(normalized));
  }
  return normalized;
}

export function markGoogleSheetsSynced(timestampIso: string = new Date().toISOString()): IntegrationConfig {
  const current = getIntegrationConfig();
  return saveIntegrationConfig({
    ...current,
    lastGoogleSheetsSyncAt: timestampIso,
  });
}

export function clearIntegrationConfig(): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(INTEGRATIONS_STORAGE_KEY);
  }
}

export function resetIntegrationConfigToDefaults(): IntegrationConfig {
  clearIntegrationConfig();
  return getIntegrationConfig();
}

export function hasCustomIntegrationOverrides(
  config: IntegrationConfig = getIntegrationConfig()
): boolean {
  return (
    config.supabaseUrl.trim() !== DEFAULT_SUPABASE_URL ||
    config.supabaseAnonKey.trim() !== DEFAULT_SUPABASE_ANON_KEY ||
    config.googleSheetsWebhookUrl.trim() !== DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL
  );
}

export function isSupabaseConfigured(config: IntegrationConfig = getIntegrationConfig()): boolean {
  return isValidHttpUrl(config.supabaseUrl) && config.supabaseAnonKey.trim().length > 10;
}

export function isGoogleSheetsConfigured(config: IntegrationConfig = getIntegrationConfig()): boolean {
  return isValidHttpUrl(config.googleSheetsWebhookUrl);
}
