import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Activity, 
  CheckCircle2, 
  ArrowUpRight,
  Zap,
  ShieldAlert,
  TrendingUp,
  Terminal,
  Globe
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase, type GlobalStats } from '../utils/supabase';

const StatCard = ({ icon: Icon, label, value, subValue, trend, color = "text-hacking-green" }: any) => (
  <motion.div 
    whileHover={{ y: -5 }}
    className="card-hacking relative overflow-hidden group"
  >
    <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity ${color}`}>
      <Icon size={48} />
    </div>
    <div className="flex items-center gap-3 mb-4">
      <div className={`p-2 rounded-lg bg-opacity-10 bg-current ${color}`}>
        <Icon size={20} className={color} />
      </div>
      <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest font-bold">{label}</span>
    </div>
    <div className="flex items-end gap-2">
      <span className="text-3xl font-black tracking-tighter">{value}</span>
      {trend && (
        <span className="text-[10px] font-bold text-hacking-green flex items-center mb-1">
          <ArrowUpRight size={10} /> {trend}%
        </span>
      )}
    </div>
    <p className="text-[8px] font-mono text-gray-500 mt-1 uppercase tracking-tighter">{subValue}</p>
    <div className={`absolute bottom-0 left-0 w-full h-[1px] bg-dark-border group-hover:bg-current transition-colors ${color}`} />
  </motion.div>
);

const Dashboard = () => {
  const { profile } = useAuth();
  const [stats, setStats] = useState<GlobalStats>({
    id: 1,
    total_checks: 0,
    live_checks: 0,
    dead_checks: 0,
    updated_at: new Date().toISOString()
  });

  useEffect(() => {
    // Initial fetch
    const fetchStats = async () => {
      const { data, error } = await supabase
        .from('global_stats')
        .select('*')
        .eq('id', 1)
        .single();
      
      if (!error && data) {
        setStats(data);
      }
    };

    fetchStats();

    // Subscribe to real-time changes
    const channel = supabase.channel('public:global_stats:id=eq.1');
    let statsSubscription: any = null;
    
    if (channel && channel.on) {
      statsSubscription = channel
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'global_stats',
            filter: 'id=eq.1',
          },
          (payload: any) => {
            setStats(payload.new as GlobalStats);
          }
        )
        .subscribe();
    }

    return () => {
      if (statsSubscription) statsSubscription.unsubscribe();
    };
  }, []);

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-10">
      {/* Welcome Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-3xl font-black tracking-tighter uppercase">Operational_Overview</h2>
          <p className="text-gray-500 font-mono text-[10px] flex items-center gap-2 uppercase tracking-widest">
            <span className="w-1.5 h-1.5 bg-hacking-green rounded-full animate-pulse shadow-[0_0_5px_#00ff41]" />
            Active Session: {profile?.username || 'ANONYMOUS_OPERATOR'} | Security_Level: {profile?.subscription_status || 'GUEST'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-[8px] text-gray-500 font-mono uppercase tracking-tighter">Current_Credits</p>
            <p className="text-xs font-bold text-hacking-green">{profile?.credits || 0} REQ</p>
          </div>
          <button type="button" className="btn-primary py-2 px-6 text-[10px] tracking-widest uppercase font-black">
            SYNC_SYSTEM
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          icon={Activity} 
          label="Total_Checks" 
          value={stats.total_checks.toLocaleString()} 
          subValue="system-wide volume"
          trend="12.5"
        />
        <StatCard 
          icon={CheckCircle2} 
          label="Live_Validations" 
          value={stats.live_checks.toLocaleString()} 
          subValue="successful matches"
          trend="8.2"
        />
        <StatCard 
          icon={ShieldAlert} 
          label="Dead_Entries" 
          value={stats.dead_checks.toLocaleString()} 
          subValue="failed verification"
          trend="4.1"
          color="text-red-500"
        />
        <StatCard 
          icon={Zap} 
          label="Wallet_Balance" 
          value={`$${profile?.balance?.toFixed(2) || '0.00'}`} 
          subValue="available for ops"
          color="text-yellow-500"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Activity Chart Area */}
        <div className="lg:col-span-2 card-hacking flex flex-col h-[400px]">
          <div className="flex items-center justify-between mb-6 border-b border-dark-border pb-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={18} className="text-hacking-green" />
              <h3 className="font-black uppercase text-[10px] tracking-[0.2em]">Global_Activity_Log</h3>
            </div>
            <div className="flex gap-2">
              <span className="px-2 py-1 bg-white/5 rounded text-[8px] text-gray-500 font-bold cursor-pointer hover:text-white transition-colors uppercase">1H</span>
              <span className="px-2 py-1 bg-hacking-green/10 rounded text-[8px] text-hacking-green border border-hacking-green/20 font-bold uppercase">24H</span>
              <span className="px-2 py-1 bg-white/5 rounded text-[8px] text-gray-500 font-bold cursor-pointer hover:text-white transition-colors uppercase">7D</span>
            </div>
          </div>
          
          <div className="flex-1 flex items-end gap-2 px-2 pb-4">
            {[40, 60, 45, 90, 65, 30, 85, 100, 70, 55, 80, 40, 95, 75, 50, 60, 85, 40, 70, 90].map((h, i) => (
              <motion.div 
                key={i}
                initial={{ height: 0 }}
                animate={{ height: `${h}%` }}
                transition={{ delay: i * 0.03, type: "spring", stiffness: 100 }}
                className="flex-1 bg-gradient-to-t from-hacking-green/10 to-hacking-green/50 rounded-t-[2px] hover:from-hacking-green/30 hover:to-hacking-green transition-all group relative cursor-crosshair"
              >
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-dark-card border border-dark-border px-2 py-1 rounded text-[8px] opacity-0 group-hover:opacity-100 transition-opacity z-10 whitespace-nowrap font-mono shadow-2xl">
                  {h * 124} OPS
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Sidebar Cards */}
        <div className="space-y-6">
          <div className="card-hacking bg-gradient-to-br from-dark-lighter/50 to-dark-card border-hacking-green/10">
            <h3 className="font-black text-[10px] mb-4 flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-3">
              <Terminal size={14} className="text-hacking-green" /> System_Console
            </h3>
            <div className="space-y-3 font-mono text-[9px]">
              {[
                { type: 'OK', msg: 'Core_Module initialized.' },
                { type: 'OK', msg: 'API_Gateway: 200 Connection.' },
                { type: 'WRN', msg: 'Latency detected: Node_US_01.', color: 'text-yellow-500' },
                { type: 'INF', msg: 'Session authenticated: AES-256.', color: 'text-blue-400' },
                { type: 'OK', msg: 'Ready for operation.' },
              ].map((log, i) => (
                <div key={i} className="flex items-start gap-2 text-gray-500">
                  <span className={log.color || "text-hacking-green"}>[{log.type}]</span>
                  <span className="uppercase tracking-tighter">{log.msg}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card-hacking border-hacking-green/10">
            <h3 className="font-black text-[10px] mb-4 flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-3">
              <Globe size={14} className="text-hacking-green" /> Regional_Nodes
            </h3>
            <div className="space-y-4">
              {[
                { name: 'USA_EAST', value: '45%', color: 'bg-blue-500' },
                { name: 'BRAZIL_01', value: '25%', color: 'bg-green-500' },
                { name: 'MEX_NORTH', value: '15%', color: 'bg-red-500' },
                { name: 'OTHER_NET', value: '15%', color: 'bg-gray-500' },
              ].map((region) => (
                <div key={region.name} className="space-y-1.5">
                  <div className="flex justify-between text-[8px] font-mono font-bold uppercase tracking-tighter">
                    <span className="text-gray-400">{region.name}</span>
                    <span className="text-white">{region.value}</span>
                  </div>
                  <div className="h-1 bg-dark-border rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: region.value }}
                      className={`h-full ${region.color} shadow-[0_0_8px_currentColor]`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
