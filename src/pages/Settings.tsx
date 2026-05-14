import { useMemo } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Shield, SlidersHorizontal, User } from 'lucide-react';

const Settings = () => {
  const { profile } = useAuth();
  const role = useMemo(() => profile?.role || 'USER', [profile?.role]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <h2 className="text-3xl font-black tracking-tighter uppercase flex items-center gap-3">
          <SlidersHorizontal size={28} className="text-hacking-green" />
          System_Preferences
        </h2>
        <p className="text-gray-500 font-mono text-[10px] uppercase tracking-[0.25em]">Operator settings and module preferences</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-hacking border-hacking-green/10">
          <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2 border-b border-dark-border pb-3 mb-4">
            <User size={14} className="text-hacking-green" />
            Operator_Profile
          </h3>

          <div className="grid grid-cols-2 gap-3 text-[10px] font-mono uppercase tracking-widest">
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
              <div className="text-gray-500">Username</div>
              <div className="text-white font-black mt-1">{profile?.username || 'GUEST'}</div>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
              <div className="text-gray-500">Role</div>
              <div className="text-hacking-green font-black mt-1">{role}</div>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
              <div className="text-gray-500">Plan</div>
              <div className="text-white font-black mt-1">{profile?.subscription_status || 'FREE'}</div>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30">
              <div className="text-gray-500">Telegram</div>
              <div className="text-white font-black mt-1">{profile?.telegram_id || 'Not Linked'}</div>
            </div>
          </div>
        </div>

        <div className="card-hacking border-hacking-green/10">
          <h3 className="font-black uppercase text-[10px] tracking-[0.2em] flex items-center gap-2 border-b border-dark-border pb-3 mb-4">
            <Shield size={14} className="text-hacking-green" />
            Security
          </h3>

          <div className="space-y-3 text-[10px] font-mono uppercase tracking-widest text-gray-500">
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>OTP</span>
              <span className="text-hacking-green font-black">REQUIRED</span>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>Last OTP</span>
              <span className="text-white font-black">{profile?.last_otp_verified_at ? 'OK' : 'NONE'}</span>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>Session</span>
              <span className="text-white font-black">ACTIVE</span>
            </div>
            <div className="p-3 rounded-xl border border-dark-border bg-dark-lighter/30 flex items-center justify-between gap-3">
              <span>Node</span>
              <span className="text-white font-black">FRANKFURT_01</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
