import { createClient } from '@supabase/supabase-js';
import { localSupabase } from './localDb';

const cleanEnv = (value: unknown) => String(value ?? '').trim().replace(/^[`'"]+|[`'"]+$/g, '');

const supabaseUrl = cleanEnv(import.meta.env.VITE_SUPABASE_URL);
const supabaseAnonKey = cleanEnv(import.meta.env.VITE_SUPABASE_ANON_KEY);
const supabasePublishableKey = cleanEnv(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
const supabaseKey = supabaseAnonKey || supabasePublishableKey;

const getProjectRef = (url: string) => {
  try {
    const u = new URL(url);
    const m = u.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return m ? m[1] : '';
  } catch {
    return '';
  }
};

export const SUPABASE_PUBLIC_KEY = supabaseKey;
export const SUPABASE_PROJECT_REF = getProjectRef(supabaseUrl);
export const SUPABASE_FUNCTIONS_BASE_URL = SUPABASE_PROJECT_REF
  ? `https://${SUPABASE_PROJECT_REF}.functions.supabase.co`
  : '';

const USE_LOCAL_MOCK = import.meta.env.VITE_USE_LOCAL_MOCK === 'true';

const createSupabaseClient = () => {
  if (USE_LOCAL_MOCK) return localSupabase as any;
  
  if (!supabaseUrl || !supabaseKey) return localSupabase as any;
  
  return createClient(supabaseUrl, supabaseKey);
};

export const supabase = createSupabaseClient();

// Helper types for the database
export type Profile = {
  id: string;
  username: string;
  telegram_id: string;
  telegram_chat_id?: string | null;
  telegram_verified?: boolean;
  balance: number;
  subscription_status: 'FREE' | 'PREMIUM' | 'LIFETIME' | 'EXPIRED';
  credits: number;
  avatar_url?: string;
  otp_enabled: boolean;
  last_otp_verified_at?: string | null;
  role?: 'ADMIN' | 'MODERATOR' | 'USER';
  created_at: string;
};

export type GlobalStats = {
  id: number;
  total_checks: number;
  live_checks: number;
  dead_checks: number;
  updated_at: string;
};

export type Plan = {
  id: string;
  name: string;
  price_usdt: number;
  duration_days: number;
  features: string[];
  is_active: boolean;
  created_at: string;
};

export type License = {
  id: string;
  key: string;
  plan_id: string;
  assigned_user_id?: string | null;
  status: 'AVAILABLE' | 'ASSIGNED' | 'REVOKED' | 'EXPIRED';
  expires_at?: string | null;
  created_at: string;
  updated_at?: string;
};

export type SupportThread = {
  id: string;
  user_id: string;
  subject: string;
  status: 'OPEN' | 'CLOSED';
  created_at: string;
  updated_at: string;
};

export type SupportMessage = {
  id: string;
  thread_id: string;
  sender: 'USER' | 'ADMIN' | 'SYSTEM';
  sender_id: string;
  message: string;
  created_at: string;
};

export type TelegramBot = {
  id: string;
  name: string;
  token: string;
  default_chat_id?: string;
  is_enabled: boolean;
  created_at: string;
  updated_at?: string;
};

export type Invoice = {
  id: string;
  user_id: string;
  amount_usdt: number;
  status: 'PENDING' | 'PAID' | 'CANCELED';
  created_at: string;
  paid_at?: string | null;
  updated_at?: string;
};

export type NotificationItem = {
  id: string;
  title: string;
  message: string;
  category: 'DROPS' | 'CARDS' | 'GATES' | 'NEWS';
  created_at: string;
};

export type GroupChannel = {
  id: string;
  name: string;
  description: string;
  write_policy: 'ALL' | 'ACTIVE_ONLY' | 'MOD_ONLY';
  created_at: string;
  updated_at: string;
};

export type GroupMessage = {
  id: string;
  channel_id: string;
  sender_id: string;
  sender_username: string;
  message: string;
  created_at: string;
};

export type ModuleLog = {
  id: string;
  module: string;
  user_id: string;
  level: 'OK' | 'INF' | 'WRN' | 'ERR';
  message: string;
  created_at: string;
};
