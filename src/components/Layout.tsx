import { useMemo, useState, useRef, useEffect, type ReactNode } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Receipt, 
  CreditCard, 
  ShieldCheck, 
  Shield,
  Cookie, 
  Search, 
  Zap, 
  Wallet, 
  Tag, 
  HelpCircle, 
  LogOut,
  Menu,
  X,
  Cpu,
  Plus,
  User,
  Settings,
  MessageSquare,
  ChevronDown,
  ShoppingCart,
  Activity,
  FileText,
  Terminal
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import BackgroundEffects from './BackgroundEffects';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../utils/supabase';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const SidebarItem = ({ 
  icon: Icon, 
  label, 
  to, 
  active, 
  collapsed,
  indent = 0,
  suffix
}: { 
  icon: any, 
  label: string, 
  to: string, 
  active: boolean,
  collapsed: boolean,
  indent?: number,
  suffix?: ReactNode
}) => (
  <Link 
    to={to}
    className={cn(
      "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-300 group relative",
      active 
        ? "bg-hacking-green/10 text-hacking-green border-r-2 border-hacking-green" 
        : "text-gray-400 hover:text-white hover:bg-white/5"
    )}
  >
    <div className={cn("flex items-center gap-3 min-w-0 flex-1", indent ? "pl-[18px]" : "")}>
      {Icon ? <Icon size={20} className={cn(active && "drop-shadow-[0_0_8px_rgba(0,255,65,0.5)]")} /> : <span className="w-5 h-5" />}
      {!collapsed && <span className="font-medium text-xs uppercase tracking-widest truncate">{label}</span>}
    </div>
    {!collapsed && suffix}
    {collapsed && (
      <div className="absolute left-full ml-2 px-2 py-1 bg-dark-card border border-dark-border rounded text-[10px] text-white opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 whitespace-nowrap uppercase tracking-tighter">
        {label}
      </div>
    )}
  </Link>
);

const SidebarGroup = ({
  icon: Icon,
  label,
  groupId,
  collapsed,
  expanded,
  onToggle,
  isActive,
  children,
}: {
  icon: any;
  label: string;
  groupId: string;
  collapsed: boolean;
  expanded: boolean;
  onToggle: (id: string) => void;
  isActive: boolean;
  children: ReactNode;
}) => (
  <div className="space-y-1">
    <button
      type="button"
      onClick={() => onToggle(groupId)}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-300 group relative",
        isActive ? "bg-white/5 text-white" : "text-gray-400 hover:text-white hover:bg-white/5"
      )}
      title={label}
    >
      <Icon size={20} className={cn(isActive && "text-hacking-green")} />
      {!collapsed && (
        <>
          <span className="font-medium text-xs uppercase tracking-widest truncate flex-1 text-left">{label}</span>
          <ChevronDown size={16} className={cn("transition-transform", expanded ? "rotate-0" : "-rotate-90")} />
        </>
      )}
      {collapsed && (
        <div className="absolute left-full ml-2 px-2 py-1 bg-dark-card border border-dark-border rounded text-[10px] text-white opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 whitespace-nowrap uppercase tracking-tighter">
          {label}
        </div>
      )}
    </button>
    {!collapsed && expanded && <div className="space-y-1">{children}</div>}
  </div>
);

const SupportChat = ({ userId, username }: { userId: string | null; username: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Array<{ id: string; sender: string; message: string; created_at: string; media_url?: string }>>([]);
  const [draft, setDraft] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId || !threadId) return;

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${userId}_${Date.now()}.${fileExt}`;
      const filePath = `support/${threadId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('chat_media')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('chat_media')
        .getPublicUrl(filePath);

      const msg = {
        id: `msg_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`,
        thread_id: threadId,
        sender: 'USER',
        sender_id: userId,
        message: `Attached file: ${file.name}`,
        media_url: publicUrl,
        created_at: new Date().toISOString(),
      };
      await supabase.from('support_messages').insert([msg]);
    } catch (err) {
      console.error('Error uploading file:', err);
      alert('Failed to upload file. Please ensure storage is configured properly.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    if (!userId) return;
    let active = true;

    const ensureThread = async () => {
      const existing: any = await supabase.from('support_threads').select('*').eq('user_id', userId).single();
      if (!active) return;

      if (!existing.error && existing.data?.id) {
        setThreadId(existing.data.id);
        return;
      }

      const id = `th_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
      const thread = { id, user_id: userId, subject: `Support: ${username || userId}`, status: 'OPEN', created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      const created: any = await supabase.from('support_threads').insert([thread]);
      if (!active) return;
      if (!created.error) setThreadId(id);

      const sysMsg = {
        id: `msg_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`,
        thread_id: id,
        sender: 'SYSTEM',
        sender_id: userId,
        message: 'Support channel established. An operator will respond shortly.',
        created_at: new Date().toISOString(),
      };
      await supabase.from('support_messages').insert([sysMsg]);
    };

    ensureThread();
    return () => {
      active = false;
    };
  }, [userId, username]);

  useEffect(() => {
    if (!isOpen || !threadId) return;
    let active = true;

    supabase
      .from('support_messages')
      .select('*')
      .eq('thread_id', threadId)
      .order('created_at', { ascending: true })
      .then((res: any) => {
        if (!active) return;
        if (!res.error) setMessages((res.data as any[]) || []);
      });

    const channel = supabase.channel(`public:support_messages:thread_id=eq.${threadId}`);
    const sub =
      channel && channel.on
        ? channel
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'support_messages', filter: `thread_id=eq.${threadId}` },
              (payload: any) => {
                const next = payload?.new;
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
  }, [isOpen, threadId]);

  const send = async () => {
    if (!userId || !threadId) return;
    const text = draft.trim();
    if (!text) return;
    const msg = {
      id: `msg_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`,
      thread_id: threadId,
      sender: 'USER',
      sender_id: userId,
      message: text,
      created_at: new Date().toISOString(),
    };
    const res: any = await supabase.from('support_messages').insert([msg]);
    if (!res.error) {
      await supabase.from('support_threads').update({ updated_at: new Date().toISOString(), status: 'OPEN' }).eq('id', threadId);
      setDraft('');
      setMessages((prev) => [...prev, msg]);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[100]">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            className="mb-4 w-80 h-96 bg-dark-card border border-dark-border rounded-2xl shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="p-4 bg-hacking-green text-black flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-black rounded-full animate-pulse" />
                <span className="font-bold text-xs uppercase tracking-widest">Live_Support_Agent</span>
              </div>
              <button type="button" onClick={() => setIsOpen(false)} title="Close Chat">
                <X size={18} />
              </button>
            </div>
            
            <div className="flex-1 p-4 space-y-3 overflow-y-auto font-mono text-[10px]">
              {messages.length === 0 ? (
                <div className="bg-dark-lighter p-3 rounded-lg border border-dark-border max-w-[85%]">
                  <p className="text-hacking-green font-bold mb-1">SYSTEM:</p>
                  <p className="text-gray-400">Support channel established.</p>
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={m.sender === 'USER' ? 'flex justify-end' : 'flex justify-start'}>
                    <div className={m.sender === 'USER' ? 'bg-hacking-green/10 p-3 rounded-lg border border-hacking-green/20 max-w-[85%]' : 'bg-dark-lighter p-3 rounded-lg border border-dark-border max-w-[85%]'}>
                      <p className="text-hacking-green font-bold mb-1">{m.sender}:</p>
                      <p className="text-gray-300 whitespace-pre-wrap">{m.message}</p>
                      {m.media_url && (
                        <div className="mt-2">
                          {m.media_url.match(/\.(jpeg|jpg|gif|png|webp)$/i) ? (
                            <img src={m.media_url} alt="attachment" className="max-w-full rounded border border-dark-border" />
                          ) : m.media_url.match(/\.(mp4|webm|ogg)$/i) ? (
                            <video src={m.media_url} controls className="max-w-full rounded border border-dark-border" />
                          ) : (
                            <a href={m.media_url} target="_blank" rel="noopener noreferrer" className="text-hacking-green underline break-all">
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

            <div className="p-4 border-t border-dark-border bg-dark-lighter/50">
              <div className="flex items-center gap-2">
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
                  disabled={isUploading}
                  className={cn("p-2 rounded-lg transition-colors border", isUploading ? "bg-dark-border text-gray-500 border-dark-border" : "bg-dark text-gray-400 hover:text-hacking-green border-dark-border hover:border-hacking-green/30")}
                  title="Attach File"
                >
                  <Plus size={16} />
                </button>
                <div className="relative flex-1">
                  <input 
                    type="text" 
                    placeholder="Enter_Message..." 
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') send();
                    }}
                    className="w-full bg-dark border border-dark-border rounded-lg pl-3 pr-10 py-2 text-[10px] font-mono focus:border-hacking-green transition-all outline-none"
                  />
                  <button 
                    type="button"
                    onClick={send}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-hacking-green hover:text-white transition-colors"
                    title="Send Message"
                  >
                    <Plus size={16} className="rotate-45" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 bg-hacking-green text-black rounded-full shadow-[0_0_20px_rgba(0,255,65,0.4)] flex items-center justify-center hover:scale-110 transition-transform active:scale-95 group relative"
        title="Live Support"
      >
        <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-dark animate-bounce" />
        <MessageSquare size={24} className="group-hover:rotate-12 transition-transform" />
      </button>
    </div>
  );
};

const NotificationTicker = () => {
  const [items, setItems] = useState<Array<{ id: string; title: string; message: string; category: string; created_at: string }>>([]);
  const [index, setIndex] = useState(0);

  const load = async () => {
    const res: any = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(20);
    if (!res.error) {
      const next = (res.data as any[]) || [];
      setItems(next);
      setIndex((i) => (next.length ? Math.min(i, next.length - 1) : 0));
    }
  };

  useEffect(() => {
    load();
    const channelName = `public:notifications:${Math.random().toString(36).slice(2)}`;
    const channel: any = (supabase as any).channel?.(channelName);
    let sub: any = null;

    if (channel && channel.on && channel.subscribe) {
      try {
        channel.on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => load());
        sub = channel.subscribe();
      } catch {
        sub = null;
      }
    }

    return () => {
      try {
        if ((supabase as any).removeChannel && channel) (supabase as any).removeChannel(channel);
        if (sub?.unsubscribe) sub.unsubscribe();
      } catch {
      }
    };
  }, []);

  useEffect(() => {
    if (items.length <= 1) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % items.length), 4500);
    return () => window.clearInterval(t);
  }, [items.length]);

  useEffect(() => {
    const isLocalMock = Boolean((supabase as any).__internal);
    if (!isLocalMock) return;
    const categories = ['DROPS', 'CARDS', 'GATES', 'NEWS'];
    const makeDrop = () => {
      const bins = ['527601', '552433', '400022', '540669', '453201', '520474', '424631', '516806'];
      const types = ['CREDIT', 'DEBIT'];
      const countries = ['US', 'AR', 'MX', 'BR', 'ES', 'CO'];
      const bin = bins[Math.floor(Math.random() * bins.length)];
      const t = types[Math.floor(Math.random() * types.length)];
      const c = countries[Math.floor(Math.random() * countries.length)];
      const tail = Math.floor(1000 + Math.random() * 9000);
      return `${bin}${String(Date.now()).slice(-6)}${tail} - ${t} ${c}`;
    };

    const tick = window.setInterval(async () => {
      const category = categories[Math.floor(Math.random() * categories.length)];
      const title =
        category === 'CARDS'
          ? 'Card From Dropper'
          : category === 'DROPS'
            ? 'Daily Drops'
            : category === 'GATES'
              ? 'Gate Status'
              : 'System News';
      const message =
        category === 'CARDS'
          ? makeDrop()
          : category === 'DROPS'
            ? 'Drops updated: BINS Y MAS • General'
            : category === 'GATES'
              ? 'Live Card Detected • Gate: Bird Gate (Authorize)'
              : 'Maintenance window: none';
      const ntf = { id: `ntf_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`, title, message, category, created_at: new Date().toISOString() };
      const r: any = await supabase.from('notifications').insert([ntf]);
      if (!r.error) setItems((prev) => [ntf, ...prev].slice(0, 20));
    }, 22000);

    return () => window.clearInterval(tick);
  }, []);

  const current = items[index] || null;
  if (!current) return null;

  return (
    <div className="mb-6">
      <div className="card-hacking border-hacking-green/10 bg-dark-lighter/30 p-4">
        <div className="flex items-start gap-4">
          <div className="w-[3px] bg-hacking-green rounded-full shadow-[0_0_10px_rgba(0,255,65,0.6)] self-stretch" />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">{current.title}</div>
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="mt-2 text-[12px] font-mono text-white truncate"
                title={current.message}
              >
                {current.message}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-gray-600">
            <span className="text-hacking-green">{current.category}</span>
            <span>•</span>
            <span>{new Date(current.created_at).toLocaleTimeString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const Layout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { profile, signOut, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const userMenuRef = useRef<HTMLDivElement>(null);
  const [gateCatalog, setGateCatalog] = useState<any[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    tools: true,
    billing: false,
    integrations: false,
    stripeCcn: false,
    stripeAuth: false,
    amazon: false,
    chargeGates: false,
    specialGates: false,
    authGates: false,
    bruteGates: false,
    achieversGate: false,
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    supabase
      .from('gates')
      .select('*')
      .then((res: any) => {
        if (!res.error) setGateCatalog((res.data as any[]) || []);
      });
  }, []);

  const gateGroups = useMemo(() => {
    const groups: Record<string, any[]> = {
      STRIPE_CCN: [],
      STRIPE_AUTH: [],
      AMAZON: [],
      CHARGE_GATES: [],
      SPECIAL_GATES: [],
      AUTH_GATES: [],
      BRUTE_GATES: [],
      ACHIEVERS_GATE: [],
    };
    gateCatalog.forEach((g) => {
      const key = String(g.group || 'CHARGE_GATES');
      if (!groups[key]) groups[key] = [];
      groups[key].push(g);
    });
    Object.keys(groups).forEach((k) => {
      groups[k] = groups[k].slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
    });
    return groups;
  }, [gateCatalog]);

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isAdmin = (profile?.role || 'USER') === 'ADMIN';
  const gateStatusDot = (status: string) => (
    <span
      className={cn(
        "w-2 h-2 rounded-full border border-dark",
        status === 'ONLINE' ? "bg-hacking-green shadow-[0_0_8px_rgba(0,255,65,0.6)]" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.4)]"
      )}
      title={status}
    />
  );

  return (
    <div className="flex h-screen bg-dark overflow-hidden selection:bg-hacking-green selection:text-black font-mono">
      <BackgroundEffects />
      <SupportChat userId={user?.id ?? null} username={profile?.username || 'OPERATOR'} />
      
      {/* Sidebar Desktop */}
      <motion.aside
        animate={{ width: collapsed ? 80 : 260 }}
        className="hidden md:flex flex-col border-r border-dark-border bg-dark-lighter/50 backdrop-blur-xl z-30"
      >
        <div className="p-6 flex items-center justify-between">
          {!collapsed && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2"
            >
              <img src="https://i.ibb.co/WmBTwMy/Chat-GPT-Image-11-may-2026-20-58-58.png" alt="Logo" className="w-8 h-8 object-contain" />
              <span className="font-bold text-lg tracking-wider text-gradient">EXODUS<span className="text-white">CHK</span></span>
            </motion.div>
          )}
          {collapsed && <img src="https://i.ibb.co/WmBTwMy/Chat-GPT-Image-11-may-2026-20-58-58.png" alt="Logo" className="w-8 h-8 mx-auto" />}
          <button 
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-400 hover:text-hacking-green"
            title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {collapsed ? <Menu size={20} /> : <X size={20} />}
          </button>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto no-scrollbar">
          <div className="space-y-1">
            {!collapsed && <div className="px-4 pt-2 pb-1 text-[9px] font-black text-gray-600 uppercase tracking-[0.35em]">Core</div>}
            <SidebarItem icon={LayoutDashboard} label="Overview" to="/dashboard" active={location.pathname === '/dashboard'} collapsed={collapsed} />
            <SidebarItem icon={User} label="Your Profile" to="/profile" active={location.pathname === '/profile'} collapsed={collapsed} />
            <SidebarItem icon={ShoppingCart} label="Marketplace" to="/marketplace" active={location.pathname === '/marketplace'} collapsed={collapsed} />
            <SidebarItem icon={MessageSquare} label="Community" to="/community" active={location.pathname === '/community'} collapsed={collapsed} />
          </div>

          <div className="space-y-1">
            {!collapsed && <div className="px-4 pt-4 pb-1 text-[9px] font-black text-gray-600 uppercase tracking-[0.35em]">Tools</div>}
            <SidebarGroup
              icon={Cpu}
              label="Toolbox"
              groupId="tools"
              collapsed={collapsed}
              expanded={!!expandedGroups.tools}
              onToggle={toggleGroup}
              isActive={['/bin-checker', '/3d-checker', '/cookie-gen', '/amex-scrapper', '/gateway'].some((p) => location.pathname.startsWith(p))}
            >
              <SidebarItem icon={ShieldCheck} label="Bin Checker" to="/bin-checker" active={location.pathname === '/bin-checker'} collapsed={collapsed} indent={18} />
              <SidebarItem icon={CreditCard} label="3D Checker" to="/3d-checker" active={location.pathname === '/3d-checker'} collapsed={collapsed} indent={18} />
              <SidebarItem icon={Cookie} label="Cookie Gen" to="/cookie-gen" active={location.pathname === '/cookie-gen'} collapsed={collapsed} indent={18} />
              <SidebarItem icon={Search} label="AMEX Scrapper" to="/amex-scrapper" active={location.pathname === '/amex-scrapper'} collapsed={collapsed} indent={18} />
              <SidebarItem icon={Zap} label="Gateway Extractor" to="/gateway" active={location.pathname === '/gateway'} collapsed={collapsed} indent={18} />
            </SidebarGroup>
          </div>

          <div className="space-y-1">
            {!collapsed && <div className="px-4 pt-4 pb-1 text-[9px] font-black text-gray-600 uppercase tracking-[0.35em]">Billing</div>}
            <SidebarGroup
              icon={Wallet}
              label="Wallet & Billing"
              groupId="billing"
              collapsed={collapsed}
              expanded={!!expandedGroups.billing}
              onToggle={toggleGroup}
              isActive={['/wallet', '/invoices', '/pricing', '/orders'].some((p) => location.pathname.startsWith(p))}
            >
              <SidebarItem icon={Wallet} label="Wallet USDT" to="/wallet" active={location.pathname === '/wallet'} collapsed={collapsed} indent={18} />
              <SidebarItem icon={Receipt} label="Facturas" to="/invoices" active={location.pathname === '/invoices'} collapsed={collapsed} indent={18} />
              <SidebarItem icon={FileText} label="Orders" to="/orders" active={location.pathname === '/orders'} collapsed={collapsed} indent={18} />
              <SidebarItem icon={Tag} label="Pricing" to="/pricing" active={location.pathname === '/pricing'} collapsed={collapsed} indent={18} />
            </SidebarGroup>
          </div>

          <div className="space-y-1">
            {!collapsed && <div className="px-4 pt-4 pb-1 text-[9px] font-black text-gray-600 uppercase tracking-[0.35em]">Integrations</div>}
            <SidebarGroup
              icon={CreditCard}
              label="Payments"
              groupId="integrations"
              collapsed={collapsed}
              expanded={!!expandedGroups.integrations}
              onToggle={toggleGroup}
              isActive={location.pathname.startsWith('/payments')}
            >
              <SidebarItem icon={CreditCard} label="Stripe" to="/payments/stripe" active={location.pathname === '/payments/stripe'} collapsed={collapsed} indent={18} />
              <SidebarItem icon={Wallet} label="PayPal" to="/payments/paypal" active={location.pathname === '/payments/paypal'} collapsed={collapsed} indent={18} />
              <SidebarItem icon={Search} label="Amazon" to="/payments/amazon" active={location.pathname === '/payments/amazon'} collapsed={collapsed} indent={18} />
            </SidebarGroup>
          </div>

          <div className="space-y-1">
            {!collapsed && <div className="px-4 pt-4 pb-1 text-[9px] font-black text-gray-600 uppercase tracking-[0.35em]">Gates</div>}

            <SidebarGroup
              icon={CreditCard}
              label="Stripe CCN"
              groupId="stripeCcn"
              collapsed={collapsed}
              expanded={!!expandedGroups.stripeCcn}
              onToggle={toggleGroup}
              isActive={gateGroups.STRIPE_CCN.some((g) => location.pathname === `/gate/${g.id}`)}
            >
              {gateGroups.STRIPE_CCN.map((g) => (
                <SidebarItem
                  key={g.id}
                  icon={null}
                  label={g.name}
                  to={`/gate/${g.id}`}
                  active={location.pathname === `/gate/${g.id}`}
                  collapsed={collapsed}
                  indent={18}
                  suffix={gateStatusDot(g.status)}
                />
              ))}
            </SidebarGroup>

            <SidebarGroup
              icon={ShieldCheck}
              label="Stripe Auth"
              groupId="stripeAuth"
              collapsed={collapsed}
              expanded={!!expandedGroups.stripeAuth}
              onToggle={toggleGroup}
              isActive={gateGroups.STRIPE_AUTH.some((g) => location.pathname === `/gate/${g.id}`)}
            >
              {gateGroups.STRIPE_AUTH.map((g) => (
                <SidebarItem
                  key={g.id}
                  icon={null}
                  label={g.name}
                  to={`/gate/${g.id}`}
                  active={location.pathname === `/gate/${g.id}`}
                  collapsed={collapsed}
                  indent={18}
                  suffix={gateStatusDot(g.status)}
                />
              ))}
            </SidebarGroup>

            <SidebarGroup
              icon={Search}
              label="Amazon"
              groupId="amazon"
              collapsed={collapsed}
              expanded={!!expandedGroups.amazon}
              onToggle={toggleGroup}
              isActive={gateGroups.AMAZON.some((g) => location.pathname === `/gate/${g.id}`)}
            >
              {gateGroups.AMAZON.map((g) => (
                <SidebarItem
                  key={g.id}
                  icon={null}
                  label={g.name}
                  to={`/gate/${g.id}`}
                  active={location.pathname === `/gate/${g.id}`}
                  collapsed={collapsed}
                  indent={18}
                  suffix={gateStatusDot(g.status)}
                />
              ))}
            </SidebarGroup>

            <SidebarGroup
              icon={Cpu}
              label="Charge Gates"
              groupId="chargeGates"
              collapsed={collapsed}
              expanded={!!expandedGroups.chargeGates}
              onToggle={toggleGroup}
              isActive={gateGroups.CHARGE_GATES.some((g) => location.pathname === `/gate/${g.id}`) || location.pathname === '/gates'}
            >
              <SidebarItem icon={Cpu} label="Gates OPS" to="/gates" active={location.pathname === '/gates'} collapsed={collapsed} indent={18} />
              {gateGroups.CHARGE_GATES.map((g) => (
                <SidebarItem
                  key={g.id}
                  icon={null}
                  label={g.name}
                  to={`/gate/${g.id}`}
                  active={location.pathname === `/gate/${g.id}`}
                  collapsed={collapsed}
                  indent={18}
                  suffix={gateStatusDot(g.status)}
                />
              ))}
            </SidebarGroup>

            <SidebarGroup
              icon={Zap}
              label="Gates Especiales"
              groupId="specialGates"
              collapsed={collapsed}
              expanded={!!expandedGroups.specialGates}
              onToggle={toggleGroup}
              isActive={gateGroups.SPECIAL_GATES.some((g) => location.pathname === `/gate/${g.id}`)}
            >
              {gateGroups.SPECIAL_GATES.map((g) => (
                <SidebarItem
                  key={g.id}
                  icon={null}
                  label={g.name}
                  to={`/gate/${g.id}`}
                  active={location.pathname === `/gate/${g.id}`}
                  collapsed={collapsed}
                  indent={18}
                  suffix={gateStatusDot(g.status)}
                />
              ))}
            </SidebarGroup>

            <SidebarGroup
              icon={ShieldCheck}
              label="Auth Gates"
              groupId="authGates"
              collapsed={collapsed}
              expanded={!!expandedGroups.authGates}
              onToggle={toggleGroup}
              isActive={gateGroups.AUTH_GATES.some((g) => location.pathname === `/gate/${g.id}`)}
            >
              {gateGroups.AUTH_GATES.map((g) => (
                <SidebarItem
                  key={g.id}
                  icon={null}
                  label={g.name}
                  to={`/gate/${g.id}`}
                  active={location.pathname === `/gate/${g.id}`}
                  collapsed={collapsed}
                  indent={18}
                  suffix={gateStatusDot(g.status)}
                />
              ))}
            </SidebarGroup>

            <SidebarGroup
              icon={Cpu}
              label="Brute Gates"
              groupId="bruteGates"
              collapsed={collapsed}
              expanded={!!expandedGroups.bruteGates}
              onToggle={toggleGroup}
              isActive={gateGroups.BRUTE_GATES.some((g) => location.pathname === `/gate/${g.id}`)}
            >
              {gateGroups.BRUTE_GATES.map((g) => (
                <SidebarItem
                  key={g.id}
                  icon={null}
                  label={g.name}
                  to={`/gate/${g.id}`}
                  active={location.pathname === `/gate/${g.id}`}
                  collapsed={collapsed}
                  indent={18}
                  suffix={gateStatusDot(g.status)}
                />
              ))}
            </SidebarGroup>

            <SidebarGroup
              icon={Activity}
              label="Achiever's Gate"
              groupId="achieversGate"
              collapsed={collapsed}
              expanded={!!expandedGroups.achieversGate}
              onToggle={toggleGroup}
              isActive={gateGroups.ACHIEVERS_GATE.some((g) => location.pathname === `/gate/${g.id}`)}
            >
              {gateGroups.ACHIEVERS_GATE.map((g) => (
                <SidebarItem
                  key={g.id}
                  icon={null}
                  label={g.name}
                  to={`/gate/${g.id}`}
                  active={location.pathname === `/gate/${g.id}`}
                  collapsed={collapsed}
                  indent={18}
                  suffix={gateStatusDot(g.status)}
                />
              ))}
            </SidebarGroup>
          </div>

          <div className="space-y-1">
            {!collapsed && <div className="px-4 pt-4 pb-1 text-[9px] font-black text-gray-600 uppercase tracking-[0.35em]">System</div>}
            <SidebarItem icon={HelpCircle} label="FAQs" to="/faqs" active={location.pathname === '/faqs'} collapsed={collapsed} />
            <SidebarItem icon={Terminal} label="Logs" to="/logs" active={location.pathname === '/logs'} collapsed={collapsed} />
            <SidebarItem icon={Settings} label="Settings" to="/settings" active={location.pathname === '/settings'} collapsed={collapsed} />
            {isAdmin && <SidebarItem icon={Shield} label="Admin" to="/admin" active={location.pathname === '/admin'} collapsed={collapsed} />}
          </div>
        </nav>

        <div className="p-4 border-t border-dark-border">
          <button 
            type="button"
            onClick={signOut}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-red-500 hover:bg-red-500/10 transition-all group"
          >
            <LogOut size={20} />
            {!collapsed && <span className="font-medium text-xs uppercase tracking-widest">Terminate_Session</span>}
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <NotificationTicker />
        <header className="h-16 border-b border-dark-border flex items-center justify-between px-6 bg-dark-lighter/30 backdrop-blur-md z-20">
          <div className="flex items-center gap-4">
            <h1 className="text-[10px] font-mono text-gray-500 hidden sm:block tracking-widest uppercase">
              System_Node: <span className="text-hacking-green animate-pulse">0x82...12A</span>
            </h1>
          </div>

          <div className="flex items-center gap-4">
            {/* Wallet Display with + Button */}
            <div className="flex items-center">
              <div className="px-3 py-1 bg-hacking-green/10 border border-hacking-green/20 rounded-l-full flex items-center gap-2">
                <span className="text-[10px] font-bold text-hacking-green uppercase tracking-tighter">USDT: {profile?.balance?.toFixed(2) || '0.00'}</span>
              </div>
              <button 
                type="button"
                onClick={() => navigate('/top-up')}
                className="p-1.5 bg-hacking-green text-black rounded-r-full hover:bg-white transition-colors group"
                title="Recharge Credits"
              >
                <Plus size={14} className="group-hover:rotate-90 transition-transform" />
              </button>
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button 
                type="button"
                title="Open Profile Menu"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-3 group"
              >
                <div className="text-right hidden sm:block">
                  <p className="text-[10px] font-bold uppercase">{profile?.username || 'GUEST'}</p>
                  <p className="text-[8px] text-gray-500 uppercase tracking-tighter">{profile?.subscription_status || 'FREE_USER'}</p>
                </div>
                <div className="w-8 h-8 rounded-lg bg-gradient-hacking p-[1px] group-hover:shadow-[0_0_10px_rgba(0,255,65,0.5)] transition-all">
                  <div className="w-full h-full bg-dark rounded-[7px] flex items-center justify-center overflow-hidden">
                    {profile?.avatar_url ? (
                      <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-bold text-white">{profile?.username?.[0]?.toUpperCase() || '?'}</span>
                    )}
                  </div>
                </div>
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-2 w-48 bg-dark-card border border-dark-border rounded-xl shadow-2xl p-1 z-50 overflow-hidden"
                  >
                    <div className="px-3 py-2 border-b border-dark-border mb-1">
                      <p className="text-[10px] font-mono text-gray-500 uppercase">Operator_Auth</p>
                      <p className="text-xs font-bold text-hacking-green truncate">{profile?.username}</p>
                    </div>
                    
                    <button 
                      type="button"
                      title="View Profile"
                      onClick={() => { navigate('/profile'); setUserMenuOpen(false); }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-all uppercase tracking-widest"
                    >
                      <User size={14} /> View_Profile
                    </button>
                    
                    <button 
                      type="button"
                      title="System Preferences"
                      onClick={() => { navigate('/settings'); setUserMenuOpen(false); }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-all uppercase tracking-widest"
                    >
                      <Settings size={14} /> System_Prefs
                    </button>
                    
                    <div className="h-[1px] bg-dark-border my-1" />
                    
                    <button 
                      type="button"
                      title="Terminate Session"
                      onClick={signOut}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-red-500 hover:bg-red-500/10 transition-all uppercase tracking-widest"
                    >
                      <LogOut size={14} /> Terminate
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] bg-fixed relative">
          <div className="p-6 relative z-10">
            <NotificationTicker />
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
