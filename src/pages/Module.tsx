import { useEffect, useMemo, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { supabase, type Invoice, type Profile, type Plan, type GroupChannel, type GroupMessage, type ModuleLog } from '../utils/supabase';
import { useAuth } from '../hooks/useAuth';
import { Activity, CircleCheck, CircleX, Cpu, FileText, Globe, ShieldCheck, Terminal, Zap, ShoppingCart, Play, Pause, Wand2, CreditCard, MessageSquare, Lock, SendHorizontal, Hash, Plus } from 'lucide-react';

type ModuleKey =
  | 'invoices'
  | '3d-checker'
  | 'cookie-gen'
  | 'amex-scrapper'
  | 'gateway'
  | 'faqs'
  | 'gates'
  | 'marketplace'
  | 'community'
  | 'orders'
  | 'logs'
  | 'payments-stripe'
  | 'payments-paypal'
  | 'payments-amazon'
  | `gate:${string}`;

type ModuleProps = {
  module: ModuleKey;
  title: string;
  subtitle: string;
};

const nowIso = () => new Date().toISOString();
const genId = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;

const Module = ({ module, title, subtitle }: ModuleProps) => {
  const { user, profile } = useAuth();
  const [logs, setLogs] = useState<Array<{ id: string; module: string; user_id: string; level: string; message: string; created_at: string }>>([]);
  const [running, setRunning] = useState(false);

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [gates, setGates] = useState<Array<{ id: string; name: string; status: string; updated_at: string; group?: string; provider?: string }>>([]);
  const [gate, setGate] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<ModuleLog[]>([]);
  const [channels, setChannels] = useState<GroupChannel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string>('ch-general');
  const [channelMessages, setChannelMessages] = useState<GroupMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');

  const isAdmin = (profile?.role || 'USER') === 'ADMIN';

  useEffect(() => {
    if (!user?.id) return;
    if (module === 'logs' || module === 'community' || module === 'orders') return;
    let active = true;

    supabase
      .from('module_logs')
      .select('*')
      .eq('module', module)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(80)
      .then((res: any) => {
        if (!active) return;
        if (!res.error) setLogs((res.data as any[]) || []);
      });

    const channel = supabase.channel(`public:module_logs:module=eq.${module}:user_id=eq.${user.id}`);
    const sub =
      channel && channel.on
        ? channel
            .on(
              'postgres_changes',
              { event: 'INSERT', schema: 'public', table: 'module_logs', filter: `user_id=eq.${user.id}` },
              (payload: any) => {
                const next = payload?.new;
                if (!next) return;
                if (next.module !== module) return;
                setLogs((prev) => [next, ...prev].slice(0, 120));
              }
            )
            .subscribe()
        : null;

    return () => {
      active = false;
      if (sub?.unsubscribe) sub.unsubscribe();
    };
  }, [module, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const isGate = typeof module === 'string' && module.startsWith('gate:');
    const isPayments = typeof module === 'string' && module.startsWith('payments-');
    if (isPayments) return;

    const load = async () => {
      if (module === 'invoices' || module === 'marketplace' || module === 'orders') {
        const res: any = await supabase.from('invoices').select('*').order('created_at', { ascending: false });
        if (!res.error) {
          const all = (res.data as any[]) as Invoice[];
          setInvoices(isAdmin ? all : all.filter((i) => i.user_id === user.id));
        }
        const pr: any = await supabase.from('profiles').select('*');
        if (!pr.error) setProfiles((pr.data as any[]) as Profile[]);
      }

      if (module === 'marketplace') {
        const pl: any = await supabase.from('plans').select('*').order('created_at', { ascending: false });
        if (!pl.error) setPlans((pl.data as any[]) as Plan[]);
      }

      if (module === 'gates' || isGate) {
        const r: any = await supabase.from('gates').select('*').order('updated_at', { ascending: false });
        if (!r.error) setGates((r.data as any[]) || []);
      }

      if (isGate) {
        const gateId = String(module).slice('gate:'.length);
        const gr: any = await supabase.from('gates').select('*').eq('id', gateId).single();
        if (!gr.error) setGate(gr.data);
      }
    };
    load();
  }, [module, isAdmin, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    if (module !== 'logs') return;

    const load = async () => {
      const res: any = await supabase.from('module_logs').select('*').order('created_at', { ascending: false }).limit(250);
      if (!res.error) {
        const all = (res.data as any[]) as ModuleLog[];
        setAuditLogs(isAdmin ? all : all.filter((l) => l.user_id === user.id));
      }
      const pr: any = await supabase.from('profiles').select('*');
      if (!pr.error) setProfiles((pr.data as any[]) as Profile[]);
    };
    load();

    const channel = supabase.channel('public:module_logs');
    const sub =
      channel && channel.on
        ? channel
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'module_logs' }, (payload: any) => {
              const next = payload?.new as ModuleLog | undefined;
              if (!next) return;
              if (!isAdmin && next.user_id !== user.id) return;
              setAuditLogs((prev) => [next, ...prev].slice(0, 300));
            })
            .subscribe()
        : null;

    return () => {
      if (sub?.unsubscribe) sub.unsubscribe();
    };
  }, [module, isAdmin, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    if (module !== 'community') return;

    const load = async () => {
      const ch: any = await supabase.from('group_channels').select('*').order('updated_at', { ascending: false });
      if (!ch.error) setChannels((ch.data as any[]) as GroupChannel[]);
    };
    load();

    const channel = supabase.channel('public:group_channels');
    const sub =
      channel && channel.on
        ? channel
            .on('postgres_changes', { event: '*', schema: 'public', table: 'group_channels' }, () => load())
            .subscribe()
        : null;

    return () => {
      if (sub?.unsubscribe) sub.unsubscribe();
    };
  }, [module, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    if (module !== 'community') return;

    let active = true;
    supabase
      .from('group_messages')
      .select('*')
      .eq('channel_id', activeChannelId)
      .order('created_at', { ascending: true })
      .limit(200)
      .then((res: any) => {
        if (!active) return;
        if (!res.error) setChannelMessages((res.data as any[]) as GroupMessage[]);
      });

    const channel = supabase.channel(`public:group_messages:channel_id=eq.${activeChannelId}`);
    const sub =
      channel && channel.on
        ? channel
            .on('postgres_changes', { event: '*', schema: 'public', table: 'group_messages', filter: `channel_id=eq.${activeChannelId}` }, (payload: any) => {
              const next = payload?.new as GroupMessage | undefined;
              if (!next) return;
              setChannelMessages((prev) => {
                if (prev.some((m) => m.id === next.id)) return prev;
                return [...prev, next].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
              });
            })
            .subscribe()
        : null;

    return () => {
      active = false;
      if (sub?.unsubscribe) sub.unsubscribe();
    };
  }, [module, activeChannelId, user?.id]);

  const appendLog = async (level: string, message: string) => {
    if (!user?.id) return;
    const entry = { id: genId('log'), module, user_id: user.id, level, message, created_at: nowIso() };
    const res: any = await supabase.from('module_logs').insert([entry]);
    if (!res.error) setLogs((prev) => [entry, ...prev].slice(0, 120));
  };

  const start = async () => {
    setRunning(true);
    await appendLog('INF', `JOB_START: ${title}`);
  };

  const stop = async () => {
    setRunning(false);
    await appendLog('WRN', `JOB_STOP: ${title}`);
  };

  const icon = useMemo(() => {
    if (typeof module === 'string' && module.startsWith('gate:')) return Cpu;
    switch (module) {
      case 'invoices':
        return FileText;
      case '3d-checker':
        return ShieldCheck;
      case 'cookie-gen':
        return Globe;
      case 'amex-scrapper':
        return Activity;
      case 'gateway':
        return Zap;
      case 'gates':
        return Cpu;
      case 'marketplace':
        return ShoppingCart;
      case 'community':
        return MessageSquare;
      case 'orders':
        return FileText;
      case 'logs':
        return Terminal;
      case 'payments-stripe':
      case 'payments-paypal':
      case 'payments-amazon':
        return CreditCard;
      case 'faqs':
      default:
        return Terminal;
    }
  }, [module]);

  const Icon = icon;
  const isGate = typeof module === 'string' && module.startsWith('gate:');
  const isPayments = typeof module === 'string' && module.startsWith('payments-');
  const showRunControls =
    !isGate &&
    !isPayments &&
    (module === '3d-checker' || module === 'cookie-gen' || module === 'amex-scrapper' || module === 'gateway');

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-3xl font-black tracking-tighter uppercase flex items-center gap-3">
            <Icon size={28} className="text-hacking-green" />
            {title}
          </h2>
          <p className="text-gray-500 font-mono text-[10px] uppercase tracking-[0.25em]">{subtitle}</p>
        </div>

        {showRunControls && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={start} disabled={running} className="btn-primary px-6 uppercase tracking-widest text-[10px] font-black disabled:opacity-50" title="Start">
              Start
            </button>
            <button
              type="button"
              onClick={stop}
              disabled={!running}
              className="px-6 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 uppercase tracking-widest text-[10px] font-black disabled:opacity-50"
              title="Stop"
            >
              Stop
            </button>
          </div>
        )}
      </div>

      {module === 'faqs' && <Faqs />}
      {module === 'community' && (
        <CommunityChat
          profile={profile}
          userId={user?.id ?? null}
          channels={channels}
          activeChannelId={activeChannelId}
          onSelectChannel={setActiveChannelId}
          messages={channelMessages}
          draft={chatDraft}
          onDraftChange={setChatDraft}
          onSend={async (mediaUrl?: string) => {
            if (!user?.id) return;
            const channel = channels.find((c) => c.id === activeChannelId) || null;
            const text = chatDraft.trim();
            if (!text && !mediaUrl) return;
            const role = profile?.role || 'USER';
            const isStaff = role === 'ADMIN' || role === 'MODERATOR';
            const isActiveSub = profile?.subscription_status === 'PREMIUM' || profile?.subscription_status === 'LIFETIME';
            const canWrite =
              isStaff ||
              channel?.write_policy === 'ALL' ||
              (channel?.write_policy === 'ACTIVE_ONLY' && isActiveSub) ||
              (channel?.write_policy === 'MOD_ONLY' && isStaff);
            if (!canWrite) return;
            const msg: any = {
              id: genId('gmsg'),
              channel_id: activeChannelId,
              sender_id: user.id,
              sender_username: profile?.username || 'OPERATOR',
              message: text || (mediaUrl ? 'Shared a file' : ''),
              media_url: mediaUrl,
              created_at: nowIso(),
            };
            const r: any = await supabase.from('group_messages').insert([msg]);
            if (!r.error) {
              setChatDraft('');
              setChannelMessages((prev) => [...prev, msg]);
              await supabase.from('group_channels').update({ updated_at: nowIso() }).eq('id', activeChannelId);
            }
          }}
        />
      )}
      {module === 'marketplace' && <Marketplace plans={plans} invoices={invoices} profile={profile} onPurchase={async (plan) => {
        if (!user?.id) return;
        const invoice: Invoice = {
          id: genId('inv'),
          user_id: user.id,
          amount_usdt: Number(plan.price_usdt || 0),
          status: 'PENDING',
          created_at: nowIso(),
          paid_at: null,
          updated_at: nowIso(),
        };
        const r: any = await supabase.from('invoices').insert([invoice]);
        if (!r.error) {
          setInvoices((prev) => [invoice, ...prev]);
          await appendLog('INF', `INVOICE_CREATED: ${invoice.id} PLAN=${plan.name} AMOUNT=${invoice.amount_usdt}`);
        }
      }} />}
      {isPayments && <Payments module={module} profile={profile} logs={logs} appendLog={appendLog} />}
      {module === 'invoices' && <Invoices invoices={invoices} profiles={profiles} isAdmin={isAdmin} />}
      {module === 'orders' && <OrdersHistory invoices={invoices} profiles={profiles} isAdmin={isAdmin} />}
      {module === 'logs' && <LogsViewer logs={auditLogs} profiles={profiles} isAdmin={isAdmin} />}
      {module === 'gates' && <Gates gates={gates} />}
      {isGate && <GateRunner gate={gate} gates={gates} moduleKey={module} logs={logs} appendLog={appendLog} />}
      {showRunControls && <ToolWorkspace module={module} running={running} />}

      {showRunControls && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card-hacking lg:col-span-2 border-hacking-green/10">
            <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
              <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
                <Terminal size={14} className="text-hacking-green" />
                System_Console
              </h3>
              <div className="text-[10px] font-mono text-gray-600 uppercase tracking-widest">{running ? 'RUNNING' : 'IDLE'}</div>
            </div>

            <div className="space-y-2 font-mono text-[10px]">
              {logs.length === 0 ? (
                <div className="p-3 rounded-lg bg-dark-lighter/30 border border-dark-border text-gray-500 uppercase tracking-widest">No logs yet</div>
              ) : (
                logs.slice(0, 40).map((l) => (
                  <div key={l.id} className="flex items-start gap-2 text-gray-500">
                    <span className={l.level === 'OK' ? 'text-hacking-green' : l.level === 'WRN' ? 'text-yellow-500' : l.level === 'ERR' ? 'text-red-400' : 'text-blue-400'}>
                      [{l.level}]
                    </span>
                    <span className="uppercase tracking-tighter">{l.message}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-6">
            <QuickStats profile={profile} />
            <ModuleHints module={module} />
          </div>
        </div>
      )}
    </div>
  );
};

const QuickStats = ({ profile }: { profile: Profile | null }) => (
  <div className="card-hacking border-hacking-green/10">
    <h3 className="font-black text-[10px] mb-4 flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-3">
      <Activity size={14} className="text-hacking-green" /> Operator_Stats
    </h3>
    <div className="grid grid-cols-2 gap-3">
      <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
        <div className="text-[9px] text-gray-500 font-mono uppercase tracking-widest">Plan</div>
        <div className="text-xs font-black uppercase tracking-widest text-white mt-1">{profile?.subscription_status || 'FREE'}</div>
      </div>
      <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
        <div className="text-[9px] text-gray-500 font-mono uppercase tracking-widest">Role</div>
        <div className="text-xs font-black uppercase tracking-widest text-hacking-green mt-1">{profile?.role || 'USER'}</div>
      </div>
      <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
        <div className="text-[9px] text-gray-500 font-mono uppercase tracking-widest">USDT</div>
        <div className="text-xs font-black uppercase tracking-widest text-white mt-1">${Number(profile?.balance || 0).toFixed(2)}</div>
      </div>
      <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
        <div className="text-[9px] text-gray-500 font-mono uppercase tracking-widest">Credits</div>
        <div className="text-xs font-black uppercase tracking-widest text-white mt-1">{Number(profile?.credits || 0).toLocaleString()}</div>
      </div>
    </div>
  </div>
);

const ModuleHints = ({ module }: { module: string }) => {
  const hints = useMemo(() => {
    switch (module) {
      case '3d-checker':
        return ['Run controlled validations', 'Review console output', 'Keep a clean queue'];
      case 'cookie-gen':
        return ['Generate workspace artifacts', 'Store outputs securely', 'Avoid leaking secrets'];
      case 'amex-scrapper':
        return ['Use safe extraction', 'Prefer allowlists', 'Keep audit logs'];
      case 'gateway':
        return ['Detect patterns', 'Export reports', 'Share with admins'];
      default:
        return ['Use the module controls', 'Track logs in console', 'Contact support for issues'];
    }
  }, [module]);

  return (
    <div className="card-hacking border-hacking-green/10">
      <h3 className="font-black text-[10px] mb-4 flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-3">
        <CircleCheck size={14} className="text-hacking-green" /> Module_Hints
      </h3>
      <div className="space-y-2">
        {hints.map((h, i) => (
          <div key={i} className="text-[10px] text-gray-400 font-mono flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-hacking-green rounded-full shadow-[0_0_6px_rgba(0,255,65,0.5)]" />
            {h}
          </div>
        ))}
      </div>
    </div>
  );
};

const ToolWorkspace = ({ module, running }: { module: string; running: boolean }) => {
  const [inputA, setInputA] = useState('');
  const [inputB, setInputB] = useState('');
  const [output, setOutput] = useState('');

  const title = useMemo(() => {
    switch (module) {
      case '3d-checker':
        return 'Validation_Workspace';
      case 'cookie-gen':
        return 'Cookie_Workspace';
      case 'amex-scrapper':
        return 'Extraction_Workspace';
      case 'gateway':
        return 'Gateway_Workspace';
      default:
        return 'Workspace';
    }
  }, [module]);

  const handleAction = async (action: string) => {
    if (!running) return;
    setOutput('Processing with edge network...');
    
    try {
      const isLocalMock = Boolean((supabase as any).__internal);
      if (isLocalMock) {
        // Fallback para modo local
        setTimeout(() => {
          if (module === 'cookie-gen') {
            const cookies = Array.from({ length: 5 }, () => `session_id=${Math.random().toString(36).slice(2)}; _csrf=${Math.random().toString(36).slice(2)};`).join('\n');
            setOutput(`Generated Cookies:\n${cookies}`);
          } else if (module === '3d-checker') {
            setOutput(`Validation complete for ${inputA.split('\n').length} items.\nStatus: APPROVED\nRisk: LOW`);
          } else if (module === 'amex-scrapper') {
            setOutput(`Extracted 12 records from target.\nFormat: JSON\nStatus: OK`);
          } else {
            setOutput(`Action ${action} executed successfully on module ${module}.\nInput A length: ${inputA.length}\nInput B length: ${inputB.length}`);
          }
        }, 1500);
      } else {
        const { data, error } = await supabase.functions.invoke('tool-runner', {
          body: { action, inputA, inputB, module }
        });
        
        if (error) throw error;
        setOutput(data.output || 'No output returned');
      }
    } catch (err: any) {
      console.error(err);
      setOutput(`Error executing module: ${err.message}`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="card-hacking border-hacking-green/10 lg:col-span-2">
        <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
          <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
            <ShieldCheck size={14} className="text-hacking-green" /> {title}
          </h3>
          <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">{running ? 'ACTIVE' : 'READY'}</div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-300">Input_A</div>
            <textarea value={inputA} onChange={(e) => setInputA(e.target.value)} className="w-full bg-dark-lighter border border-dark-border rounded-lg px-4 py-3 text-[10px] font-mono outline-none focus:border-hacking-green min-h-28" placeholder={module === 'cookie-gen' ? "Enter URL (e.g. example.com)" : "Paste data..."} />
          </div>
          <div className="space-y-2">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-300">Input_B</div>
            <textarea value={inputB} onChange={(e) => setInputB(e.target.value)} className="w-full bg-dark-lighter border border-dark-border rounded-lg px-4 py-3 text-[10px] font-mono outline-none focus:border-hacking-green min-h-28" placeholder="Paste data..." />
          </div>
        </div>

        <div className="mt-4 p-4 rounded-xl border border-dark-border bg-dark-lighter/30">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300">Output_Buffer</div>
              <div className="text-[9px] text-gray-500 font-mono uppercase tracking-widest mt-1">Local workspace (session)</div>
            </div>
            <button
              type="button"
              className="px-4 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 uppercase tracking-widest text-[10px] font-black"
              title="Copy output"
              onClick={() => navigator.clipboard.writeText(output || [inputA.trim(), inputB.trim()].filter(Boolean).join('\n'))}
            >
              Copy
            </button>
          </div>
          <pre className="mt-3 text-[10px] font-mono text-gray-400 whitespace-pre-wrap break-words">{output || [inputA.trim(), inputB.trim()].filter(Boolean).join('\n') || '—'}</pre>
        </div>
      </div>

      <div className="card-hacking border-hacking-green/10">
        <h3 className="font-black text-[10px] mb-4 flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-3">
          <Cpu size={14} className="text-hacking-green" /> Tools
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Generate', icon: Zap },
            { label: 'Validate', icon: ShieldCheck },
            { label: 'Report', icon: FileText },
            { label: 'Export', icon: Globe },
          ].map((t) => (
            <motion.button
              key={t.label}
              type="button"
              onClick={() => handleAction(t.label)}
              whileHover={{ y: -2 }}
              className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 hover:bg-white/5 transition-colors flex flex-col items-center gap-2"
              title={t.label}
            >
              <t.icon size={18} className="text-hacking-green" />
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-200">{t.label}</span>
            </motion.button>
          ))}
        </div>

        <div className="mt-4 p-4 rounded-xl border border-dark-border bg-dark-lighter/30">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-300">Health</div>
          <div className="mt-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-gray-500">
            <span>Queue</span>
            <span className="text-white">{Math.floor(Math.random() * 4)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-gray-500">
            <span>Latency</span>
            <span className="text-white">{20 + Math.floor(Math.random() * 20)}ms</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-gray-500">
            <span>Status</span>
            <span className={running ? 'text-hacking-green font-black' : 'text-gray-400 font-black'}>{running ? 'ACTIVE' : 'IDLE'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const Invoices = ({ invoices, profiles, isAdmin }: { invoices: Invoice[]; profiles: Profile[]; isAdmin: boolean }) => {
  const profileById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  return (
    <div className="card-hacking border-hacking-green/10">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
          <FileText size={14} className="text-hacking-green" /> Invoice_Log
        </h3>
        <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">{isAdmin ? 'ADMIN_VIEW' : 'USER_VIEW'}</div>
      </div>

      <div className="overflow-x-auto border border-dark-border rounded-xl">
        <table className="min-w-[800px] w-full text-[10px] font-mono">
          <thead className="bg-dark-lighter/60">
            <tr className="text-gray-500 uppercase tracking-widest">
              <th className="text-left p-3">ID</th>
              <th className="text-left p-3">User</th>
              <th className="text-right p-3">Amount</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Created</th>
            </tr>
          </thead>
          <tbody>
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-gray-500 uppercase tracking-widest">
                  No invoices found
                </td>
              </tr>
            ) : (
              invoices.map((i) => (
                <tr key={i.id} className="border-t border-dark-border">
                  <td className="p-3 text-gray-300">{i.id}</td>
                  <td className="p-3 text-white font-bold uppercase tracking-widest">{profileById.get(i.user_id)?.username || i.user_id}</td>
                  <td className="p-3 text-right text-hacking-green font-bold">${Number(i.amount_usdt || 0).toFixed(2)}</td>
                  <td className="p-3">
                    <span className={i.status === 'PAID' ? 'text-hacking-green font-black' : i.status === 'PENDING' ? 'text-yellow-500 font-black' : 'text-red-400 font-black'}>
                      {i.status}
                    </span>
                  </td>
                  <td className="p-3 text-gray-500">{new Date(i.created_at).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const Gates = ({ gates }: { gates: Array<{ id: string; name: string; status: string; updated_at: string }> }) => (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <div className="card-hacking border-hacking-green/10 lg:col-span-2">
      <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
        <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
          <Cpu size={14} className="text-hacking-green" /> Gate_Status
        </h3>
        <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">LIVE_MATRIX</div>
      </div>
      <div className="space-y-3">
        {gates.length === 0 ? (
          <div className="p-3 rounded-lg bg-dark-lighter/30 border border-dark-border text-gray-500 uppercase tracking-widest">No gates configured</div>
        ) : (
          gates.map((g) => (
            <div key={g.id} className="p-4 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-black uppercase tracking-widest truncate">{g.name}</div>
                <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-1">Updated: {new Date(g.updated_at).toLocaleString()}</div>
              </div>
              <div className={g.status === 'ONLINE' ? 'flex items-center gap-2 text-hacking-green font-black uppercase tracking-widest text-[10px]' : 'flex items-center gap-2 text-red-400 font-black uppercase tracking-widest text-[10px]'}>
                {g.status === 'ONLINE' ? <CircleCheck size={16} /> : <CircleX size={16} />}
                {g.status}
              </div>
            </div>
          ))
        )}
      </div>
    </div>

    <div className="card-hacking border-hacking-green/10">
      <h3 className="font-black text-[10px] mb-4 flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-3">
        <Terminal size={14} className="text-hacking-green" /> Notes
      </h3>
      <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest leading-relaxed">
        Status reflects availability signals from the system registry. For configuration changes, contact an admin.
      </div>
    </div>
  </div>
);

const Marketplace = ({
  plans,
  invoices,
  profile,
  onPurchase,
}: {
  plans: Plan[];
  invoices: Invoice[];
  profile: Profile | null;
  onPurchase: (plan: Plan) => Promise<void>;
}) => {
  return (
    <div className="space-y-6">
      <div className="card-hacking border-hacking-green/10 bg-gradient-to-br from-dark-lighter/60 to-dark-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] text-gray-500 font-mono uppercase tracking-[0.25em]">Products</div>
            <div className="text-xl font-black uppercase tracking-widest mt-1">Marketplace</div>
            <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-2">
              Wallet: <span className="text-hacking-green font-black">${Number(profile?.balance || 0).toFixed(2)}</span> • Credits:{' '}
              <span className="text-white font-black">{Number(profile?.credits || 0).toLocaleString()}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3 py-2 rounded-xl bg-hacking-green/10 border border-hacking-green/20 text-[10px] font-black uppercase tracking-widest text-hacking-green">
              Wallet: ${Number(profile?.balance || 0).toFixed(2)}
            </div>
            <div className="px-3 py-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[10px] font-black uppercase tracking-widest text-blue-300">
              Credits: {Number(profile?.credits || 0).toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plans.map((p) => (
          <motion.div
            key={p.id}
            whileHover={{ y: -4 }}
            className="card-hacking border-hacking-green/10 bg-dark-lighter/30 overflow-hidden relative"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-hacking-green/10 blur-3xl rounded-full -translate-y-10 translate-x-10" />
            <div className="relative z-10 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] text-gray-500 font-mono uppercase tracking-[0.25em]">Plan</div>
                  <div className="text-lg font-black uppercase tracking-widest truncate">{p.name}</div>
                </div>
                <div className={p.is_active ? 'px-2 py-1 rounded-lg bg-hacking-green/10 border border-hacking-green/20 text-hacking-green text-[9px] font-black uppercase tracking-widest' : 'px-2 py-1 rounded-lg bg-white/5 border border-dark-border text-gray-400 text-[9px] font-black uppercase tracking-widest'}>
                  {p.is_active ? 'Active' : 'Disabled'}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-dark-border bg-dark/50">
                <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest">Price</div>
                <div className="text-3xl font-black tracking-tighter mt-1">
                  ${p.price_usdt}
                  <span className="text-[10px] text-gray-500 font-mono uppercase tracking-widest ml-2">USDT</span>
                </div>
                <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-2">
                  Duration: <span className="text-white font-black">{p.duration_days ? `${p.duration_days} days` : 'Lifetime'}</span>
                </div>
              </div>

              <div className="space-y-2">
                {(p.features || []).slice(0, 6).map((f, i) => (
                  <div key={i} className="text-[10px] text-gray-400 font-mono flex items-center gap-2 uppercase tracking-widest">
                    <span className="w-1.5 h-1.5 bg-hacking-green rounded-full shadow-[0_0_6px_rgba(0,255,65,0.5)]" />
                    <span className="truncate">{f}</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="btn-primary w-full flex items-center justify-center gap-2 uppercase tracking-widest text-[10px] font-black disabled:opacity-50"
                onClick={() => onPurchase(p)}
                disabled={!p.is_active}
                title="Create invoice"
              >
                <ShoppingCart size={14} />
                Purchase
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="card-hacking border-hacking-green/10">
        <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
          <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
            <FileText size={14} className="text-hacking-green" /> Recent_Invoices
          </h3>
          <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">{invoices.length} records</div>
        </div>

        <div className="overflow-x-auto border border-dark-border rounded-xl">
          <table className="min-w-[760px] w-full text-[10px] font-mono">
            <thead className="bg-dark-lighter/60">
              <tr className="text-gray-500 uppercase tracking-widest">
                <th className="text-left p-3">Invoice</th>
                <th className="text-right p-3">Amount</th>
                <th className="text-left p-3">Status</th>
                <th className="text-left p-3">Created</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-gray-500 uppercase tracking-widest">
                    No invoices yet
                  </td>
                </tr>
              ) : (
                invoices.slice(0, 10).map((i) => (
                  <tr key={i.id} className="border-t border-dark-border">
                    <td className="p-3 text-white font-bold">{i.id}</td>
                    <td className="p-3 text-right text-hacking-green font-bold">${Number(i.amount_usdt || 0).toFixed(2)}</td>
                    <td className="p-3">
                      <span className={i.status === 'PAID' ? 'text-hacking-green font-black' : i.status === 'PENDING' ? 'text-yellow-500 font-black' : 'text-red-400 font-black'}>
                        {i.status}
                      </span>
                    </td>
                    <td className="p-3 text-gray-500">{new Date(i.created_at).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const Payments = ({
  module,
  profile,
  logs,
  appendLog,
}: {
  module: string;
  profile: Profile | null;
  logs: Array<{ id: string; level: string; message: string; created_at: string }>;
  appendLog: (level: string, message: string) => Promise<void>;
}) => {
  const name = module === 'payments-stripe' ? 'Stripe' : module === 'payments-paypal' ? 'PayPal' : 'Amazon';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card-hacking border-hacking-green/10">
          <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2 border-b border-dark-border pb-3 mb-4">
            <CreditCard size={14} className="text-hacking-green" /> {name}_Status
          </h3>
          <div className="space-y-3 text-[10px] font-mono uppercase tracking-widest">
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span className="text-gray-500">Environment</span>
              <span className="text-white font-black">SANDBOX</span>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span className="text-gray-500">Webhooks</span>
              <span className="text-hacking-green font-black">READY</span>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span className="text-gray-500">Operator</span>
              <span className="text-white font-black">{profile?.username || 'GUEST'}</span>
            </div>
          </div>
        </div>

        <div className="card-hacking border-hacking-green/10 lg:col-span-2">
          <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
            <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
              <Terminal size={14} className="text-hacking-green" /> Integration_Console
            </h3>
            <button
              type="button"
              className="px-4 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 uppercase tracking-widest text-[10px] font-black"
              onClick={() => appendLog('INF', `${name.toUpperCase()}_PING: OK`)}
              title="Ping"
            >
              Ping
            </button>
          </div>

          <div className="space-y-2 font-mono text-[10px]">
            {logs.length === 0 ? (
              <div className="p-3 rounded-lg bg-dark-lighter/30 border border-dark-border text-gray-500 uppercase tracking-widest">No events yet</div>
            ) : (
              logs.slice(0, 12).map((l) => (
                <div key={l.id} className="flex items-start gap-2 text-gray-500">
                  <span className={l.level === 'OK' ? 'text-hacking-green' : l.level === 'WRN' ? 'text-yellow-500' : l.level === 'ERR' ? 'text-red-400' : 'text-blue-400'}>
                    [{l.level}]
                  </span>
                  <span className="uppercase tracking-tighter">{l.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const GateRunner = ({
  gate,
  gates,
  moduleKey,
  logs,
  appendLog,
}: {
  gate: any;
  gates: Array<{ id: string; name: string; status: string; updated_at: string; group?: string; provider?: string }>;
  moduleKey: string;
  logs: Array<{ id: string; level: string; message: string; created_at: string }>;
  appendLog: (level: string, message: string) => Promise<void>;
}) => {
  const gateId = useMemo(() => String(moduleKey).slice('gate:'.length), [moduleKey]);
  const [input, setInput] = useState('');
  const [items, setItems] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [running, setRunning] = useState(false);
  const [live, setLive] = useState(0);
  const [dead, setDead] = useState(0);
  const [unknown, setUnknown] = useState(0);
  const [results, setResults] = useState<Array<{ value: string; status: 'LIVE' | 'DEAD' | 'UNKNOWN' }>>([]);

  const gateInfo = gate || gates.find((g) => g.id === gateId) || { id: gateId, name: gateId, status: 'UNKNOWN' };
  const total = items.length;
  const checked = cursor;
  const progress = total ? Math.min(100, Math.round((checked / total) * 100)) : 0;

  useEffect(() => {
    if (!running || cursor >= items.length) {
      if (running && cursor >= items.length) {
        setRunning(false);
        appendLog('OK', `JOB_COMPLETE: checked=${checked} live=${live} dead=${dead} unknown=${unknown}`);
      }
      return;
    }

    let active = true;

    const processBatch = async () => {
      const batchSize = 5;
      const batch = items.slice(cursor, cursor + batchSize);
      if (batch.length === 0) return;

      const isLocalMock = Boolean((supabase as any).__internal);
      if (isLocalMock) {
        // Fallback local
        const nextResults = batch.map(value => {
          const sum = Array.from(value).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
          const m = sum % 3;
          const status = m === 0 ? 'LIVE' : m === 1 ? 'DEAD' : 'UNKNOWN';
          return { value, status: status as 'LIVE' | 'DEAD' | 'UNKNOWN' };
        });

        if (!active) return;

        setResults(prev => [...nextResults, ...prev].slice(0, 50));
          let addedLive = 0, addedDead = 0, addedUnknown = 0;
          nextResults.forEach((r: any) => {
            if (r.status === 'LIVE') addedLive++;
            if (r.status === 'DEAD') addedDead++;
            if (r.status === 'UNKNOWN') addedUnknown++;
          });

        setLive(n => n + addedLive);
        setDead(n => n + addedDead);
        setUnknown(n => n + addedUnknown);
        setCursor(c => c + batch.length);

        if ((cursor + batch.length) % 10 === 0 || cursor + batch.length >= items.length) {
          appendLog('INF', `PROGRESS: ${cursor + batch.length}/${items.length}`);
        }
      } else {
        // Edge function
        try {
          const { data, error } = await supabase.functions.invoke('tool-runner', {
            body: { action: 'gate-run', inputA: batch.join('\n'), module: moduleKey }
          });
          if (!active) return;

          if (error) throw error;
          const outputLines = data.output.split('\n').filter((l: string) => l.startsWith('['));
          const nextResults = outputLines.map((line: string) => {
            const isLive = line.startsWith('[LIVE]');
            const isDead = line.startsWith('[DEAD]');
            return {
              value: line,
              status: (isLive ? 'LIVE' : isDead ? 'DEAD' : 'UNKNOWN') as 'LIVE' | 'DEAD' | 'UNKNOWN'
            };
          });

          setResults(prev => [...nextResults, ...prev].slice(0, 50));
          let addedLive = 0, addedDead = 0, addedUnknown = 0;
          nextResults.forEach((r: any) => {
            if (r.status === 'LIVE') addedLive++;
            if (r.status === 'DEAD') addedDead++;
            if (r.status === 'UNKNOWN') addedUnknown++;
          });

          setLive(n => n + addedLive);
          setDead(n => n + addedDead);
          setUnknown(n => n + addedUnknown);
          setCursor(c => c + batch.length);

          if ((cursor + batch.length) % 10 === 0 || cursor + batch.length >= items.length) {
            appendLog('INF', `PROGRESS: ${cursor + batch.length}/${items.length}`);
          }
        } catch (err: any) {
          console.error(err);
          if (!active) return;
          setRunning(false);
          appendLog('ERR', `JOB_FAILED: ${err.message}`);
        }
      }
    };

    const t = setTimeout(processBatch, 1000);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [running, cursor, items, moduleKey]);

  const start = async () => {
    const list = input
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
    setItems(list);
    setCursor(0);
    setLive(0);
    setDead(0);
    setUnknown(0);
    setResults([]);
    setRunning(true);
    await appendLog('INF', `JOB_START: gate=${gateInfo.name} total=${list.length}`);
  };

  const pause = async () => {
    setRunning(false);
    await appendLog('WRN', `JOB_PAUSE: gate=${gateInfo.name} checked=${checked}`);
  };

  const generate = async () => {
    const sample = Array.from({ length: 24 }).map((_, i) => `PAYLOAD_${String(i + 1).padStart(2, '0')}_${Math.random().toString(36).slice(2, 10)}`);
    setInput(sample.join('\n'));
    await appendLog('INF', `GENERATE_SAMPLE: ${sample.length} payloads`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="card-hacking border-hacking-green/10 lg:col-span-2">
        <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="text-xs font-black uppercase tracking-widest truncate">{gateInfo.name}</div>
            <div className={gateInfo.status === 'ONLINE' ? 'text-hacking-green text-[10px] font-black uppercase tracking-widest' : 'text-gray-500 text-[10px] font-black uppercase tracking-widest'}>
              {gateInfo.status}
            </div>
          </div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">{gateInfo.provider || 'LOCAL'}</div>
        </div>

        <div className="space-y-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Put your test payloads here..."
            className="w-full bg-dark-lighter border border-dark-border rounded-lg px-4 py-3 text-[10px] font-mono outline-none focus:border-hacking-green min-h-64"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={start}
              className="btn-primary px-6 flex items-center gap-2 uppercase tracking-widest text-[10px] font-black disabled:opacity-50"
              disabled={running || input.trim().length === 0}
              title="Start"
            >
              <Play size={14} />
              Start
            </button>
            <button
              type="button"
              onClick={pause}
              className="px-6 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 uppercase tracking-widest text-[10px] font-black disabled:opacity-50 flex items-center gap-2"
              disabled={!running}
              title="Pause"
            >
              <Pause size={14} />
              Pause
            </button>
            <button
              type="button"
              onClick={generate}
              className="px-6 py-2 rounded-lg bg-white/5 border border-dark-border text-gray-300 hover:text-white hover:bg-white/10 uppercase tracking-widest text-[10px] font-black flex items-center gap-2"
              title="Generate sample payloads"
            >
              <Wand2 size={14} />
              Generate
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
              <div className="text-[9px] text-gray-500 font-mono uppercase tracking-widest">Live</div>
              <div className="text-xl font-black text-hacking-green mt-1">{live}</div>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
              <div className="text-[9px] text-gray-500 font-mono uppercase tracking-widest">Dead</div>
              <div className="text-xl font-black text-red-400 mt-1">{dead}</div>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
              <div className="text-[9px] text-gray-500 font-mono uppercase tracking-widest">Unknown</div>
              <div className="text-xl font-black text-gray-200 mt-1">{unknown}</div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-dark-border bg-dark-lighter/30">
            <div className="flex items-center justify-between gap-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-300">Recent_Results</div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">
                {checked}/{total} ({progress}%)
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {results.length === 0 ? (
                <div className="text-[10px] font-mono uppercase tracking-widest text-gray-500">No results yet</div>
              ) : (
                results.slice(0, 12).map((r, i) => (
                  <div key={i} className="flex items-center justify-between gap-3 text-[10px] font-mono">
                    <div className="text-gray-400 truncate flex-1">{r.value}</div>
                    <div className={r.status === 'LIVE' ? 'text-hacking-green font-black uppercase tracking-widest' : r.status === 'DEAD' ? 'text-red-400 font-black uppercase tracking-widest' : 'text-yellow-500 font-black uppercase tracking-widest'}>
                      {r.status}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="card-hacking border-hacking-green/10">
          <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2 border-b border-dark-border pb-3 mb-4">
            <Activity size={14} className="text-hacking-green" /> Job_Metrics
          </h3>
          <div className="flex items-center justify-center py-2">
            <div className="w-44 h-44 rounded-full border border-dark-border bg-dark-lighter/30 flex items-center justify-center">
              <div className="relative w-40 h-40">
                <svg viewBox="0 0 120 120" className="w-full h-full">
                  <circle cx="60" cy="60" r="48" stroke="rgba(255,255,255,0.08)" strokeWidth="10" fill="transparent" />
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    stroke="rgba(0,255,65,0.75)"
                    strokeWidth="10"
                    fill="transparent"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 48}
                    strokeDashoffset={(2 * Math.PI * 48) * (1 - progress / 100)}
                    transform="rotate(-90 60 60)"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center rounded-full">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-gray-500">Status</div>
                  <div className="text-lg font-black uppercase tracking-widest text-white mt-1">{running ? 'RUNNING' : 'IDLE'}</div>
                  <div className="text-xs font-black text-hacking-green mt-2">{progress}%</div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2 text-[10px] font-mono uppercase tracking-widest">
            <div className="flex items-center justify-between text-gray-500">
              <span>Total</span>
              <span className="text-white font-black">{total}</span>
            </div>
            <div className="flex items-center justify-between text-gray-500">
              <span>Checked</span>
              <span className="text-white font-black">{checked}</span>
            </div>
            <div className="flex items-center justify-between text-gray-500">
              <span>On Queue</span>
              <span className="text-white font-black">{Math.max(0, total - checked)}</span>
            </div>
          </div>
        </div>

        <div className="card-hacking border-hacking-green/10">
          <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
            <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
              <Terminal size={14} className="text-hacking-green" /> Console
            </h3>
            <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">{new Date().toLocaleTimeString()}</div>
          </div>
          <div className="space-y-2 font-mono text-[10px]">
            {logs.length === 0 ? (
              <div className="p-3 rounded-lg bg-dark-lighter/30 border border-dark-border text-gray-500 uppercase tracking-widest">No logs yet</div>
            ) : (
              logs.slice(0, 16).map((l) => (
                <div key={l.id} className="flex items-start gap-2 text-gray-500">
                  <span className={l.level === 'OK' ? 'text-hacking-green' : l.level === 'WRN' ? 'text-yellow-500' : l.level === 'ERR' ? 'text-red-400' : 'text-blue-400'}>
                    [{l.level}]
                  </span>
                  <span className="uppercase tracking-tighter">{l.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const CommunityChat = ({
  profile,
  userId,
  channels,
  activeChannelId,
  onSelectChannel,
  messages,
  draft,
  onDraftChange,
  onSend,
}: {
  profile: Profile | null;
  userId: string | null;
  channels: GroupChannel[];
  activeChannelId: string;
  onSelectChannel: (id: string) => void;
  messages: GroupMessage[];
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: (mediaUrl?: string) => Promise<void>;
}) => {
  const role = profile?.role || 'USER';
  const isStaff = role === 'ADMIN' || role === 'MODERATOR';
  const isActiveSub = profile?.subscription_status === 'PREMIUM' || profile?.subscription_status === 'LIFETIME';
  const activeChannel = channels.find((c) => c.id === activeChannelId) || null;

  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canWrite =
    isStaff ||
    activeChannel?.write_policy === 'ALL' ||
    (activeChannel?.write_policy === 'ACTIVE_ONLY' && isActiveSub) ||
    (activeChannel?.write_policy === 'MOD_ONLY' && isStaff);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId || !activeChannelId) return;

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${userId}_${Date.now()}.${fileExt}`;
      const filePath = `community/${activeChannelId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('chat_media')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('chat_media')
        .getPublicUrl(filePath);

      await onSend(publicUrl);
    } catch (err) {
      console.error('Error uploading file:', err);
      alert('Failed to upload file. Please ensure storage is configured properly.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const lockReason =
    activeChannel?.write_policy === 'MOD_ONLY'
      ? 'Chat is locked. Only administrators and moderators can send messages.'
      : 'Chat is locked. Only members with active subscription can send messages.';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="card-hacking border-hacking-green/10">
        <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
          <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
            <Hash size={14} className="text-hacking-green" /> Channels
          </h3>
          <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">{channels.length}</div>
        </div>

        <div className="space-y-2">
          {channels.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectChannel(c.id)}
              className={
                c.id === activeChannelId
                  ? 'w-full text-left p-3 rounded-xl bg-hacking-green/10 border border-hacking-green/30'
                  : 'w-full text-left p-3 rounded-xl bg-dark-lighter/30 border border-dark-border hover:bg-white/5 transition-colors'
              }
              title={c.description}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-[10px] font-black uppercase tracking-widest text-white truncate">{c.name}</div>
                <div className={c.write_policy === 'MOD_ONLY' ? 'text-yellow-500 text-[9px] font-black uppercase tracking-widest' : 'text-hacking-green text-[9px] font-black uppercase tracking-widest'}>
                  {c.write_policy === 'MOD_ONLY' ? 'STAFF' : c.write_policy === 'ACTIVE_ONLY' ? 'ACTIVE' : 'OPEN'}
                </div>
              </div>
              <div className="text-[9px] text-gray-500 font-mono mt-1 uppercase tracking-widest truncate">{c.description}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="card-hacking border-hacking-green/10 lg:col-span-2 flex flex-col min-h-[560px]">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-dark-border">
          <div className="min-w-0">
            <div className="text-xs font-black uppercase tracking-widest truncate">{activeChannel?.name || 'Community'}</div>
            <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-1 truncate">{activeChannel?.description || '—'}</div>
          </div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">{role}{isActiveSub ? ' • ACTIVE' : ''}</div>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {messages.length === 0 ? (
            <div className="p-4 rounded-xl border border-dark-border bg-dark-lighter/30 text-gray-500 uppercase tracking-widest text-[10px] font-mono">
              No messages yet
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={m.sender_id === userId ? 'flex justify-end' : 'flex justify-start'}>
                <div className={m.sender_id === userId ? 'max-w-[85%] p-3 rounded-xl bg-hacking-green/10 border border-hacking-green/20' : 'max-w-[85%] p-3 rounded-xl bg-dark-lighter border border-dark-border'}>
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <div className="text-[9px] font-black uppercase tracking-widest text-gray-400 truncate">{m.sender_username}</div>
                    <div className="text-[9px] font-mono uppercase tracking-widest text-gray-600">{new Date(m.created_at).toLocaleTimeString()}</div>
                  </div>
                  <div className="text-[10px] text-gray-200 font-mono leading-relaxed whitespace-pre-wrap">{m.message}</div>
                  {(m as any).media_url && (
                    <div className="mt-2">
                      {(m as any).media_url.match(/\.(jpeg|jpg|gif|png|webp)$/i) ? (
                        <img src={(m as any).media_url} alt="attachment" className="max-w-full rounded border border-dark-border" />
                      ) : (m as any).media_url.match(/\.(mp4|webm|ogg)$/i) ? (
                        <video src={(m as any).media_url} controls className="max-w-full rounded border border-dark-border" />
                      ) : (
                        <a href={(m as any).media_url} target="_blank" rel="noopener noreferrer" className="text-hacking-green underline break-all">
                          Download Attachment
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="pt-3 border-t border-dark-border relative">
          {!canWrite && (
            <div className="absolute inset-0 bg-dark/70 backdrop-blur-sm rounded-b-xl flex flex-col items-center justify-center gap-3 p-6">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-dark-border flex items-center justify-center text-gray-300">
                <Lock size={22} />
              </div>
              <div className="text-center">
                <div className="text-sm font-black uppercase tracking-widest text-white">Chat is Locked</div>
                <div className="mt-2 text-[10px] font-mono uppercase tracking-widest text-gray-500 max-w-sm">{lockReason}</div>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
              accept="image/*,video/*,.pdf,.doc,.docx"
              title="Attach file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={!canWrite || isUploading}
              className="p-2 rounded-lg bg-dark-lighter/30 border border-dark-border text-gray-400 hover:text-hacking-green hover:bg-white/5 transition-colors disabled:opacity-50"
              title="Attach File"
            >
              <Plus size={20} />
            </button>
            <input
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              placeholder="Type a message..."
              className="input-hacking flex-1 text-[10px]"
              disabled={!canWrite}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSend();
              }}
              title="Message"
            />
            <button
              type="button"
              onClick={() => onSend()}
              disabled={!canWrite || draft.trim().length === 0}
              className="btn-primary px-6 uppercase tracking-widest text-[10px] font-black disabled:opacity-50 flex items-center gap-2"
              title="Send"
            >
              <SendHorizontal size={14} />
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const OrdersHistory = ({ invoices, profiles, isAdmin }: { invoices: Invoice[]; profiles: Profile[]; isAdmin: boolean }) => {
  const profileById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  return (
    <div className="card-hacking border-hacking-green/10">
      <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
        <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
          <FileText size={14} className="text-hacking-green" /> Orders_History
        </h3>
        <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">{isAdmin ? 'ADMIN_VIEW' : 'USER_VIEW'}</div>
      </div>

      <div className="overflow-x-auto border border-dark-border rounded-xl">
        <table className="min-w-[900px] w-full text-[10px] font-mono">
          <thead className="bg-dark-lighter/60">
            <tr className="text-gray-500 uppercase tracking-widest">
              <th className="text-left p-3">Order</th>
              {isAdmin && <th className="text-left p-3">User</th>}
              <th className="text-right p-3">Amount</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Created</th>
            </tr>
          </thead>
          <tbody>
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 5 : 4} className="p-6 text-center text-gray-500 uppercase tracking-widest">
                  No orders yet
                </td>
              </tr>
            ) : (
              invoices.map((i) => (
                <tr key={i.id} className="border-t border-dark-border">
                  <td className="p-3 text-white font-bold">{i.id}</td>
                  {isAdmin && <td className="p-3 text-gray-300 font-bold uppercase tracking-widest">{profileById.get(i.user_id)?.username || i.user_id}</td>}
                  <td className="p-3 text-right text-hacking-green font-bold">${Number(i.amount_usdt || 0).toFixed(2)}</td>
                  <td className="p-3">
                    <span className={i.status === 'PAID' ? 'text-hacking-green font-black' : i.status === 'PENDING' ? 'text-yellow-500 font-black' : 'text-red-400 font-black'}>
                      {i.status}
                    </span>
                  </td>
                  <td className="p-3 text-gray-500">{new Date(i.created_at).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const LogsViewer = ({ logs, profiles, isAdmin }: { logs: ModuleLog[]; profiles: Profile[]; isAdmin: boolean }) => {
  const [query, setQuery] = useState('');
  const profileById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) => {
      const username = profileById.get(l.user_id)?.username || '';
      return (
        String(l.module).toLowerCase().includes(q) ||
        String(l.level).toLowerCase().includes(q) ||
        String(l.message).toLowerCase().includes(q) ||
        String(l.user_id).toLowerCase().includes(q) ||
        String(username).toLowerCase().includes(q)
      );
    });
  }, [logs, query, profileById]);

  return (
    <div className="card-hacking border-hacking-green/10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 border-b border-dark-border pb-3">
        <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
          <Terminal size={14} className="text-hacking-green" /> Process_Logs
        </h3>
        <div className="flex items-center gap-3">
          <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">{isAdmin ? 'ADMIN_VIEW' : 'USER_VIEW'}</div>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search logs..." className="input-hacking w-full md:w-72 text-[10px]" />
        </div>
      </div>

      <div className="overflow-x-auto border border-dark-border rounded-xl">
        <table className="min-w-[1100px] w-full text-[10px] font-mono">
          <thead className="bg-dark-lighter/60">
            <tr className="text-gray-500 uppercase tracking-widest">
              <th className="text-left p-3">Time</th>
              {isAdmin && <th className="text-left p-3">User</th>}
              <th className="text-left p-3">Module</th>
              <th className="text-left p-3">Level</th>
              <th className="text-left p-3">Message</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 5 : 4} className="p-6 text-center text-gray-500 uppercase tracking-widest">
                  No logs found
                </td>
              </tr>
            ) : (
              filtered.slice(0, 250).map((l) => (
                <tr key={l.id} className="border-t border-dark-border">
                  <td className="p-3 text-gray-500">{new Date(l.created_at).toLocaleString()}</td>
                  {isAdmin && <td className="p-3 text-white font-bold uppercase tracking-widest">{profileById.get(l.user_id)?.username || l.user_id}</td>}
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
    </div>
  );
};

const Faqs = () => (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <div className="card-hacking border-hacking-green/10 lg:col-span-2">
      <div className="flex items-center justify-between mb-4 border-b border-dark-border pb-3">
        <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2">
          <Terminal size={14} className="text-hacking-green" /> FAQs
        </h3>
        <div className="text-[10px] font-mono uppercase tracking-widest text-gray-600">Knowledge_Base</div>
      </div>

      <div className="space-y-3">
        {[
          { q: 'How do I recharge credits?', a: 'Open Wallet USDT → Top Up. After confirmation, credits are applied to your account.' },
          { q: 'Where do I contact support?', a: 'Use the live chat widget in the bottom-right corner. Admins can reply from the Admin panel.' },
          { q: 'Why does a module show no output?', a: 'Check the System Console logs for the module and ensure you have enough credits.' },
          { q: 'How do roles work?', a: 'Roles control access to admin features and restricted modules. Admins can update roles per user.' },
        ].map((x, i) => (
          <div key={i} className="p-4 rounded-xl border border-dark-border bg-dark-lighter/30">
            <div className="text-xs font-black uppercase tracking-widest text-white">{x.q}</div>
            <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-2 leading-relaxed">{x.a}</div>
          </div>
        ))}
      </div>
    </div>

    <div className="card-hacking border-hacking-green/10">
      <h3 className="font-black text-[10px] mb-4 flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-3">
        <CircleCheck size={14} className="text-hacking-green" /> Quick_Start
      </h3>
      <div className="space-y-3">
        {[
          { label: 'Login', value: 'Authenticate and open dashboard' },
          { label: 'Wallet', value: 'Top up USDT to receive credits' },
          { label: 'Tools', value: 'Use modules and review logs' },
          { label: 'Support', value: 'Chat directly with admins' },
        ].map((x, i) => (
          <div key={i} className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
            <div className="text-[10px] font-black uppercase tracking-widest text-white">{x.label}</div>
            <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest mt-1">{x.value}</div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export default Module;
