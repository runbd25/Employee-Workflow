import { IntegrationConfig } from '../types';

const INTEGRATIONS_STORAGE_KEY = 'workforce_integrations_v1';

function readEnvVar(name: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return (env?.[name] || '').trim();
  } catch {
    return '';
  }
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
  const envUrl = readEnvVar('VITE_SUPABASE_URL');
  const envKey = readEnvVar('VITE_SUPABASE_ANON_KEY');

  if (typeof localStorage === 'undefined') {
    return {
      supabaseUrl: envUrl,
      supabaseAnonKey: envKey,
      googleSheetsWebhookUrl: '',
    };
  }

  try {
    const raw = localStorage.getItem(INTEGRATIONS_STORAGE_KEY);
    if (!raw) {
      return {
        supabaseUrl: envUrl,
        supabaseAnonKey: envKey,
        googleSheetsWebhookUrl: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<IntegrationConfig>;
    return {
      supabaseUrl: (parsed.supabaseUrl ?? '').trim() || envUrl,
      supabaseAnonKey: (parsed.supabaseAnonKey ?? '').trim() || envKey,
      googleSheetsWebhookUrl: (parsed.googleSheetsWebhookUrl ?? '').trim(),
      lastGoogleSheetsSyncAt: parsed.lastGoogleSheetsSyncAt,
    };
  } catch {
    return {
      supabaseUrl: envUrl,
      supabaseAnonKey: envKey,
      googleSheetsWebhookUrl: '',
    };
  }
}

export function saveIntegrationConfig(config: IntegrationConfig): IntegrationConfig {
  const normalized: IntegrationConfig = {
    supabaseUrl: config.supabaseUrl.trim(),
    supabaseAnonKey: config.supabaseAnonKey.trim(),
    googleSheetsWebhookUrl: config.googleSheetsWebhookUrl.trim(),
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

export function isSupabaseConfigured(config: IntegrationConfig = getIntegrationConfig()): boolean {
  return isValidHttpUrl(config.supabaseUrl) && config.supabaseAnonKey.trim().length > 10;
}

export function isGoogleSheetsConfigured(config: IntegrationConfig = getIntegrationConfig()): boolean {
  return isValidHttpUrl(config.googleSheetsWebhookUrl);
}
