import { IntegrationConfig } from '../types';

export const DEFAULT_SUPABASE_URL = 'https://qqgezkeyrwptizphoxwf.supabase.co';

export const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxZ2V6a2V5cndwdGl6cGhveHdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NTcxOTYsImV4cCI6MjExMTQzMzE5Nn0.zJEgQEsJ6T4kKl1pYIMCeJySSyzPpPpfBbtRk4jjKcc';

export const DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbyZ_BtFBKmlOwxhol62l17Jxz2ixUQg5FWDnH0xLHDbCObRZJGH8AoHKx5p6C3XPS43/exec';

export const LEGACY_DEFAULT_GOOGLE_SHEETS_WEBHOOK_URLS: readonly string[] = [
  'https://script.google.com/macros/s/AKfycbyltdWBhpPdy7acCPathSFqzc2uCijCTSQRTaDMe67uVSw57FHNHX3P95Q-7Y_-HgmU/exec',
  'https://script.google.com/macros/s/AKfycbyiCzL1mqJul7_wzJGSuwABk9g1-sMRfufPUZOKxuSIjvFUPGcFw3ETs2FbMTvukhbb/exec',
  'https://script.google.com/macros/s/AKfycbwlo_hRRDVPOq02jeA2gi4jElbFXIGOUFYFW_vMdwoPSKZojtlnbREZXNTZj8CswLzb/exec',
];

export const DEFAULT_INTEGRATION_CONFIG: IntegrationConfig = {
  supabaseUrl: DEFAULT_SUPABASE_URL,
  supabaseAnonKey: DEFAULT_SUPABASE_ANON_KEY,
  googleSheetsWebhookUrl: DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL,
};
