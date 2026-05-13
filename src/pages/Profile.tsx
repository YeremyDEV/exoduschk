import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import { 
  User, 
  Shield, 
  Key, 
  Smartphone, 
  Mail, 
  Clock, 
  CheckCircle2, 
  AlertTriangle,
  LogOut,
  Camera,
  Save
} from 'lucide-react';
import { supabase } from '../utils/supabase';

const Profile = () => {
  const { profile, user, signOut, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  
  // Form states
  const [newPassword, setNewPassword] = useState('');

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      setMessage({ type: 'success', text: 'Password updated successfully' });
      setNewPassword('');
    }
    setLoading(false);
  };

  const toggleOtp = async () => {
    if (!profile) return;
    
    const newValue = !profile.otp_enabled;
    const { error } = await supabase
      .from('profiles')
      .update({ otp_enabled: newValue })
      .eq('id', profile.id);

    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      setMessage({ type: 'success', text: `OTP ${newValue ? 'enabled' : 'disabled'} successfully` });
      refreshProfile();
    }
  };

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
            <Mail size={14} /> {user?.email}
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

      {message && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-xl border flex items-center gap-3 ${
            message.type === 'success' 
              ? 'bg-hacking-green/10 border-hacking-green/30 text-hacking-green' 
              : 'bg-red-500/10 border-red-500/30 text-red-500'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span className="text-xs font-mono uppercase tracking-tight">{message.text}</span>
        </motion.div>
      )}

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
              <label className="text-[10px] font-mono text-gray-500 uppercase">Two-Factor_Auth (OTP)</label>
              <div className="flex items-center justify-between p-3 bg-dark-lighter border border-dark-border rounded-lg">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold uppercase">Multi-Level Security</p>
                  <p className="text-[10px] text-gray-600 font-mono">Require code via Telegram</p>
                </div>
                <button 
                  type="button"
                  onClick={toggleOtp}
                  title={profile?.otp_enabled ? "Disable OTP" : "Enable OTP"}
                  className={`w-10 h-5 rounded-full transition-colors relative ${profile?.otp_enabled ? 'bg-hacking-green' : 'bg-gray-700'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${profile?.otp_enabled ? 'left-6' : 'left-1'}`} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Security / Password */}
        <div className="card-hacking space-y-6">
          <h3 className="font-bold text-sm flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-4">
            <Shield size={18} className="text-hacking-green" /> Security_Ciphers
          </h3>
          
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-gray-500 uppercase">New_Access_Key</label>
              <div className="relative">
                <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                <input 
                  type="password" 
                  placeholder="Enter new cipher"
                  className="input-hacking w-full pl-12 text-sm"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>
            
            <button 
              disabled={loading || !newPassword}
              type="submit"
              title="Update Access Key"
              className="btn-primary w-full py-2 flex items-center justify-center gap-2 text-xs uppercase tracking-widest disabled:opacity-50"
            >
              <Save size={16} /> Update_Security_Level
            </button>
            
            <p className="text-[10px] text-gray-600 font-mono text-center leading-relaxed">
              Updating your access key will terminate all other active sessions for security purposes.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Profile;
