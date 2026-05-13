import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeySquare, Lock, Send, Shield, User } from 'lucide-react';
import { supabase } from '../utils/supabase';
import BackgroundEffects from '../components/BackgroundEffects';

const Register = () => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [telegramId, setTelegramId] = useState('');
  const [keyCode, setKeyCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const tg = telegramId.trim();
      const un = username.trim();
      const kc = keyCode.trim();

      if (!tg || !un || !kc) {
        throw new Error('Missing required fields');
      }
      if (password !== confirmPassword) {
        throw new Error('Passwords do not match');
      }

      const licenseRes: any = await supabase.from('licenses').select('*').eq('key', kc).eq('status', 'AVAILABLE').single();
      if (licenseRes.error || !licenseRes.data) {
        throw new Error('Invalid or used license key');
      }

      const planRes: any = await supabase.from('plans').select('*').eq('id', licenseRes.data.plan_id).single();
      const planName = String(planRes?.data?.name || 'FREE').toUpperCase();
      const subscription_status = planName === 'PREMIUM' ? 'PREMIUM' : planName === 'LIFETIME' ? 'LIFETIME' : 'FREE';
      const credits = subscription_status === 'PREMIUM' ? 2000 : subscription_status === 'LIFETIME' ? 99999 : 0;

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: `${tg}@exoduschk.local`,
        password,
        options: {
          data: {
            username: un,
            telegram_id: tg,
            key_code: kc,
          }
        }
      });

      if (authError) throw authError;

      if (authData.user) {
        const isLocalMock = Boolean((supabase as any).__internal);
        if (!isLocalMock) {
          const profilePayload = {
            id: authData.user.id,
            username: un,
            telegram_id: tg,
            balance: 0,
            subscription_status,
            credits,
            otp_enabled: false,
            role: 'USER',
            created_at: new Date().toISOString(),
          };

          const profileInsert: any = await supabase.from('profiles').insert([profilePayload]);
          if (profileInsert.error) throw profileInsert.error;

          const licenseUpdate: any = await supabase
            .from('licenses')
            .update({ status: 'ASSIGNED', assigned_user_id: authData.user.id, updated_at: new Date().toISOString() })
            .eq('id', licenseRes.data.id)
            .eq('status', 'AVAILABLE');
          if (licenseUpdate.error) throw licenseUpdate.error;
        }

        navigate('/dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during registration');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden selection:bg-hacking-green selection:text-black">
      <BackgroundEffects />

      <motion.div 
        initial={{ opacity: 0, scale: 0.8, y: 40 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ 
          duration: 1, 
          ease: [0.16, 1, 0.3, 1],
          scale: { type: "spring", stiffness: 80, damping: 12 }
        }}
        className="relative z-10 w-full max-w-lg p-8"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-2">
            <h1 className="text-4xl font-black tracking-tighter text-white">EXODUS<span className="text-hacking-green">CHK</span></h1>
          </div>
          <p className="text-gray-500 font-mono text-sm mt-2 uppercase tracking-widest">CREAR CUENTA</p>
        </div>

        <div className="card-hacking bg-dark-lighter/40 backdrop-blur-xl border-hacking-green/20">
          <form onSubmit={handleRegister} className="space-y-4">
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/50 rounded-lg text-red-500 text-xs font-mono uppercase">
                ERROR: {error}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Telegram ID</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input 
                  required
                  type="text" 
                  placeholder="Telegram ID"
                  className="input-hacking w-full pl-12 text-sm"
                  value={telegramId}
                  onChange={(e) => setTelegramId(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Username</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input
                  required
                  type="text"
                  placeholder="Username"
                  className="input-hacking w-full pl-12 text-sm"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Key Code</label>
              <div className="relative">
                <KeySquare className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input
                  required
                  type="text"
                  placeholder="Key Code"
                  className="input-hacking w-full pl-12 text-sm"
                  value={keyCode}
                  onChange={(e) => setKeyCode(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Create password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Create password"
                  className="input-hacking w-full pl-12 pr-10 text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                  title={showPassword ? 'Hide Password' : 'Show Password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Confirm password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input
                  required
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Confirm password"
                  className="input-hacking w-full pl-12 pr-10 text-sm"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                  title={showConfirmPassword ? 'Hide Password' : 'Show Password'}
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button 
              disabled={loading}
              type="submit" 
              className="btn-primary w-full flex items-center justify-center gap-2 group mt-6"
            >
              {loading ? 'INITIALIZING...' : 'REGISTRARSE'}
              <Shield size={18} className={loading ? 'animate-pulse' : 'group-hover:rotate-12 transition-transform'} />
            </button>

            <button
              type="button"
              onClick={() => window.open('https://t.me/+5x-MoijhMHljMTgx', '_blank', 'noopener,noreferrer')}
              className="w-full py-3 border border-dark-border rounded-lg text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-all flex items-center justify-center gap-2 uppercase tracking-widest font-bold"
              title="Contactar por Telegram"
            >
              <Send size={16} />
              Contactar por Telegram
            </button>

            <p className="text-center text-[10px] text-gray-600 font-mono mt-4 uppercase">
              ¿Ya tienes cuenta? <Link to="/login" className="text-hacking-green hover:underline">Inicia sesión</Link>
            </p>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default Register;
