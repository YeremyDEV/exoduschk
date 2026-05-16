import { useState } from 'react';
import { motion } from 'framer-motion';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Lock, Send, Shield, User } from 'lucide-react';
import { supabase } from '../utils/supabase';
import BackgroundEffects from '../components/BackgroundEffects';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [requiresOtp, setRequiresOtp] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const registered = Boolean((location.state as any)?.registered);

  const normalizeUsername = (value: string) => value.trim().replace(/^@/, '').toLowerCase();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (requiresOtp) {
        if (!otpCode || !userId) throw new Error('Ingresa el código OTP');
        const { data: profile } = await supabase.from('profiles').select('otp_code, otp_expires_at').eq('id', userId).single();
        if (!profile || profile.otp_code !== otpCode || new Date(profile.otp_expires_at) < new Date()) {
          throw new Error('Código OTP inválido o expirado.');
        }
        sessionStorage.setItem('otpVerified', 'true');
        navigate('/dashboard');
        return;
      }

      const un = normalizeUsername(username);
      const pw = password;
      if (!un || !pw) throw new Error('Missing credentials');
      const email = `${un}@exoduschk.com`;
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({ email, password: pw });
      if (signInErr) throw signInErr;

      const { data: profile } = await supabase.from('profiles').select('otp_enabled, telegram_chat_id').eq('id', data.user.id).single();
      
      if (profile?.otp_enabled) {
        setRequiresOtp(true);
        setUserId(data.user.id);
        await supabase.functions.invoke('tool-runner', {
          body: { action: 'send-otp', userId: data.user.id, chatId: profile.telegram_chat_id }
        });
        setLoading(false);
        return;
      }

      sessionStorage.setItem('otpVerified', 'true');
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
            {registered && !requiresOtp && (
              <div className="p-3 bg-hacking-green/10 border border-hacking-green/30 rounded-lg text-hacking-green text-[10px] font-mono uppercase">
                ACCOUNT_CREATED: Inicia sesión. Si tu proyecto tiene confirmación de email activada en Supabase, desactívala para este flujo.
              </div>
            )}
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/50 rounded-lg text-red-500 text-[10px] font-mono uppercase">
                AUTH_FAILURE: {error}
              </div>
            )}

            {!requiresOtp ? (
              <>
                <div className="space-y-2">
                  <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Username</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                    <input
                      required
                      type="text"
                      placeholder="Username"
                      className="input-hacking w-full pl-12"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                    <input
                      required
                      type="password"
                      placeholder="Password"
                      className="input-hacking w-full pl-12"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Código OTP (Telegram)</label>
                <div className="relative">
                  <Shield className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    required
                    type="text"
                    placeholder="Ingrese código de 6 dígitos"
                    className="input-hacking w-full pl-12 tracking-widest text-center text-lg"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                  />
                </div>
                <p className="text-[9px] text-gray-500 text-center font-mono uppercase mt-2">Revisa tu bot de Telegram enlazado.</p>
              </div>
            )}

            <button 
              disabled={loading}
              type="submit" 
              className="btn-primary w-full flex items-center justify-center gap-2 group"
            >
              {loading ? 'AUTHENTICATING...' : requiresOtp ? 'VERIFY OTP' : 'LOGIN'}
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
