import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { KeySquare, Lock, Send, Shield, User } from 'lucide-react';
import { supabase, SUPABASE_FUNCTIONS_BASE_URL, SUPABASE_PUBLIC_KEY } from '../utils/supabase';
import BackgroundEffects from '../components/BackgroundEffects';

const Register = () => {
  const [username, setUsername] = useState('');
  const [telegramId, setTelegramId] = useState('');
  const [keyCode, setKeyCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const callPublicFunction = async (name: string, body: any) => {
    const isLocalMock = Boolean((supabase as any).__internal);
    if (isLocalMock) return (supabase as any).functions.invoke(name, { body });

    if (!SUPABASE_FUNCTIONS_BASE_URL || !SUPABASE_PUBLIC_KEY) {
      return { data: null, error: { message: 'missing_supabase_env' } };
    }

    const baseUrl = SUPABASE_FUNCTIONS_BASE_URL.trim().replace(/^[`'"]+|[`'"]+$/g, '');
    let res: Response;
    try {
      res = await fetch(`${baseUrl}/${name}`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_PUBLIC_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch {
      return { data: null, error: { message: 'network_error' } };
    }

    const data = await res.json().catch(() => null);
    if (!res.ok) return { data: null, error: { message: String(data?.error || `http_${res.status}`) } };
    return { data, error: null };
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const tg = telegramId.trim();
      const un = username.trim();
      const kc = keyCode.trim();
      const pw = password;
      const cpw = confirmPassword;

      if (!tg || !un || !kc || !pw || !cpw) {
        throw new Error('Missing required fields');
      }
      if (pw.length < 8) throw new Error('Password must be at least 8 characters');
      if (pw !== cpw) throw new Error('Passwords do not match');

      const res: any = await callPublicFunction('tg-register', { telegramId: tg, username: un, keyCode: kc, password: pw });

      if (res?.error) {
        const msg = String(res.error?.message || '');
        if (msg.includes('invalid_or_used_license')) throw new Error('Invalid or used license key');
        if (msg.includes('already_registered')) throw new Error('Account already exists for this Telegram ID or Username');
        if (msg.includes('weak_password')) throw new Error('Password is too weak (min 8 chars).');
        if (msg.includes('missing_password')) throw new Error('Password is required.');
        if (msg.includes('missing_supabase_env')) throw new Error('Supabase env is missing on the frontend.');
        if (msg.includes('network_error')) throw new Error('No se pudo conectar con Supabase Functions (revisa deploy/secrets).');
        if (msg.includes('http_401')) throw new Error('Supabase ANON key inválida o no aplicada en Cloudflare (revisa VITE_SUPABASE_ANON_KEY en Production y redeploy).');
        if (msg.includes('http_404')) throw new Error('La función tg-register no está desplegada en Supabase.');
        throw new Error('Registration failed');
      }

      navigate('/login', { state: { registered: true } });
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
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input
                  required
                  type="password"
                  placeholder="Password"
                  className="input-hacking w-full pl-12 text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input
                  required
                  type="password"
                  placeholder="Confirm Password"
                  className="input-hacking w-full pl-12 text-sm"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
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
