import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Send, Shield, User } from 'lucide-react';
import { supabase } from '../utils/supabase';
import BackgroundEffects from '../components/BackgroundEffects';

const Register = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [keycode, setKeycode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const normalizeUsername = (value: string) => value.trim().replace(/^@/, '').toLowerCase();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const un = normalizeUsername(username);
      const pw = password;
      const cpw = confirmPassword;
      const key = keycode.trim();

      if (!un || !pw || !cpw || !key) {
        throw new Error('Todos los campos son requeridos, incluyendo la licencia.');
      }
      if (!/^[a-z0-9._-]{3,20}$/.test(un)) {
        throw new Error('Username inválido (3-20, solo letras/números/._-)');
      }
      if (pw.length < 8) throw new Error('Password debe tener al menos 8 caracteres');
      if (pw !== cpw) throw new Error('Las contraseñas no coinciden');

      // Check license
      const { data: license, error: licErr } = await supabase
        .from('licenses')
        .select('*, plans(*)')
        .eq('key', key)
        .eq('status', 'AVAILABLE')
        .single();

      if (licErr || !license) {
        throw new Error('Licencia inválida, expirada o ya en uso.');
      }

      const email = `${un}@exoduschk.com`;
      const { data, error: signUpErr } = await supabase.auth.signUp({ email, password: pw });
      if (signUpErr) throw signUpErr;

      const userId = data.user?.id || '';
      if (!userId) throw new Error('Registro incompleto.');

      if (data.session) {
        const planName = license.plans?.name || 'PREMIUM';
        await supabase
          .from('profiles')
          .insert([
            {
              id: userId,
              username: un,
              telegram_id: un,
              balance: 0,
              subscription_status: planName,
              credits: 100, // Optional bonus for new licensed users
              otp_enabled: false,
              role: 'USER',
            },
          ]);
        
        // Claim the license
        await supabase
          .from('licenses')
          .update({ status: 'ASSIGNED', assigned_user_id: userId })
          .eq('id', license.id);

        navigate('/dashboard');
      } else {
        navigate('/login', { state: { registered: true } });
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
              <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">Keycode (Licencia)</label>
              <div className="relative">
                <Shield className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input
                  required
                  type="text"
                  placeholder="EXO-XXXX-XXXX-XXXX"
                  className="input-hacking w-full pl-12 text-sm uppercase"
                  value={keycode}
                  onChange={(e) => setKeycode(e.target.value.toUpperCase())}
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
