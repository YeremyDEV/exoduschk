import { useState } from 'react';
import { motion } from 'framer-motion';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Mail, Shield, Send, User } from 'lucide-react';
import { supabase, SUPABASE_FUNCTIONS_BASE_URL, SUPABASE_PUBLIC_KEY } from '../utils/supabase';
import BackgroundEffects from '../components/BackgroundEffects';

const Login = () => {
  const [telegramId, setTelegramId] = useState('');
  const [username, setUsername] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [step, setStep] = useState<'CREDENTIALS' | 'OTP'>('CREDENTIALS');
  const [challengeId, setChallengeId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const registered = Boolean((location.state as any)?.registered);

  const callPublicFunction = async (name: string, body: any) => {
    const isLocalMock = Boolean((supabase as any).__internal);
    if (isLocalMock) return (supabase as any).functions.invoke(name, { body });

    if (!SUPABASE_FUNCTIONS_BASE_URL || !SUPABASE_PUBLIC_KEY) {
      return { data: null, error: { message: 'missing_supabase_env' } };
    }

    let res: Response;
    try {
      res = await fetch(`${SUPABASE_FUNCTIONS_BASE_URL}/${name}`, {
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

  const startOtp = async () => {
    const res: any = await callPublicFunction('tg-login-request', { telegramId: telegramId.trim(), username: username.trim() });
    if (res?.error) {
      const msg = String(res.error?.message || '');
      if (msg.includes('telegram_not_connected')) throw new Error('Conecta el bot de Telegram primero (envía /start al bot).');
      if (msg.includes('invalid_credentials')) throw new Error('Telegram ID o Username inválidos.');
      if (msg.includes('otp_insert_failed')) throw new Error('No se pudo crear el OTP (verifica que exista la tabla otp_challenges y sus migraciones).');
      if (msg.includes('missing_telegram_bot_token')) throw new Error('Falta configurar TELEGRAM_BOT_TOKEN en Supabase (Edge Functions → Secrets).');
      if (msg.includes('missing_supabase_service_role')) throw new Error('Falta configurar SUPABASE_SERVICE_ROLE_KEY en Supabase (Edge Functions → Secrets).');
      if (msg.includes('telegram_send_failed')) throw new Error('Telegram no pudo enviar el mensaje. Asegúrate de haber enviado /start al bot.');
      if (msg.includes('profile_missing')) throw new Error('Perfil no encontrado (revisa la tabla profiles).');
      if (msg.includes('missing_supabase_env')) throw new Error('Supabase env is missing on the frontend.');
      if (msg.includes('network_error')) throw new Error('No se pudo conectar con Supabase Functions (revisa deploy/secrets).');
      if (msg.includes('http_401')) throw new Error('Supabase ANON key inválida o no aplicada en Cloudflare (revisa VITE_SUPABASE_ANON_KEY en Production y redeploy).');
      if (msg.includes('http_404')) throw new Error('La función tg-login-request no está desplegada en Supabase.');
      throw new Error(`No se pudo solicitar el OTP: ${msg || 'unknown_error'}`);
    }
    setChallengeId(String(res?.data?.challengeId || ''));
    setStep('OTP');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await startOtp();
    } catch (err: any) {
      setError(err.message || 'Invalid login credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const code = otpCode.trim();
      const res: any = await callPublicFunction('tg-login-verify', { telegramId: telegramId.trim(), username: username.trim(), code, challengeId });
      if (res?.error) {
        const msg = String(res.error?.message || '');
        if (msg.includes('wrong_code')) throw new Error('Código OTP inválido.');
        if (msg.includes('no_active_challenge')) throw new Error('OTP expiró. Solicita uno nuevo.');
        if (msg.includes('invalid_credentials')) throw new Error('Telegram ID o Username inválidos.');
        if (msg.includes('missing_auth_pepper')) throw new Error('Falta configurar AUTH_PEPPER en Supabase (Edge Functions → Secrets).');
        if (msg.includes('missing_supabase_service_role')) throw new Error('Falta configurar SUPABASE_SERVICE_ROLE_KEY en Supabase (Edge Functions → Secrets).');
        if (msg.includes('missing_supabase_env')) throw new Error('Supabase env is missing on the frontend.');
        if (msg.includes('http_401')) throw new Error('Supabase ANON key inválida o no aplicada en Cloudflare (revisa VITE_SUPABASE_ANON_KEY en Production y redeploy).');
        if (msg.includes('http_404')) throw new Error('La función tg-login-verify no está desplegada en Supabase.');
        throw new Error('Falló la verificación OTP.');
      }

      const session = res?.data?.session;
      const access_token = String(session?.access_token || '');
      const refresh_token = String(session?.refresh_token || '');
      if (!access_token || !refresh_token) throw new Error('Sesión inválida.');

      const { error: setErr } = await supabase.auth.setSession({ access_token, refresh_token });
      if (setErr) throw setErr;

      setOtpCode('');
      setStep('CREDENTIALS');
      setChallengeId('');
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'OTP verification failed');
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
          <form onSubmit={step === 'OTP' ? handleVerifyOtp : handleLogin} className="space-y-6">
            {registered && step !== 'OTP' && (
              <div className="p-3 bg-hacking-green/10 border border-hacking-green/30 rounded-lg text-hacking-green text-[10px] font-mono uppercase">
                ACCOUNT_CREATED: Conecta el bot (envía /start) y luego solicita tu OTP.
              </div>
            )}
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/50 rounded-lg text-red-500 text-[10px] font-mono uppercase">
                AUTH_FAILURE: {error}
              </div>
            )}

            {step === 'OTP' ? (
              <div className="space-y-2">
                <label className="text-[10px] font-mono text-hacking-green ml-1 uppercase">OTP Code</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    required
                    type="text"
                    placeholder="6-digit code"
                    className="input-hacking w-full pl-12"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={async () => {
                      setLoading(true);
                      setError(null);
                      try {
                        await startOtp();
                      } catch (err: any) {
                        setError(err.message || 'OTP request failed');
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="w-full py-2 border border-dark-border rounded-lg text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-all uppercase tracking-widest font-bold"
                    title="Request new OTP"
                  >
                    Resend OTP
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={async () => {
                      setStep('CREDENTIALS');
                      setOtpCode('');
                      setChallengeId('');
                    }}
                    className="w-full py-2 border border-dark-border rounded-lg text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-all uppercase tracking-widest font-bold"
                    title="Cancel"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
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
              </>
            )}

            <button 
              disabled={loading}
              type="submit" 
              className="btn-primary w-full flex items-center justify-center gap-2 group"
            >
              {loading ? 'AUTHENTICATING...' : step === 'OTP' ? 'VERIFY_OTP' : 'REQUEST_OTP'}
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
