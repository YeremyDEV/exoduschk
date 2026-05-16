import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase, type Plan, type Profile, type License, type SupportThread, type SupportMessage, type TelegramBot, type Invoice, type ModuleLog } from '../utils/supabase';
import { useAuth } from '../hooks/useAuth';
import { BadgeCheck, Bot, KeySquare, MessagesSquare, Shield, Users, X, Plus, Save, Trash2, FileText, Terminal, Ban } from 'lucide-react';

type AdminTab = 'users' | 'plans' | 'licenses' | 'support' | 'telegram' | 'roles' | 'orders' | 'logs';

const nowIso = () => new Date().toISOString();
const genId = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
const genKey = () =>
  `EXO-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

const maskToken = (token: string) => {
  const t = String(token || '');
  if (t.length <= 8) return '********';
  return `${t.slice(0, 4)}…${t.slice(-4)}`;
};

const Admin = () => {
  const { profile, user } = useAuth();
  const [tab, setTab] = useState<AdminTab>('users');

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [licenses, setLicenses] = useState<License[]>([]);
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [bots, setBots] = useState<TelegramBot[]>([]);
  const [roles, setRoles] = useState<Array<{ id: string; name: string; permissions: string[]; created_at: string }>>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [auditLogs, setAuditLogs] = useState<ModuleLog[]>([]);
  const [logQuery, setLogQuery] = useState('');

  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const selectedThread = useMemo(() => threads.find((t) => t.id === selectedThreadId) || null, [threads, selectedThreadId]);
  const [supportDraft, setSupportDraft] = useState('');
  const [showClosedTickets, setShowClosedTickets] = useState(false);

  const [userSearch, setUserSearch] = useState('');

  const [newPlan, setNewPlan] = useState<Pick<Plan, 'name' | 'price_usdt' | 'duration_days'>>({
    name: '',
    price_usdt: 0,
    duration_days: 0,
  });
  const [newPlanFeatures, setNewPlanFeatures] = useState('');

  const [licensePlanId, setLicensePlanId] = useState<string>('');
  const [licenseUserId, setLicenseUserId] = useState<string>('');

  const [newBot, setNewBot] = useState<{ name: string; token: string; default_chat_id: string }>({
    name: '',
    token: '',
    default_chat_id: '',
  });

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedThreadId]);

  const loadAll = async () => {
    const [p, pl, li, th, bt, rl, inv, lg] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('plans').select('*').order('created_at', { ascending: false }),
      supabase.from('licenses').select('*').order('created_at', { ascending: false }),
      supabase.from('support_threads').select('*').order('updated_at', { ascending: false }),
      supabase.from('telegram_bots').select('*').order('created_at', { ascending: false }),
      supabase.from('roles').select('*').order('created_at', { ascending: true }),
      supabase.from('invoices').select('*').order('created_at', { ascending: false }),
      supabase.from('module_logs').select('*').order('created_at', { ascending: false }).limit(300),
    ]);

    if (!p.error) setProfiles((p.data as any[]) as Profile[]);
    if (!pl.error) setPlans((pl.data as any[]) as Plan[]);
    if (!li.error) setLicenses((li.data as any[]) as License[]);
    if (!th.error) setThreads((th.data as any[]) as SupportThread[]);
    if (!bt.error) setBots((bt.data as any[]) as TelegramBot[]);
    if (!rl.error) setRoles((rl.data as any[]) as any);
    if (!inv.error) setInvoices((inv.data as any[]) as Invoice[]);
    if (!lg.error) setAuditLogs((lg.data as any[]) as ModuleLog[]);
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!selectedThreadId) {
      setMessages([]);
      return;
    }

    let active = true;

    supabase
      .from('support_messages')
      .select('*')
      .eq('thread_id', selectedThreadId)
      .order('created_at', { ascending: true })
      .then((res: any) => {
        if (!active) return;
        if (!res.error) setMessages((res.data as any[]) as SupportMessage[]);
      });

    const channel = supabase.channel(`public:support_messages:thread_id=eq.${selectedThreadId}`);
    const sub =
      channel && channel.on
        ? channel
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'support_messages', filter: `thread_id=eq.${selectedThreadId}` },
              (payload: any) => {
                const next = payload?.new as SupportMessage | undefined;
                if (!next) return;
                setMessages((prev) => {
                  if (prev.some((m) => m.id === next.id)) return prev;
                  return [...prev, next].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
                });
              }
            )
            .subscribe()
        : null;

    return () => {
      active = false;
      if (sub?.unsubscribe) sub.unsubscribe();
    };
  }, [selectedThreadId]);

  const isAdmin = (profile?.role || 'USER') === 'ADMIN';

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="card-hacking border-red-500/30 bg-red-500/5">
          <h2 className="text-lg font-black uppercase tracking-widest text-red-500">Access_Denied</h2>
          <p className="text-gray-500 text-xs mt-2 font-mono">ADMIN privileges are required to access this module.</p>
        </div>
      </div>
    );
  }

  const planById = useMemo(() => new Map(plans.map((p) => [p.id, p])), [plans]);
  const filteredProfiles = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter((p) => {
      const tg = String(p.telegram_id || '').toLowerCase();
      return String(p.username || '').toLowerCase().includes(q) || tg.includes(q) || String(p.id).toLowerCase().includes(q);
    });
  }, [profiles, userSearch]);

  const profileById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  const filteredAuditLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter((l) => {
      const username = profileById.get(l.user_id)?.username || '';
      return (
        String(l.module).toLowerCase().includes(q) ||
        String(l.level).toLowerCase().includes(q) ||
        String(l.message).toLowerCase().includes(q) ||
        String(l.user_id).toLowerCase().includes(q) ||
        String(username).toLowerCase().includes(q)
      );
    });
  }, [auditLogs, logQuery, profileById]);

  const markInvoicePaid = async (id: string) => {
    const invoice = invoices.find((i) => i.id === id);
    if (!invoice) return;
    const patch = { status: 'PAID', paid_at: nowIso(), updated_at: nowIso() };
    await supabase.from('invoices').update(patch).eq('id', id);
    setInvoices((prev) => prev.map((i) => (i.id === id ? ({ ...i, ...patch } as Invoice) : i)));
  };

  const updateProfile = async (id: string, patch: Partial<Profile>) => {
    await supabase.from('profiles').update(patch).eq('id', id);
    setProfiles((prev) => prev.map((p) => (p.id === id ? ({ ...p, ...patch } as Profile) : p)));
  };

  const sanctionUser = async (id: string) => {
    if (!id) return;
    if (id === user?.id) return;
    await updateProfile(id, { subscription_status: 'EXPIRED', credits: 0, role: 'USER' });
    const ntf = {
      id: genId('ntf'),
      title: 'Admin Action',
      message: `User sanctioned: ${id}`,
      category: 'NEWS',
      created_at: nowIso(),
    };
    await supabase.from('notifications').insert([ntf]);
  };

  const deleteUser = async (id: string) => {
    if (!id) return;
    if (id === user?.id) return;
    const target = profiles.find((p) => p.id === id);
    if (target?.role === 'ADMIN') return;

    await supabase.from('support_threads').delete().eq('user_id', id);
    await supabase.from('support_messages').delete().eq('sender_id', id);
    await supabase.from('group_messages').delete().eq('sender_id', id);
    await supabase.from('invoices').delete().eq('user_id', id);
    await supabase.from('module_logs').delete().eq('user_id', id);
    await supabase.from('licenses').update({ assigned_user_id: null, status: 'AVAILABLE' }).eq('assigned_user_id', id);
    await supabase.from('profiles').delete().eq('id', id);

    setProfiles((prev) => prev.filter((p) => p.id !== id));
    setInvoices((prev) => prev.filter((i) => i.user_id !== id));
    setAuditLogs((prev) => prev.filter((l) => l.user_id !== id));
    setThreads((prev) => prev.filter((t) => t.user_id !== id));
  };

  const createPlan = async () => {
    const name = newPlan.name.trim().toUpperCase();
    if (!name) return;
    const features = newPlanFeatures
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);

    const plan: Plan = {
      id: genId('plan'),
      name,
      price_usdt: Number(newPlan.price_usdt || 0),
      duration_days: Number(newPlan.duration_days || 0),
      features,
      is_active: true,
      created_at: nowIso(),
    };

    const res: any = await supabase.from('plans').insert([plan]);
    if (!res.error) {
      setPlans((prev) => [plan, ...prev]);
      setNewPlan({ name: '', price_usdt: 0, duration_days: 0 });
      setNewPlanFeatures('');
    }
  };

  const togglePlan = async (id: string) => {
    const p = plans.find((x) => x.id === id);
    if (!p) return;
    const next = { ...p, is_active: !p.is_active };
    await supabase.from('plans').update({ is_active: next.is_active }).eq('id', id);
    setPlans((prev) => prev.map((x) => (x.id === id ? next : x)));
  };

  const createLicense = async () => {
    const planId = String(licensePlanId || '').trim();
    if (!planId) return;
    const assigned = String(licenseUserId || '').trim();
    const license: License = {
      id: genId('lic'),
      key: genKey(),
      plan_id: planId,
      assigned_user_id: assigned || null,
      status: assigned ? 'ASSIGNED' : 'AVAILABLE',
      expires_at: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    const res: any = await supabase.from('licenses').insert([license]);
    if (!res.error) {
      setLicenses((prev) => [license, ...prev]);
      setLicenseUserId('');
    }
  };

  const revokeLicense = async (id: string) => {
    const lic = licenses.find((l) => l.id === id);
    if (!lic) return;
    await supabase.from('licenses').update({ status: 'REVOKED', assigned_user_id: null }).eq('id', id);
    setLicenses((prev) => prev.map((l) => (l.id === id ? ({ ...l, status: 'REVOKED', assigned_user_id: null } as License) : l)));
  };

  const sendAdminMessage = async () => {
    if (!selectedThread || !user?.id) return;
    const text = supportDraft.trim();
    if (!text) return;

    const msg: SupportMessage = {
      id: genId('msg'),
      thread_id: selectedThread.id,
      sender: 'ADMIN',
      sender_id: user.id,
      message: text,
      created_at: nowIso(),
    };

    const r1: any = await supabase.from('support_messages').insert([msg]);
    if (!r1.error) {
      await supabase.from('support_threads').update({ updated_at: nowIso() }).eq('id', selectedThread.id);
      setSupportDraft('');
      setMessages((prev) => [...prev, msg]);
      setThreads((prev) => prev.map((t) => (t.id === selectedThread.id ? ({ ...t, updated_at: nowIso() } as SupportThread) : t)));
    }
  };

  const setThreadStatus = async (threadId: string, status: 'OPEN' | 'CLOSED') => {
    await supabase.from('support_threads').update({ status, updated_at: nowIso() }).eq('id', threadId);
    setThreads((prev) => prev.map((t) => (t.id === threadId ? ({ ...t, status, updated_at: nowIso() } as SupportThread) : t)));
  };

  const createBot = async () => {
    const name = newBot.name.trim();
    const token = newBot.token.trim();
    if (!name || !token) return;

    const bot: TelegramBot = {
      id: genId('bot'),
      name,
      token,
      default_chat_id: newBot.default_chat_id.trim() || undefined,
      is_enabled: false,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    const res: any = await supabase.from('telegram_bots').insert([bot]);
    if (!res.error) {
      setBots((prev) => [bot, ...prev]);
      setNewBot({ name: '', token: '', default_chat_id: '' });
    }
  };

  const toggleBot = async (id: string) => {
    const b = bots.find((x) => x.id === id);
    if (!b) return;
    const next = { ...b, is_enabled: !b.is_enabled, updated_at: nowIso() };
    await supabase.from('telegram_bots').update({ is_enabled: next.is_enabled, updated_at: next.updated_at }).eq('id', id);
    setBots((prev) => prev.map((x) => (x.id === id ? next : x)));
  };

  const deleteBot = async (id: string) => {
    const r: any = await supabase.from('telegram_bots').delete().eq('id', id);
    if (!r.error) setBots((prev) => prev.filter((x) => x.id !== id));
  };

  const saveRolePermissions = async (roleId: string, permissions: string[]) => {
    const next = roles.find((r) => r.id === roleId);
    if (!next) return;
    await supabase.from('roles').update({ permissions, updated_at: nowIso() }).eq('id', roleId);
    setRoles((prev) => prev.map((r) => (r.id === roleId ? ({ ...r, permissions } as any) : r)));
  };

  const Tabs = () => (
    <div className="flex flex-wrap gap-2">
      {[
        { key: 'users', label: 'Users', icon: Users },
        { key: 'plans', label: 'Plans', icon: BadgeCheck },
        { key: 'licenses', label: 'Licenses', icon: KeySquare },
        { key: 'orders', label: 'Orders', icon: FileText },
        { key: 'logs', label: 'Logs', icon: Terminal },
        { key: 'support', label: 'Support', icon: MessagesSquare },
        { key: 'telegram', label: 'Telegram', icon: Bot },
        { key: 'roles', label: 'Roles', icon: Shield },
      ].map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => setTab(t.key as AdminTab)}
          className={
            tab === t.key
              ? 'px-4 py-2 rounded-lg bg-hacking-green/10 border border-hacking-green/30 text-hacking-green text-[10px] font-black uppercase tracking-widest flex items-center gap-2'
              : 'px-4 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-400 hover:text-white hover:bg-white/10 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-colors'
          }
        >
          <t.icon size={14} />
          {t.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black uppercase tracking-widest">Admin_Control_Panel</h2>
          <p className="text-gray-500 text-[10px] font-mono uppercase tracking-widest">Manage users, plans, licenses, support and bots</p>
        </div>
        <Tabs />
      </div>

      <AnimatePresence mode="wait">
        {tab === 'users' && (
          <motion.div
            key="users"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="card-hacking border-hacking-green/10"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300">User_Management</div>
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by username/telegram/id"
                className="input-hacking w-full md:w-80 text-[10px]"
              />
            </div>

            <div className="overflow-x-auto border border-dark-border rounded-xl">
              <table className="min-w-[900px] w-full text-[10px] font-mono">
                <thead className="bg-dark-lighter/60">
                  <tr className="text-gray-500 uppercase tracking-widest">
                    <th className="text-left p-3">User</th>
                    <th className="text-left p-3">Telegram</th>
                    <th className="text-left p-3">Role</th>
                    <th className="text-left p-3">Plan</th>
                    <th className="text-right p-3">USDT</th>
                    <th className="text-right p-3">Credits</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProfiles.map((p) => {
                    return (
                      <tr key={p.id} className="border-t border-dark-border">
                        <td className="p-3 text-white">
                          <div className="font-bold uppercase tracking-widest">{p.username}</div>
                          <div className="text-[9px] text-gray-600">{p.id}</div>
                        </td>
                        <td className="p-3 text-gray-400">{p.telegram_id || '—'}</td>
                        <td className="p-3">
                          <select
                            value={p.role || 'USER'}
                            onChange={(e) => updateProfile(p.id, { role: e.target.value as any })}
                            title="Role"
                            className="bg-dark border border-dark-border rounded-lg px-2 py-2 text-[10px] text-gray-300 outline-none focus:border-hacking-green"
                          >
                            <option value="USER">USER</option>
                            <option value="MODERATOR">MODERATOR</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        </td>
                        <td className="p-3">
                          <select
                            value={p.subscription_status}
                            onChange={(e) => updateProfile(p.id, { subscription_status: e.target.value as any })}
                            title="Subscription Status"
                            className="bg-dark border border-dark-border rounded-lg px-2 py-2 text-[10px] text-gray-300 outline-none focus:border-hacking-green"
                          >
                            <option value="FREE">FREE</option>
                            <option value="PREMIUM">PREMIUM</option>
                            <option value="LIFETIME">LIFETIME</option>
                            <option value="EXPIRED">EXPIRED</option>
                          </select>
                        </td>
                        <td className="p-3 text-right text-hacking-green font-bold">${Number(p.balance || 0).toFixed(2)}</td>
                        <td className="p-3 text-right text-white font-bold">{Number(p.credits || 0).toLocaleString()}</td>
                        <td className="p-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => updateProfile(p.id, { credits: Number(p.credits || 0) + 100 })}
                              className="px-3 py-2 rounded-lg bg-hacking-green text-black font-black uppercase tracking-widest text-[10px] hover:opacity-90"
                              title="Add 100 credits"
                            >
                              +100
                            </button>
                            <button
                              type="button"
                              onClick={() => updateProfile(p.id, { balance: Number(p.balance || 0) + 10 })}
                              className="px-3 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 uppercase tracking-widest text-[10px] font-black"
                              title="Add 10 USDT"
                            >
                              +10
                            </button>
                            <button
                              type="button"
                              onClick={() => sanctionUser(p.id)}
                              className="px-3 py-2 rounded-lg bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 hover:bg-yellow-500/20 uppercase tracking-widest text-[10px] font-black"
                              title="Sanction user (set EXPIRED, credits=0)"
                              disabled={p.id === user?.id || p.role === 'ADMIN'}
                            >
                              <Ban size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteUser(p.id)}
                              className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 uppercase tracking-widest text-[10px] font-black"
                              title="Delete user"
                              disabled={p.id === user?.id || p.role === 'ADMIN'}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {tab === 'plans' && (
          <motion.div key="plans" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card-hacking border-hacking-green/10 lg:col-span-2">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300 mb-4">Plans</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {plans.map((p) => (
                  <div key={p.id} className="p-4 rounded-xl border border-dark-border bg-dark-lighter/30">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-black uppercase tracking-widest">{p.name}</div>
                        <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-1">
                          ${p.price_usdt} USDT {p.duration_days ? `| ${p.duration_days} days` : '| Lifetime'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePlan(p.id)}
                        className={p.is_active ? 'px-3 py-2 rounded-lg bg-hacking-green text-black text-[10px] font-black uppercase tracking-widest' : 'px-3 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-400 text-[10px] font-black uppercase tracking-widest'}
                        title="Toggle"
                      >
                        {p.is_active ? 'Active' : 'Disabled'}
                      </button>
                    </div>
                    <div className="mt-3 space-y-2">
                      {(p.features || []).slice(0, 5).map((f, i) => (
                        <div key={i} className="text-[10px] text-gray-400 font-mono flex items-center gap-2">
                          <span className="w-1.5 h-1.5 bg-hacking-green rounded-full shadow-[0_0_6px_rgba(0,255,65,0.5)]" />
                          {f}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-hacking border-hacking-green/10">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300 mb-4">Create_Plan</div>
              <div className="space-y-3">
                <input value={newPlan.name} onChange={(e) => setNewPlan((p) => ({ ...p, name: e.target.value }))} placeholder="Plan name (e.g. GOLD)" className="input-hacking w-full text-[10px]" />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    value={String(newPlan.price_usdt)}
                    onChange={(e) => setNewPlan((p) => ({ ...p, price_usdt: Number(e.target.value) }))}
                    placeholder="Price USDT"
                    className="input-hacking w-full text-[10px]"
                    inputMode="numeric"
                  />
                  <input
                    value={String(newPlan.duration_days)}
                    onChange={(e) => setNewPlan((p) => ({ ...p, duration_days: Number(e.target.value) }))}
                    placeholder="Days (0=Life)"
                    className="input-hacking w-full text-[10px]"
                    inputMode="numeric"
                  />
                </div>
                <textarea
                  value={newPlanFeatures}
                  onChange={(e) => setNewPlanFeatures(e.target.value)}
                  placeholder="Features (one per line)"
                  className="w-full bg-dark-lighter border border-dark-border rounded-lg px-4 py-3 text-[10px] font-mono outline-none focus:border-hacking-green min-h-32"
                />
                <button type="button" onClick={createPlan} className="btn-primary w-full flex items-center justify-center gap-2 uppercase tracking-widest text-[10px] font-black">
                  <Plus size={14} />
                  Create
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {tab === 'licenses' && (
          <motion.div key="licenses" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card-hacking border-hacking-green/10 lg:col-span-2">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300 mb-4">Licenses</div>
              <div className="overflow-x-auto border border-dark-border rounded-xl">
                <table className="min-w-[900px] w-full text-[10px] font-mono">
                  <thead className="bg-dark-lighter/60">
                    <tr className="text-gray-500 uppercase tracking-widest">
                      <th className="text-left p-3">Key</th>
                      <th className="text-left p-3">Plan</th>
                      <th className="text-left p-3">Assigned</th>
                      <th className="text-left p-3">Status</th>
                      <th className="text-right p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {licenses.map((l) => (
                      <tr key={l.id} className="border-t border-dark-border">
                        <td className="p-3 text-white font-bold">{l.key}</td>
                        <td className="p-3 text-gray-400">{planById.get(l.plan_id)?.name || l.plan_id}</td>
                        <td className="p-3 text-gray-400">{l.assigned_user_id ? profiles.find((p) => p.id === l.assigned_user_id)?.username || l.assigned_user_id : '—'}</td>
                        <td className="p-3">
                          <span className={l.status === 'REVOKED' ? 'text-red-400 font-bold' : l.status === 'ASSIGNED' ? 'text-hacking-green font-bold' : 'text-gray-400 font-bold'}>
                            {l.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              className="px-3 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 uppercase tracking-widest text-[10px] font-black"
                              title="Copy"
                              onClick={() => navigator.clipboard.writeText(l.key)}
                            >
                              <Save size={14} />
                            </button>
                            <button
                              type="button"
                              className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 uppercase tracking-widest text-[10px] font-black"
                              title="Revoke"
                              onClick={() => revokeLicense(l.id)}
                              disabled={l.status === 'REVOKED'}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card-hacking border-hacking-green/10">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300 mb-4">Generate_License</div>
              <div className="space-y-3">
                <select
                  value={licensePlanId}
                  onChange={(e) => setLicensePlanId(e.target.value)}
                  title="Plan"
                  className="bg-dark-lighter border border-dark-border rounded-lg px-4 py-3 text-[10px] font-mono outline-none focus:border-hacking-green w-full text-gray-300"
                >
                  <option value="">Select plan</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (${p.price_usdt})
                    </option>
                  ))}
                </select>
                <select
                  value={licenseUserId}
                  onChange={(e) => setLicenseUserId(e.target.value)}
                  title="Assign user"
                  className="bg-dark-lighter border border-dark-border rounded-lg px-4 py-3 text-[10px] font-mono outline-none focus:border-hacking-green w-full text-gray-300"
                >
                  <option value="">Unassigned</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.username}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={createLicense} className="btn-primary w-full flex items-center justify-center gap-2 uppercase tracking-widest text-[10px] font-black">
                  <KeySquare size={14} />
                  Generate
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {tab === 'orders' && (
          <motion.div key="orders" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="card-hacking border-hacking-green/10">
            <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300 flex items-center gap-2">
                <FileText size={14} className="text-hacking-green" />
                Orders_History
              </div>
              <button type="button" onClick={loadAll} className="px-3 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 uppercase tracking-widest text-[10px] font-black">
                Refresh
              </button>
            </div>

            <div className="overflow-x-auto border border-dark-border rounded-xl">
              <table className="min-w-[980px] w-full text-[10px] font-mono">
                <thead className="bg-dark-lighter/60">
                  <tr className="text-gray-500 uppercase tracking-widest">
                    <th className="text-left p-3">Order</th>
                    <th className="text-left p-3">User</th>
                    <th className="text-right p-3">Amount</th>
                    <th className="text-left p-3">Status</th>
                    <th className="text-left p-3">Created</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-gray-500 uppercase tracking-widest">
                        No orders
                      </td>
                    </tr>
                  ) : (
                    invoices.map((i) => (
                      <tr key={i.id} className="border-t border-dark-border">
                        <td className="p-3 text-white font-bold">{i.id}</td>
                        <td className="p-3 text-gray-300 font-bold uppercase tracking-widest">{profileById.get(i.user_id)?.username || i.user_id}</td>
                        <td className="p-3 text-right text-hacking-green font-bold">${Number(i.amount_usdt || 0).toFixed(2)}</td>
                        <td className="p-3">
                          <span className={i.status === 'PAID' ? 'text-hacking-green font-black' : i.status === 'PENDING' ? 'text-yellow-500 font-black' : 'text-red-400 font-black'}>
                            {i.status}
                          </span>
                        </td>
                        <td className="p-3 text-gray-500">{new Date(i.created_at).toLocaleString()}</td>
                        <td className="p-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => markInvoicePaid(i.id)}
                              disabled={i.status === 'PAID'}
                              className="px-3 py-2 rounded-lg bg-hacking-green text-black text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
                              title="Mark as paid"
                            >
                              PAID
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {tab === 'logs' && (
          <motion.div key="logs" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="card-hacking border-hacking-green/10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 border-b border-dark-border pb-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300 flex items-center gap-2">
                <Terminal size={14} className="text-hacking-green" />
                Process_Logs
              </div>
              <div className="flex items-center gap-3">
                <input value={logQuery} onChange={(e) => setLogQuery(e.target.value)} placeholder="Search logs..." className="input-hacking w-full md:w-72 text-[10px]" />
                <button type="button" onClick={loadAll} className="px-3 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 uppercase tracking-widest text-[10px] font-black">
                  Refresh
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-dark-border rounded-xl">
              <table className="min-w-[1200px] w-full text-[10px] font-mono">
                <thead className="bg-dark-lighter/60">
                  <tr className="text-gray-500 uppercase tracking-widest">
                    <th className="text-left p-3">Time</th>
                    <th className="text-left p-3">User</th>
                    <th className="text-left p-3">Module</th>
                    <th className="text-left p-3">Level</th>
                    <th className="text-left p-3">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAuditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-gray-500 uppercase tracking-widest">
                        No logs
                      </td>
                    </tr>
                  ) : (
                    filteredAuditLogs.slice(0, 300).map((l) => (
                      <tr key={l.id} className="border-t border-dark-border">
                        <td className="p-3 text-gray-500">{new Date(l.created_at).toLocaleString()}</td>
                        <td className="p-3 text-white font-bold uppercase tracking-widest">{profileById.get(l.user_id)?.username || l.user_id}</td>
                        <td className="p-3 text-gray-300 font-bold">{l.module}</td>
                        <td className="p-3">
                          <span className={l.level === 'OK' ? 'text-hacking-green font-black' : l.level === 'WRN' ? 'text-yellow-500 font-black' : l.level === 'ERR' ? 'text-red-400 font-black' : 'text-blue-400 font-black'}>
                            {l.level}
                          </span>
                        </td>
                        <td className="p-3 text-gray-300">{l.message}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {tab === 'support' && (
          <motion.div key="support" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card-hacking border-hacking-green/10">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="text-[10px] font-black uppercase tracking-widest text-gray-300">Tickets</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={showClosedTickets} onChange={(e) => setShowClosedTickets(e.target.checked)} className="rounded bg-dark border-dark-border text-hacking-green focus:ring-hacking-green" />
                    <span className="text-[9px] text-gray-500 uppercase tracking-widest">Archived</span>
                  </label>
                </div>
                <button type="button" onClick={loadAll} className="px-3 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 uppercase tracking-widest text-[10px] font-black">
                  Refresh
                </button>
              </div>
              <div className="space-y-2">
                {threads.filter(t => showClosedTickets || t.status === 'OPEN').map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedThreadId(t.id)}
                    className={
                      selectedThreadId === t.id
                        ? 'w-full text-left p-3 rounded-xl bg-hacking-green/10 border border-hacking-green/30'
                        : 'w-full text-left p-3 rounded-xl bg-dark-lighter/30 border border-dark-border hover:bg-white/5 transition-colors'
                    }
                    title="Open ticket"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-[10px] font-black uppercase tracking-widest text-white truncate">{t.subject}</div>
                      <div className={t.status === 'OPEN' ? 'text-hacking-green text-[10px] font-black uppercase' : 'text-gray-500 text-[10px] font-black uppercase'}>{t.status}</div>
                    </div>
                    <div className="text-[9px] text-gray-500 font-mono mt-1 uppercase tracking-widest truncate">
                      {profiles.find((p) => p.id === t.user_id)?.username || t.user_id} • {new Date(t.updated_at).toLocaleString()}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="card-hacking border-hacking-green/10 lg:col-span-2 flex flex-col min-h-[520px]">
              {!selectedThread ? (
                <div className="flex-1 flex items-center justify-center text-gray-500 text-[10px] font-mono uppercase tracking-widest">Select a ticket</div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-dark-border">
                    <div>
                      <div className="text-xs font-black uppercase tracking-widest">{selectedThread.subject}</div>
                      <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-1">
                        User: {profiles.find((p) => p.id === selectedThread.user_id)?.username || selectedThread.user_id}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setThreadStatus(selectedThread.id, selectedThread.status === 'OPEN' ? 'CLOSED' : 'OPEN')}
                        className={selectedThread.status === 'OPEN' ? 'px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 uppercase tracking-widest text-[10px] font-black' : 'px-3 py-2 rounded-lg bg-hacking-green/10 border border-hacking-green/30 text-hacking-green uppercase tracking-widest text-[10px] font-black'}
                        title="Toggle status"
                      >
                        {selectedThread.status === 'OPEN' ? 'Close' : 'Reopen'}
                      </button>
                      <button type="button" onClick={() => setSelectedThreadId(null)} className="p-2 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10" title="Close thread">
                        <X size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto py-4 space-y-3">
                    {messages.map((m) => (
                      <div key={m.id} className={m.sender === 'ADMIN' ? 'flex justify-end' : 'flex justify-start'}>
                        <div className={m.sender === 'ADMIN' ? 'max-w-[85%] p-3 rounded-xl bg-hacking-green/10 border border-hacking-green/20' : 'max-w-[85%] p-3 rounded-xl bg-dark-lighter border border-dark-border'}>
                          <div className="text-[9px] font-black uppercase tracking-widest text-gray-400 mb-1">
                            {m.sender === 'ADMIN' ? 'ADMIN' : m.sender === 'USER' ? 'USER' : 'SYSTEM'} • {new Date(m.created_at).toLocaleTimeString()}
                          </div>
                          <div className="text-[10px] text-gray-200 font-mono leading-relaxed whitespace-pre-wrap">{m.message}</div>
                        </div>
                      </div>
                    ))}
                    <div ref={bottomRef} />
                  </div>

                  <div className="pt-3 border-t border-dark-border">
                    <div className="flex gap-2">
                      <input
                        value={supportDraft}
                        onChange={(e) => setSupportDraft(e.target.value)}
                        placeholder="Reply..."
                        className="input-hacking flex-1 text-[10px]"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') sendAdminMessage();
                        }}
                      />
                      <button type="button" onClick={sendAdminMessage} className="btn-primary px-6 uppercase tracking-widest text-[10px] font-black">
                        Send
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}

        {tab === 'telegram' && (
          <motion.div key="telegram" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card-hacking border-hacking-green/10 lg:col-span-2">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300 mb-4">Telegram_Bots</div>
              <div className="space-y-3">
                {bots.map((b) => (
                  <div key={b.id} className="p-4 rounded-xl border border-dark-border bg-dark-lighter/30 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-black uppercase tracking-widest truncate">{b.name}</div>
                      <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-1 truncate">
                        Token: {maskToken(b.token)} {b.default_chat_id ? `| Chat: ${b.default_chat_id}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleBot(b.id)}
                        className={b.is_enabled ? 'px-3 py-2 rounded-lg bg-hacking-green text-black text-[10px] font-black uppercase tracking-widest' : 'px-3 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-400 text-[10px] font-black uppercase tracking-widest'}
                        title="Toggle bot"
                      >
                        {b.is_enabled ? 'Enabled' : 'Disabled'}
                      </button>
                      <button type="button" onClick={() => deleteBot(b.id)} className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20" title="Delete bot">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-hacking border-hacking-green/10">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300 mb-4">Add_Bot</div>
              <div className="space-y-3">
                <input value={newBot.name} onChange={(e) => setNewBot((p) => ({ ...p, name: e.target.value }))} placeholder="Bot name" className="input-hacking w-full text-[10px]" />
                <input value={newBot.token} onChange={(e) => setNewBot((p) => ({ ...p, token: e.target.value }))} placeholder="Bot token" className="input-hacking w-full text-[10px]" />
                <input value={newBot.default_chat_id} onChange={(e) => setNewBot((p) => ({ ...p, default_chat_id: e.target.value }))} placeholder="Default chat id (optional)" className="input-hacking w-full text-[10px]" />
                <button type="button" onClick={createBot} className="btn-primary w-full flex items-center justify-center gap-2 uppercase tracking-widest text-[10px] font-black">
                  <Plus size={14} />
                  Add
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {tab === 'roles' && (
          <motion.div key="roles" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="card-hacking border-hacking-green/10">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-300 mb-4">Roles_And_Permissions</div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {roles.map((r) => (
                <RoleCard key={r.id} role={r} onSave={saveRolePermissions} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ALL_PERMISSIONS = ['manage_users', 'manage_plans', 'manage_licenses', 'manage_support', 'manage_bots', 'manage_roles', 'view_users', 'use_tools'];

const RoleCard = ({
  role,
  onSave,
}: {
  role: { id: string; name: string; permissions: string[] };
  onSave: (id: string, perms: string[]) => Promise<void>;
}) => {
  const [draft, setDraft] = useState<string[]>(role.permissions || []);
  useEffect(() => setDraft(role.permissions || []), [role.id]);

  return (
    <div className="p-4 rounded-xl border border-dark-border bg-dark-lighter/30">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-black uppercase tracking-widest">{role.name}</div>
          <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-1">{draft.length} permissions</div>
        </div>
        <button
          type="button"
          onClick={() => onSave(role.id, draft)}
          className="px-3 py-2 rounded-lg bg-hacking-green text-black text-[10px] font-black uppercase tracking-widest flex items-center gap-2"
          title="Save"
        >
          <Save size={14} />
          Save
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2">
        {ALL_PERMISSIONS.map((p) => {
          const enabled = draft.includes(p);
          return (
            <button
              key={p}
              type="button"
              onClick={() => setDraft((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]))}
              className={
                enabled
                  ? 'flex items-center justify-between px-3 py-2 rounded-lg bg-hacking-green/10 border border-hacking-green/20 text-hacking-green text-[10px] font-mono uppercase tracking-widest'
                  : 'flex items-center justify-between px-3 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-400 text-[10px] font-mono uppercase tracking-widest hover:text-white hover:bg-white/10'
              }
              title="Toggle permission"
            >
              <span>{p}</span>
              <span className="text-[9px] font-black">{enabled ? 'ON' : 'OFF'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default Admin;
