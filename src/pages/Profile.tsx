import { useAuth } from '../hooks/useAuth';
import { supabase } from '../utils/supabase';
import { 
  User, 
  Mail, 
  Clock, 
  CheckCircle2, 
  LogOut,
  Camera,
  Shield
} from 'lucide-react';

const Profile = () => {
  const { profile, signOut } = useAuth();

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-10">
      <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
        <div className="relative group">
          <div className="w-24 h-24 rounded-2xl bg-gradient-hacking p-[2px] shadow-[0_0_20px_rgba(0,255,65,0.2)]">
            <div className="w-full h-full bg-dark rounded-[14px] flex items-center justify-center overflow-hidden">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="text-3xl font-black text-hacking-green">{profile?.username?.[0]?.toUpperCase() || 'U'}</span>
              )}
            </div>
          </div>
          <button 
            type="button"
            title="Update Profile Picture"
            className="absolute -bottom-2 -right-2 p-2 bg-dark-lighter border border-dark-border rounded-lg text-gray-400 hover:text-hacking-green transition-colors opacity-0 group-hover:opacity-100 shadow-xl"
          >
            <Camera size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-1">
          <h2 className="text-3xl font-black tracking-tight flex items-center gap-3 uppercase">
            {profile?.username || 'OPERATOR_UNKNOWN'}
            <span className="px-2 py-0.5 bg-hacking-green/10 text-hacking-green text-[10px] rounded border border-hacking-green/20">
              {profile?.subscription_status || 'FREE'}
            </span>
          </h2>
          <p className="text-gray-500 font-mono text-sm flex items-center gap-2">
            <Mail size={14} /> {profile?.id}
          </p>
          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-1 text-[10px] font-mono text-gray-500">
              <Clock size={12} /> Joined {new Date(profile?.created_at || '').toLocaleDateString()}
            </div>
            <div className="flex items-center gap-1 text-[10px] font-mono text-hacking-green">
              <CheckCircle2 size={12} /> Verified Operator
            </div>
          </div>
        </div>

        <button 
          type="button"
          onClick={signOut}
          className="px-4 py-2 border border-red-500/30 text-red-500 hover:bg-red-500/10 rounded-lg text-xs font-bold transition-all flex items-center gap-2 uppercase tracking-widest"
        >
          <LogOut size={16} /> Terminate_Session
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Account Settings */}
        <div className="card-hacking space-y-6">
          <h3 className="font-bold text-sm flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-4">
            <User size={18} className="text-hacking-green" /> Account_Details
          </h3>
          
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-gray-500 uppercase">Username</label>
              <div className="p-3 bg-dark-lighter border border-dark-border rounded-lg text-sm font-mono flex items-center justify-between">
                <span>@{profile?.username || 'UNKNOWN'}</span>
                <User size={14} className="text-gray-600" />
              </div>
            </div>
            
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-gray-500 uppercase">Access</label>
              <div className="flex items-center justify-between p-3 bg-dark-lighter border border-dark-border rounded-lg">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold uppercase">Password</p>
                  <p className="text-[10px] text-gray-600 font-mono">Login with username and password</p>
                </div>
                <Shield size={16} className="text-hacking-green" />
              </div>
            </div>
          </div>
        </div>

        <div className="card-hacking space-y-6">
          <h3 className="font-bold text-sm flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-4">
            <Shield size={18} className="text-hacking-green" /> Account_Status
          </h3>

          <div className="space-y-3 text-[10px] font-mono uppercase tracking-widest text-gray-500">
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>Account ID</span>
              <span className="text-white font-black truncate max-w-[150px]">{profile?.id || '—'}</span>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>Subscription</span>
              <span className="text-hacking-green font-black">{profile?.subscription_status || 'FREE'}</span>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>Credits</span>
              <span className="text-white font-black">{profile?.credits || 0}</span>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>Role</span>
              <span className="text-white font-black">{profile?.role || 'USER'}</span>
            </div>
          </div>
        </div>

        <div className="card-hacking space-y-6 md:col-span-2">
          <h3 className="font-bold text-sm flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-4">
            <User size={18} className="text-hacking-green" /> Telegram_Integration
          </h3>
          
          <div className="space-y-4">
            <div className="p-4 bg-hacking-green/5 border border-hacking-green/20 rounded-xl space-y-3">
              <p className="text-[10px] font-mono text-gray-400 uppercase leading-relaxed">
                Vincule su cuenta de panel al bot de Telegram para acceder a herramientas, checkeos y estado de Gates directamente desde su dispositivo móvil.
              </p>
              
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <label className="text-[10px] font-mono text-hacking-green uppercase">Comando de Vinculación</label>
                  <div className="mt-1 flex items-center justify-between p-3 bg-dark border border-dark-border rounded-lg text-sm font-mono text-white">
                    <span className="select-all">!link {profile?.id}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-primary px-6 h-12 flex items-center justify-center text-xs uppercase tracking-widest mt-5"
                  onClick={() => navigator.clipboard.writeText(`!link ${profile?.id}`)}
                >
                  Copiar Comando
                </button>
              </div>

              <div className="text-[10px] font-mono text-gray-500 uppercase mt-4 flex items-center justify-between border-t border-hacking-green/10 pt-4">
                <span>Bot Oficial: <a href="https://t.me/ExodusCHKBot" target="_blank" rel="noopener noreferrer" className="text-hacking-green hover:underline">@ExodusCHKBot</a></span>
                <label className="flex items-center gap-2 cursor-pointer bg-dark px-3 py-2 rounded-lg border border-hacking-green/20">
                  <input 
                    type="checkbox" 
                    checked={profile?.otp_enabled || false}
                    onChange={async (e) => {
                      if (!profile) return;
                      const next = e.target.checked;
                      await (supabase as any).from('profiles').update({ otp_enabled: next }).eq('id', profile.id);
                    }}
                    className="rounded bg-dark border-dark-border text-hacking-green focus:ring-hacking-green" 
                  />
                  <span className="text-hacking-green font-bold">Activar OTP (Telegram)</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
