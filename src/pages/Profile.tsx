import { useAuth } from '../hooks/useAuth';
import { 
  User, 
  Smartphone, 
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
            <Mail size={14} /> {profile?.telegram_id}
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
              <label className="text-[10px] font-mono text-gray-500 uppercase">Telegram_Link</label>
              <div className="p-3 bg-dark-lighter border border-dark-border rounded-lg text-sm font-mono flex items-center justify-between">
                <span>@{profile?.telegram_id || 'Not Linked'}</span>
                <Smartphone size={14} className="text-gray-600" />
              </div>
            </div>
            
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-gray-500 uppercase">OTP</label>
              <div className="flex items-center justify-between p-3 bg-dark-lighter border border-dark-border rounded-lg">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold uppercase">Required</p>
                  <p className="text-[10px] text-gray-600 font-mono">Codes are delivered by Telegram bot</p>
                </div>
                <Shield size={16} className="text-hacking-green" />
              </div>
            </div>
          </div>
        </div>

        <div className="card-hacking space-y-6">
          <h3 className="font-bold text-sm flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-4">
            <Shield size={18} className="text-hacking-green" /> Telegram_Status
          </h3>

          <div className="space-y-3 text-[10px] font-mono uppercase tracking-widest text-gray-500">
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>Connected</span>
              <span className={(profile as any)?.telegram_verified ? 'text-hacking-green font-black' : 'text-gray-400 font-black'}>
                {(profile as any)?.telegram_verified ? 'YES' : 'NO'}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>Last OTP</span>
              <span className="text-white font-black">
                {profile?.last_otp_verified_at ? new Date(profile.last_otp_verified_at).toLocaleString() : 'NONE'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
