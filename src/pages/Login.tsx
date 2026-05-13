import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Eye, EyeOff, Mail, Shield, Send } from 'lucide-react';
import { supabase } from '../utils/supabase';
import BackgroundEffects from '../components/BackgroundEffects';

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [telegramId, setTelegramId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: telegramId.includes('@') ? telegramId : `${telegramId}@exoduschk.local`,
        password,
      });

      if (authError) throw authError;
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Invalid login credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden selection:bg-hacking-green selection:text-black">
      <BackgroundEffects />

      <motion.div 
        initial={{ opacity: 0, y: 30, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ 
          duration: 0.8, 
          ease: [0.16, 1, 0.3, 1], // Custom easeOutExpo
          scale: { type: "spring", stiffness: 100, damping: 15 }
        }}
        className="relative z-10 w-full max-w-md p-8"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-2">
            <h1 className="text-4xl font-black tracking-tighter text-white">EXODUS<span className="text-hacking-green">CHK</span></h1>
          </div>
          <p className="text-gray-500 font-mono text-[10px] uppercase tracking-[0.3em]">Secure_Access_Terminal_V2.0</p>
        </div>

        <div className="card-hacking bg-dark-lighter/40 backdrop-blur-xl border-hacking-green/20">
          <form onSubmit={handleLogin} className="space-y-6">
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/50 rounded-lg text-red-500 text-[10px] font-mono uppercase">
                AUTH_FAILURE: {error}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Telegram ID</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input 
                  required
                  type="text" 
                  placeholder="Telegram ID"
                  className="input-hacking w-full pl-12"
                  value={telegramId}
                  onChange={(e) => setTelegramId(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Access_Cipher (Password)</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input 
                  required
                  type={showPassword ? "text" : "password"} 
                  placeholder="Enter cipher"
                  className="input-hacking w-full pl-12 pr-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                  title={showPassword ? "Hide Password" : "Show Password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button 
              disabled={loading}
              type="submit" 
              className="btn-primary w-full flex items-center justify-center gap-2 group"
            >
              {loading ? 'AUTHENTICATING...' : 'INITIALIZE_SESSION'}
              <Shield size={18} className={loading ? 'animate-spin' : 'group-hover:rotate-12 transition-transform'} />
            </button>

            <div className="relative flex items-center justify-center py-2">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-dark-border"></div></div>
              <span className="relative px-2 bg-dark-card text-[10px] text-gray-600 font-mono uppercase">Encrypted_Auth</span>
            </div>

            <button
              type="button"
              onClick={() => window.open('https://t.me/+5x-MoijhMHljMTgx', '_blank', 'noopener,noreferrer')}
              className="w-full py-2 border border-dark-border rounded-lg text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-all flex items-center justify-center gap-2 uppercase tracking-widest font-bold"
              title="Contactar por Telegram"
            >
              <Send size={16} />
              Contactar por Telegram
            </button>

            <p className="text-center text-[10px] text-gray-600 font-mono uppercase">
              Identity missing? <Link to="/register" className="text-hacking-green hover:underline">REGISTER_MODULE</Link>
            </p>
          </form>
        </div>

        <div className="mt-8 flex justify-between items-center text-[10px] font-mono text-gray-700 uppercase tracking-tighter">
          <span>IP: 192.168.1.104</span>
          <span>Latency: 24ms</span>
          <span>Node: Frankfurt_01</span>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
