
const LOCAL_STORAGE_KEY = 'exodus_local_db';

const authListeners: Array<(event: string, session: any) => void> = [];
const notifyAuthChange = (event: string, session: any) => {
  authListeners.forEach((cb) => cb(event, session));
};

type RealtimeListener = {
  table: string;
  event: string;
  filter?: string;
  callback: (payload: any) => void;
};

const realtimeListeners: RealtimeListener[] = [];
const notifyRealtime = (table: string, event: 'INSERT' | 'UPDATE' | 'DELETE', payload: any) => {
  realtimeListeners.forEach((l) => {
    if (l.table !== table) return;
    if (l.event !== '*' && l.event !== event) return;
    if (!l.filter) return l.callback(payload);

    const parsed = parseEqFilter(l.filter);
    if (!parsed) return l.callback(payload);

    const candidate = payload?.new ?? payload?.old ?? null;
    if (!candidate) return;
    if (String(candidate[parsed.column]) === String(parsed.value)) l.callback(payload);
  });
};

const parseEqFilter = (filter: string) => {
  const m = String(filter).match(/^([a-zA-Z0-9_]+)=eq\.(.+)$/);
  if (!m) return null;
  return { column: m[1], value: m[2] };
};

const nowIso = () => new Date().toISOString();
const generateId = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
const generateLicenseKey = () => `EXO-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const createDropMessage = () => {
  const bins = ['527601', '552433', '400022', '540669', '453201', '520474', '424631', '516806'];
  const types = ['CREDIT', 'DEBIT'];
  const countries = ['US', 'AR', 'MX', 'BR', 'ES', 'CO'];
  const bin = pick(bins);
  const t = pick(types);
  const c = pick(countries);
  const tail = Math.floor(1000 + Math.random() * 9000);
  return `${bin}${String(Date.now()).slice(-6)}${tail} - ${t} ${c}`;
};

export const getLocalDB = () => {
  const data = localStorage.getItem(LOCAL_STORAGE_KEY);
  let db = data ? JSON.parse(data) : null;

  const defaultAdmin = { id: 'admin-01', email: 'yeremydev@exoduschk.com', password: 'Yeremy123*' };
  const defaultProfile = {
    id: 'admin-01',
    username: 'YeremyDEV',
    telegram_id: 'YeremyDEV',
    balance: 1000.0,
    subscription_status: 'LIFETIME',
    credits: 99999,
    otp_enabled: true,
    role: 'ADMIN',
    created_at: nowIso(),
  };

  const defaultRoles = [
    {
      id: 'role-admin',
      name: 'ADMIN',
      permissions: [
        'manage_users',
        'manage_plans',
        'manage_licenses',
        'manage_support',
        'manage_bots',
        'manage_roles',
      ],
      created_at: nowIso(),
    },
    {
      id: 'role-moderator',
      name: 'MODERATOR',
      permissions: ['manage_support', 'view_users'],
      created_at: nowIso(),
    },
    {
      id: 'role-user',
      name: 'USER',
      permissions: ['use_tools'],
      created_at: nowIso(),
    },
  ];

  const defaultPlans = [
    {
      id: 'plan-free',
      name: 'FREE',
      price_usdt: 0,
      duration_days: 0,
      features: ['Basic access', 'Limited ops'],
      is_active: true,
      created_at: nowIso(),
    },
    {
      id: 'plan-premium',
      name: 'PREMIUM',
      price_usdt: 49,
      duration_days: 30,
      features: ['Priority ops', 'Extended limits', 'Support queue'],
      is_active: true,
      created_at: nowIso(),
    },
    {
      id: 'plan-lifetime',
      name: 'LIFETIME',
      price_usdt: 299,
      duration_days: 0,
      features: ['Unlimited access', 'Priority support', 'Lifetime license'],
      is_active: true,
      created_at: nowIso(),
    },
  ];

  if (!db) {
    const initialNotifications = [
      { id: generateId('ntf'), title: 'Card From Dropper', message: createDropMessage(), category: 'CARDS', created_at: nowIso() },
      { id: generateId('ntf'), title: 'Daily Drops', message: 'New drops published in BINS Y MAS channel.', category: 'DROPS', created_at: nowIso() },
      { id: generateId('ntf'), title: 'Gate Status', message: 'Bird Gate (Authorize): ONLINE', category: 'GATES', created_at: nowIso() },
    ];

    const initialChannels = [
      { id: 'ch-bins', name: 'BINS Y MAS', description: 'Comparte bins, series y drops.', write_policy: 'ACTIVE_ONLY', created_at: nowIso(), updated_at: nowIso() },
      { id: 'ch-errors', name: 'Error Gates', description: 'Reporta errores de gates y bugs del panel.', write_policy: 'ACTIVE_ONLY', created_at: nowIso(), updated_at: nowIso() },
      { id: 'ch-live', name: 'Live Card Notifications', description: 'Canal de notificaciones; solo staff publica.', write_policy: 'MOD_ONLY', created_at: nowIso(), updated_at: nowIso() },
      { id: 'ch-general', name: 'General', description: 'Chat general para miembros activos.', write_policy: 'ACTIVE_ONLY', created_at: nowIso(), updated_at: nowIso() },
    ];

    const initialMessages = [
      { id: generateId('gmsg'), channel_id: 'ch-general', sender_id: 'admin-01', sender_username: 'YeremyDEV', message: 'Bienvenidos al chat del panel. Comparte info con respeto.', created_at: nowIso() },
      { id: generateId('gmsg'), channel_id: 'ch-live', sender_id: 'admin-01', sender_username: 'YeremyDEV', message: 'Live Card Detected • Gate: Bird Gate (Authorize) • Response: Charge $15 USD', created_at: nowIso() },
    ];

    db = {
      users: [defaultAdmin],
      profiles: [defaultProfile],
      roles: defaultRoles,
      plans: defaultPlans,
      licenses: [],
      invoices: [],
      wallet_deposits: [],
      notifications: initialNotifications,
      group_channels: initialChannels,
      group_messages: initialMessages,
      support_threads: [],
      support_messages: [],
      telegram_bots: [],
      gates: [
        { id: 'gate-stripe-vice', name: 'Vice Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-ocean', name: 'Ocean Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-chinese', name: 'Chinese Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-emotion', name: 'Emotion Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-sky', name: 'Sky Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-sunder', name: 'Sunder Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-thor', name: 'ThorGate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'OFFLINE', updated_at: nowIso() },
        { id: 'gate-stripe-sugar', name: 'Sugar Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-auth-main', name: 'Auth Gate', provider: 'STRIPE', group: 'STRIPE_AUTH', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-auth-inferno', name: 'Inferno Gate', provider: 'STRIPE', group: 'STRIPE_AUTH', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-auth-sova', name: 'Sova Gate', provider: 'STRIPE', group: 'STRIPE_AUTH', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-amazon-usa', name: 'Amazon USA', provider: 'AMAZON', group: 'AMAZON', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-amazon-account-cookie', name: 'Amazon Account - Cookie', provider: 'AMAZON', group: 'AMAZON', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-paypal-horus', name: 'Horus Gate (Paypal)', provider: 'PAYPAL', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-paypal-payflow3', name: 'Payflow 3', provider: 'PAYPAL', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-paypal-payflow2', name: 'Payflow 2', provider: 'PAYPAL', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-paypal-payflow', name: 'Payflow', provider: 'PAYPAL', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-b3-2', name: 'B3 Gate 2', provider: 'MIX', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-b3', name: 'B3 Gate', provider: 'MIX', group: 'CHARGE_GATES', status: 'OFFLINE', updated_at: nowIso() },
        { id: 'gate-bird-authorize', name: 'Bird Gate (Authorize)', provider: 'AUTHORIZE', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-special-phantom', name: 'Phantom Gate', provider: 'MIX', group: 'SPECIAL_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-special-spectre', name: 'Spectre Gate', provider: 'MIX', group: 'SPECIAL_GATES', status: 'OFFLINE', updated_at: nowIso() },
        { id: 'gate-special-orion', name: 'Orion Gate', provider: 'MIX', group: 'SPECIAL_GATES', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-auth-cobalt', name: 'Cobalt Gate', provider: 'AUTH', group: 'AUTH_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-auth-ember', name: 'Ember Gate', provider: 'AUTH', group: 'AUTH_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-auth-vortex', name: 'Vortex Gate', provider: 'AUTH', group: 'AUTH_GATES', status: 'OFFLINE', updated_at: nowIso() },

        { id: 'gate-brute-hydra', name: 'Hydra Gate', provider: 'BRUTE', group: 'BRUTE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-brute-titan', name: 'Titan Gate', provider: 'BRUTE', group: 'BRUTE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-brute-kraken', name: 'Kraken Gate', provider: 'BRUTE', group: 'BRUTE_GATES', status: 'OFFLINE', updated_at: nowIso() },

        { id: 'gate-achiever', name: "Achiever's Gate", provider: 'ACHIEVER', group: 'ACHIEVERS_GATE', status: 'ONLINE', updated_at: nowIso() },
      ],
      module_logs: [],
      global_stats: {
        id: 1,
        total_checks: 0,
        live_checks: 0,
        dead_checks: 0,
        updated_at: nowIso(),
      },
    };
    saveLocalDB(db);
  } else {
    if (!Array.isArray(db.users)) db.users = [];
    if (!Array.isArray(db.profiles)) db.profiles = [];
    if (!Array.isArray(db.roles)) db.roles = defaultRoles;
    if (!Array.isArray(db.plans)) db.plans = defaultPlans;
    if (!Array.isArray(db.licenses)) db.licenses = [];
    if (!Array.isArray(db.invoices)) db.invoices = [];
    if (!Array.isArray(db.wallet_deposits)) db.wallet_deposits = [];
    if (!Array.isArray(db.notifications)) db.notifications = [];
    if (!Array.isArray(db.group_channels)) db.group_channels = [];
    if (!Array.isArray(db.group_messages)) db.group_messages = [];
    if (!Array.isArray(db.support_threads)) db.support_threads = [];
    if (!Array.isArray(db.support_messages)) db.support_messages = [];
    if (!Array.isArray(db.telegram_bots)) db.telegram_bots = [];
    if (!Array.isArray(db.gates) || db.gates.length === 0) {
      db.gates = [
        { id: 'gate-stripe-vice', name: 'Vice Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-ocean', name: 'Ocean Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-chinese', name: 'Chinese Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-emotion', name: 'Emotion Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-sky', name: 'Sky Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-sunder', name: 'Sunder Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-stripe-thor', name: 'ThorGate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'OFFLINE', updated_at: nowIso() },
        { id: 'gate-stripe-sugar', name: 'Sugar Gate', provider: 'STRIPE', group: 'STRIPE_CCN', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-auth-main', name: 'Auth Gate', provider: 'STRIPE', group: 'STRIPE_AUTH', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-auth-inferno', name: 'Inferno Gate', provider: 'STRIPE', group: 'STRIPE_AUTH', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-auth-sova', name: 'Sova Gate', provider: 'STRIPE', group: 'STRIPE_AUTH', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-amazon-usa', name: 'Amazon USA', provider: 'AMAZON', group: 'AMAZON', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-amazon-account-cookie', name: 'Amazon Account - Cookie', provider: 'AMAZON', group: 'AMAZON', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-paypal-horus', name: 'Horus Gate (Paypal)', provider: 'PAYPAL', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-paypal-payflow3', name: 'Payflow 3', provider: 'PAYPAL', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-paypal-payflow2', name: 'Payflow 2', provider: 'PAYPAL', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-paypal-payflow', name: 'Payflow', provider: 'PAYPAL', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-b3-2', name: 'B3 Gate 2', provider: 'MIX', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-b3', name: 'B3 Gate', provider: 'MIX', group: 'CHARGE_GATES', status: 'OFFLINE', updated_at: nowIso() },
        { id: 'gate-bird-authorize', name: 'Bird Gate (Authorize)', provider: 'AUTHORIZE', group: 'CHARGE_GATES', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-special-phantom', name: 'Phantom Gate', provider: 'MIX', group: 'SPECIAL_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-special-spectre', name: 'Spectre Gate', provider: 'MIX', group: 'SPECIAL_GATES', status: 'OFFLINE', updated_at: nowIso() },
        { id: 'gate-special-orion', name: 'Orion Gate', provider: 'MIX', group: 'SPECIAL_GATES', status: 'ONLINE', updated_at: nowIso() },

        { id: 'gate-auth-cobalt', name: 'Cobalt Gate', provider: 'AUTH', group: 'AUTH_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-auth-ember', name: 'Ember Gate', provider: 'AUTH', group: 'AUTH_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-auth-vortex', name: 'Vortex Gate', provider: 'AUTH', group: 'AUTH_GATES', status: 'OFFLINE', updated_at: nowIso() },

        { id: 'gate-brute-hydra', name: 'Hydra Gate', provider: 'BRUTE', group: 'BRUTE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-brute-titan', name: 'Titan Gate', provider: 'BRUTE', group: 'BRUTE_GATES', status: 'ONLINE', updated_at: nowIso() },
        { id: 'gate-brute-kraken', name: 'Kraken Gate', provider: 'BRUTE', group: 'BRUTE_GATES', status: 'OFFLINE', updated_at: nowIso() },

        { id: 'gate-achiever', name: "Achiever's Gate", provider: 'ACHIEVER', group: 'ACHIEVERS_GATE', status: 'ONLINE', updated_at: nowIso() },
      ];
    }
    if (Array.isArray(db.gates)) {
      db.gates = db.gates.map((g: any) => ({
        ...g,
        provider: g?.provider || 'MIX',
        group: g?.group || 'GATES',
        updated_at: g?.updated_at || nowIso(),
      }));
    }
    if (!Array.isArray(db.module_logs)) db.module_logs = [];
    if (db.group_channels.length === 0) {
      db.group_channels = [
        { id: 'ch-bins', name: 'BINS Y MAS', description: 'Comparte bins, series y drops.', write_policy: 'ACTIVE_ONLY', created_at: nowIso(), updated_at: nowIso() },
        { id: 'ch-errors', name: 'Error Gates', description: 'Reporta errores de gates y bugs del panel.', write_policy: 'ACTIVE_ONLY', created_at: nowIso(), updated_at: nowIso() },
        { id: 'ch-live', name: 'Live Card Notifications', description: 'Canal de notificaciones; solo staff publica.', write_policy: 'MOD_ONLY', created_at: nowIso(), updated_at: nowIso() },
        { id: 'ch-general', name: 'General', description: 'Chat general para miembros activos.', write_policy: 'ACTIVE_ONLY', created_at: nowIso(), updated_at: nowIso() },
      ];
    }
    if (db.notifications.length === 0) {
      db.notifications = [
        { id: generateId('ntf'), title: 'Card From Dropper', message: createDropMessage(), category: 'CARDS', created_at: nowIso() },
        { id: generateId('ntf'), title: 'Daily Drops', message: 'New drops published in BINS Y MAS channel.', category: 'DROPS', created_at: nowIso() },
      ];
    }
    if (!db.global_stats) {
      db.global_stats = {
        id: 1,
        total_checks: 0,
        live_checks: 0,
        dead_checks: 0,
        updated_at: nowIso(),
      };
    }

    if (!db.users.find((u: any) => u.email === defaultAdmin.email)) {
      db.users.push(defaultAdmin);
      db.profiles.push(defaultProfile);
    } else {
      const p = db.profiles.find((x: any) => x.id === 'admin-01');
      if (p && !p.role) p.role = 'ADMIN';
    }

    saveLocalDB(db);
  }

  return db;
};

export const saveLocalDB = (data: any) => {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
};

const getTableData = (db: any, table: string) => {
  if (!(table in db)) return null;
  return db[table];
};

const setTableData = (db: any, table: string, value: any) => {
  db[table] = value;
};

const applyEqFilters = (rows: any[], filters: Array<{ column: string; value: any }>) => {
  if (!filters.length) return rows;
  return rows.filter((r) => filters.every((f) => String(r?.[f.column]) === String(f.value)));
};

export const localSupabase = {
  auth: {
    signUp: async ({ email, password, options, telegram_id, username, key_code }: any) => {
      const db = getLocalDB();

      const keyCode = String(key_code || options?.data?.key_code || '').trim();
      const telegramId = String(telegram_id || options?.data?.telegram_id || '').trim();
      const userName = String(username || options?.data?.username || '').trim();
      const resolvedEmail = String(email || (telegramId ? `${telegramId}@exoduschk.local` : '')).trim();

      if (!telegramId || !userName) {
        return { data: { user: null }, error: { message: 'Missing required fields' } };
      }

      if (!keyCode) {
        return { data: { user: null }, error: { message: 'License key is required' } };
      }

      const license = (db.licenses || []).find((l: any) => String(l.key).trim() === keyCode);
      if (!license) {
        return { data: { user: null }, error: { message: 'Invalid license key' } };
      }
      if (license.status !== 'AVAILABLE') {
        return { data: { user: null }, error: { message: 'License already used or not available' } };
      }

      if (!resolvedEmail) {
        return { data: { user: null }, error: { message: 'Invalid identity' } };
      }

      const usernameTaken = db.profiles.some((p: any) => String(p.username).toLowerCase() === userName.toLowerCase());
      if (usernameTaken) {
        return { data: { user: null }, error: { message: 'Username already in use' } };
      }

      const telegramTaken = db.profiles.some((p: any) => String(p.telegram_id).toLowerCase() === telegramId.toLowerCase());
      if (telegramTaken) {
        return { data: { user: null }, error: { message: 'Telegram ID already in use' } };
      }

      if (db.users.find((u: any) => String(u.email).toLowerCase() === resolvedEmail.toLowerCase())) {
        return { data: { user: null }, error: { message: 'Operator identity already registered' } };
      }
      const newUser = { id: generateId('usr'), email: resolvedEmail };
      db.users.push({ ...newUser, password, telegram_id: telegramId });

      const plan = (db.plans || []).find((p: any) => p.id === license.plan_id) || null;
      const planName = String(plan?.name || 'FREE').toUpperCase();
      const subscription_status = planName === 'PREMIUM' ? 'PREMIUM' : planName === 'LIFETIME' ? 'LIFETIME' : 'FREE';
      const credits = subscription_status === 'PREMIUM' ? 2000 : subscription_status === 'LIFETIME' ? 99999 : 0;

      const newProfile = {
        id: newUser.id,
        username: userName,
        telegram_id: telegramId,
        balance: 0,
        subscription_status,
        credits,
        otp_enabled: false,
        role: 'USER',
        created_at: nowIso(),
      };
      db.profiles.push(newProfile);

      license.status = 'ASSIGNED';
      license.assigned_user_id = newUser.id;
      license.updated_at = nowIso();

      saveLocalDB(db);
      notifyRealtime('profiles', 'INSERT', { eventType: 'INSERT', new: newProfile, old: null });
      notifyRealtime('licenses', 'UPDATE', { eventType: 'UPDATE', new: license, old: null });

      const session = { user: newUser };
      localStorage.setItem('exodus_session', JSON.stringify(session));
      notifyAuthChange('SIGNED_IN', session);
      return { data: { user: newUser }, error: null };
    },
    signInWithPassword: async ({ email, password }: any) => {
      const db = getLocalDB();
      const identifier = String(email || '').trim().toLowerCase();
      const user = db.users.find((u: any) => {
        if (String(u.password) !== String(password)) return false;
        const uEmail = String(u.email || '').trim().toLowerCase();
        if (uEmail && uEmail === identifier) return true;
        const p = db.profiles.find((x: any) => x.id === u.id);
        const tg = String(p?.telegram_id || '').trim().toLowerCase();
        const un = String(p?.username || '').trim().toLowerCase();
        return (tg && tg === identifier) || (un && un === identifier);
      });
      if (!user) {
        return { data: { session: null }, error: { message: 'Invalid credentials. Check your Comm_Link and Cipher.' } };
      }
      const session = { user: { id: user.id, email: user.email } };
      localStorage.setItem('exodus_session', JSON.stringify(session));
      notifyAuthChange('SIGNED_IN', session);
      return { data: { session }, error: null };
    },
    signOut: async () => {
      localStorage.removeItem('exodus_session');
      notifyAuthChange('SIGNED_OUT', null);
      return { error: null };
    },
    getSession: async () => {
      const sessionStr = localStorage.getItem('exodus_session');
      return { data: { session: sessionStr ? JSON.parse(sessionStr) : null } };
    },
    onAuthStateChange: (callback: any) => {
      authListeners.push(callback);
      const sessionStr = localStorage.getItem('exodus_session');
      const session = sessionStr ? JSON.parse(sessionStr) : null;
      setTimeout(() => callback('INITIAL_SESSION', session), 0);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              const index = authListeners.indexOf(callback);
              if (index > -1) authListeners.splice(index, 1);
            },
          },
        },
      };
    },
    updateUser: async ({ password }: any) => {
      const sessionStr = localStorage.getItem('exodus_session');
      if (!sessionStr) return { error: { message: 'No active session' } };
      const { user } = JSON.parse(sessionStr);
      const db = getLocalDB();
      const userIndex = db.users.findIndex((u: any) => u.id === user.id);
      if (userIndex !== -1) {
        db.users[userIndex].password = password;
        saveLocalDB(db);
      }
      return { error: null };
    },
    setSession: async (_session: any) => {
      const sessionStr = localStorage.getItem('exodus_session');
      return { data: { session: sessionStr ? JSON.parse(sessionStr) : null }, error: null };
    },
  },
  functions: {
    invoke: async (name: string, options?: { body?: any }) => {
      const body = options?.body ?? {};

      if (name === 'tg-register') {
        const db = getLocalDB();
        const telegramId = String(body?.telegramId ?? '').trim();
        const username = String(body?.username ?? '').trim().replace(/^@/, '');
        const keyCode = String(body?.keyCode ?? '').trim();
        if (!telegramId || !username || !keyCode) return { data: null, error: { message: 'missing_fields' } };

        const usernameTaken = db.profiles.some((p: any) => String(p.username).toLowerCase() === username.toLowerCase());
        const telegramTaken = db.profiles.some((p: any) => String(p.telegram_id).toLowerCase() === telegramId.toLowerCase());
        if (usernameTaken || telegramTaken) return { data: null, error: { message: 'already_registered' } };

        const license = (db.licenses || []).find((l: any) => String(l.key).trim() === keyCode && l.status === 'AVAILABLE');
        if (!license) return { data: null, error: { message: 'invalid_or_used_license' } };

        const newUser = { id: generateId('usr'), email: `${telegramId}@exoduschk.local` };
        db.users.push({ ...newUser, password: `Exo_${telegramId}!`, telegram_id: telegramId });

        const plan = (db.plans || []).find((p: any) => p.id === license.plan_id) || null;
        const planName = String(plan?.name || 'FREE').toUpperCase();
        const subscription_status = planName === 'PREMIUM' ? 'PREMIUM' : planName === 'LIFETIME' ? 'LIFETIME' : 'FREE';
        const credits = subscription_status === 'PREMIUM' ? 2000 : subscription_status === 'LIFETIME' ? 99999 : 0;

        const newProfile = {
          id: newUser.id,
          username,
          telegram_id: telegramId,
          telegram_chat_id: 'local',
          telegram_verified: true,
          balance: 0,
          subscription_status,
          credits,
          otp_enabled: true,
          role: 'USER',
          created_at: nowIso(),
        };
        db.profiles.push(newProfile);

        license.status = 'ASSIGNED';
        license.assigned_user_id = newUser.id;
        license.updated_at = nowIso();

        saveLocalDB(db);
        notifyRealtime('profiles', 'INSERT', { eventType: 'INSERT', new: newProfile, old: null });
        notifyRealtime('licenses', 'UPDATE', { eventType: 'UPDATE', new: license, old: null });

        return { data: { ok: true }, error: null };
      }

      if (name === 'tg-login-request') {
        const db = getLocalDB();
        const telegramId = String(body?.telegramId ?? '').trim();
        const username = String(body?.username ?? '').trim().replace(/^@/, '');
        if (!telegramId || !username) return { data: null, error: { message: 'missing_fields' } };

        const profile = db.profiles.find((p: any) => String(p.telegram_id) === telegramId);
        if (!profile || String(profile.username) !== username) return { data: null, error: { message: 'invalid_credentials' } };

        const id = generateId('otp');
        const challenge = { id, telegram_id: telegramId, code: '000000', expires_at: Date.now() + 5 * 60 * 1000, consumed_at: 0 };
        localStorage.setItem('exodus_local_otp', JSON.stringify(challenge));
        return { data: { ok: true, challengeId: id }, error: null };
      }

      if (name === 'tg-login-verify') {
        const db = getLocalDB();
        const telegramId = String(body?.telegramId ?? '').trim();
        const username = String(body?.username ?? '').trim().replace(/^@/, '');
        const code = String(body?.code ?? '').trim();
        const challengeId = String(body?.challengeId ?? '').trim();
        if (!telegramId || !username || !code) return { data: null, error: { message: 'invalid_request' } };

        const profile = db.profiles.find((p: any) => String(p.telegram_id) === telegramId);
        if (!profile || String(profile.username) !== username) return { data: null, error: { message: 'invalid_credentials' } };

        const stored = localStorage.getItem('exodus_local_otp');
        const challenge = stored ? JSON.parse(stored) : null;
        if (!challenge || (challengeId && String(challenge.id) !== challengeId)) return { data: null, error: { message: 'no_active_challenge' } };
        if (Date.now() > Number(challenge.expires_at || 0)) return { data: null, error: { message: 'no_active_challenge' } };
        if (String(code) !== String(challenge.code)) return { data: null, error: { message: 'wrong_code' } };

        profile.last_otp_verified_at = nowIso();
        saveLocalDB(db);
        notifyRealtime('profiles', 'UPDATE', { eventType: 'UPDATE', new: profile, old: null });

        const user = db.users.find((u: any) => u.id === profile.id) || { id: profile.id, email: `${telegramId}@exoduschk.local` };
        const session = { user: { id: user.id, email: user.email } };
        localStorage.setItem('exodus_session', JSON.stringify(session));
        notifyAuthChange('SIGNED_IN', session);

        return { data: { ok: true, session: { access_token: 'local', refresh_token: 'local' } }, error: null };
      }

      return { data: null, error: { message: 'function_not_implemented' } };
    },
  },
  from: (table: string) => {
    const state = {
      filters: [] as Array<{ column: string; value: any }>,
      order: null as null | { column: string; ascending: boolean },
      limit: null as null | number,
    };

    const runSelect = async (single: boolean) => {
      const db = getLocalDB();
      const raw = getTableData(db, table);
      if (raw === null) return { data: single ? null : [], error: { message: 'Table not found' } };

      if (table === 'global_stats') return { data: raw, error: null };

      let rows = Array.isArray(raw) ? [...raw] : [];
      rows = applyEqFilters(rows, state.filters);

      if (state.order) {
        const { column, ascending } = state.order;
        rows.sort((a, b) => {
          const av = a?.[column];
          const bv = b?.[column];
          if (av === bv) return 0;
          if (av === undefined) return 1;
          if (bv === undefined) return -1;
          return ascending ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
        });
      }

      if (typeof state.limit === 'number') rows = rows.slice(0, state.limit);

      if (single) {
        const first = rows[0] ?? null;
        return { data: first, error: first ? null : { message: 'Not found' } };
      }

      return { data: rows, error: null };
    };

    const api: any = {
      select: (_query: string) => {
        const builder: any = {
          eq: (column: string, value: any) => {
            state.filters.push({ column, value });
            return builder;
          },
          order: (column: string, options?: { ascending?: boolean }) => {
            state.order = { column, ascending: options?.ascending !== false };
            return builder;
          },
          limit: (n: number) => {
            state.limit = n;
            return builder;
          },
          single: async () => runSelect(true),
          then: async (resolve: any) => {
            const res = await runSelect(false);
            if (resolve) resolve(res);
            return res;
          },
        };
        return builder;
      },
      insert: async (values: any[] | any) => {
        const db = getLocalDB();
        const raw = getTableData(db, table);
        if (raw === null) return { data: null, error: { message: 'Table not found' } };

        const rows = Array.isArray(values) ? values : [values];
        if (table === 'global_stats') {
          setTableData(db, table, rows[0]);
          saveLocalDB(db);
          notifyRealtime(table, 'UPDATE', { eventType: 'UPDATE', new: rows[0], old: raw });
          return { data: rows, error: null };
        }

        if (!Array.isArray(raw)) {
          setTableData(db, table, []);
        }

        const existing = getTableData(db, table) as any[];
        existing.push(...rows);
        saveLocalDB(db);
        rows.forEach((r) => notifyRealtime(table, 'INSERT', { eventType: 'INSERT', new: r, old: null }));
        return { data: rows, error: null };
      },
      update: (values: any) => {
        const builder: any = {
          eq: (column: string, value: any) => {
            return {
              then: async (resolve: any) => {
                const db = getLocalDB();
                const raw = getTableData(db, table);
                if (raw === null) {
                  const res = { data: null, error: { message: 'Table not found' } };
                  if (resolve) resolve(res);
                  return res;
                }

                if (table === 'global_stats') {
                  const oldRow = raw;
                  const newRow = { ...raw, ...values, updated_at: nowIso() };
                  setTableData(db, table, newRow);
                  saveLocalDB(db);
                  notifyRealtime(table, 'UPDATE', { eventType: 'UPDATE', new: newRow, old: oldRow });
                  const res = { data: newRow, error: null };
                  if (resolve) resolve(res);
                  return res;
                }

                if (!Array.isArray(raw)) {
                  const res = { data: null, error: { message: 'Update failed' } };
                  if (resolve) resolve(res);
                  return res;
                }

                const idx = raw.findIndex((r: any) => String(r?.[column]) === String(value));
                if (idx === -1) {
                  const res = { data: null, error: { message: 'Update failed' } };
                  if (resolve) resolve(res);
                  return res;
                }

                const oldRow = raw[idx];
                const newRow = { ...oldRow, ...values, updated_at: nowIso() };
                raw[idx] = newRow;
                saveLocalDB(db);
                notifyRealtime(table, 'UPDATE', { eventType: 'UPDATE', new: newRow, old: oldRow });
                const res = { data: newRow, error: null };
                if (resolve) resolve(res);
                return res;
              },
            };
          },
        };
        return builder;
      },
      delete: () => {
        const builder: any = {
          eq: (column: string, value: any) => {
            return {
              then: async (resolve: any) => {
                const db = getLocalDB();
                const raw = getTableData(db, table);
                if (raw === null || !Array.isArray(raw)) {
                  const res = { data: null, error: { message: 'Delete failed' } };
                  if (resolve) resolve(res);
                  return res;
                }

                const matches = raw.filter((r: any) => String(r?.[column]) === String(value));
                if (matches.length === 0) {
                  const res = { data: null, error: { message: 'Delete failed' } };
                  if (resolve) resolve(res);
                  return res;
                }

                const next = raw.filter((r: any) => String(r?.[column]) !== String(value));
                setTableData(db, table, next);
                saveLocalDB(db);
                matches.forEach((oldRow: any) => notifyRealtime(table, 'DELETE', { eventType: 'DELETE', new: null, old: oldRow }));
                const res = { data: matches, error: null };
                if (resolve) resolve(res);
                return res;
              },
            };
          },
        };
        return builder;
      },
    };

    return api;
  },
  channel: (_name: string) => {
    const channelState = {
      table: '',
      event: '*',
      filter: undefined as undefined | string,
      callback: null as any,
    };

    const api: any = {
      on: (_type: string, filter: any, callback: any) => {
        channelState.table = filter?.table || '';
        channelState.event = filter?.event || '*';
        channelState.filter = filter?.filter;
        channelState.callback = callback;
        return api;
      },
      subscribe: () => {
        const listener: RealtimeListener = {
          table: channelState.table,
          event: channelState.event,
          filter: channelState.filter,
          callback: channelState.callback,
        };
        realtimeListeners.push(listener);
        return {
          unsubscribe: () => {
            const idx = realtimeListeners.indexOf(listener);
            if (idx >= 0) realtimeListeners.splice(idx, 1);
          },
        };
      },
    };
    return api;
  },
  storage: {
    from: (bucket: string) => ({
      upload: async (path: string, _file: File) => {
        // Simulador de subida local
        console.log(`Mock storage upload to ${bucket}/${path}`);
        return { data: { path }, error: null };
      },
      getPublicUrl: (path: string) => {
        return { data: { publicUrl: `https://mock-storage.local/${bucket}/${path}` } };
      }
    })
  },
  __internal: {
    generateId,
    generateLicenseKey,
    nowIso,
  },
};
