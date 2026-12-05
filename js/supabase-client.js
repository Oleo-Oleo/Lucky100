import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.47.10/+esm';
import { SUPABASE_CONFIG, DEFAULT_SETTINGS } from './config.js';

const STORAGE_URL_KEY = 'lucky100_supabase_url';
const STORAGE_KEY_KEY = 'lucky100_supabase_anon_key';

export function getEffectiveSupabaseConfig() {
  let storedUrl = '';
  let storedKey = '';
  try {
    storedUrl = localStorage.getItem(STORAGE_URL_KEY) || '';
    storedKey = localStorage.getItem(STORAGE_KEY_KEY) || '';
  } catch {
    // localStorage 접근 불가 환경 무시
  }

  return {
    url: (SUPABASE_CONFIG.url || storedUrl).trim(),
    anonKey: (SUPABASE_CONFIG.anonKey || storedKey).trim(),
  };
}

export function saveLocalSupabaseConfig(url, anonKey) {
  try {
    localStorage.setItem(STORAGE_URL_KEY, (url || '').trim());
    localStorage.setItem(STORAGE_KEY_KEY, (anonKey || '').trim());
  } catch {
    // 무시
  }
}

export function isSupabaseConfigured() {
  const { url, anonKey } = getEffectiveSupabaseConfig();
  return Boolean(url && anonKey && url.startsWith('https://'));
}

let clientInstance = null;

export function getSupabaseClient() {
  const { url, anonKey } = getEffectiveSupabaseConfig();
  if (!url || !anonKey) return null;

  if (!clientInstance) {
    clientInstance = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return clientInstance;
}

export function mergeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS, ...(raw || {}) };
  s.drawState = { ...DEFAULT_SETTINGS.drawState, ...(raw?.drawState || {}) };
  s.minNumber = Math.max(1, parseInt(s.minNumber, 10) || 1);
  s.maxNumber = Math.max(s.minNumber, Math.min(500, parseInt(s.maxNumber, 10) || 100));
  return s;
}

export function applyThemeSettings(settings) {
  const root = document.documentElement;
  root.style.setProperty('--bg-color', settings.bgColor || DEFAULT_SETTINGS.bgColor);
  root.style.setProperty('--card-bg', settings.cardBgColor || DEFAULT_SETTINGS.cardBgColor);
  root.style.setProperty('--text-color', settings.textColor || DEFAULT_SETTINGS.textColor);
  root.style.setProperty('--primary-color', settings.primaryColor || DEFAULT_SETTINGS.primaryColor);
  root.style.setProperty('--accent-color', settings.accentColor || DEFAULT_SETTINGS.accentColor);
}

export function getBallColorClass(num) {
  const n = Number(num);
  if (n <= 20) return 'ball-yellow';
  if (n <= 40) return 'ball-blue';
  if (n <= 60) return 'ball-red';
  if (n <= 80) return 'ball-gray';
  return 'ball-green';
}

export function getBallGradient(num) {
  const n = Number(num);
  if (n <= 20) return ['#fbbf24', '#d97706'];
  if (n <= 40) return ['#38bdf8', '#0284c7'];
  if (n <= 60) return ['#fb7185', '#e11d48'];
  if (n <= 80) return ['#94a3b8', '#475569'];
  return ['#4ade80', '#16a34a'];
}
