import { createContext, useContext, useEffect, useState, ReactNode, FC } from 'react';
import { supabase, type Profile } from '../utils/supabase';
import { User } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const ensureProfile = async (u: User) => {
    const email = String(u.email || '');
    const username = email.includes('@') ? email.split('@')[0].toLowerCase() : 'operator';

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', u.id)
      .single();

    if (!error && data) {
      setProfile(data);
      return;
    }

    const code = String((error as any)?.code || '');
    const isMissing = code === 'PGRST116';

    const payload: Partial<Profile> & { id: string; username: string; telegram_id: string } = {
      id: u.id,
      username,
      telegram_id: username,
      balance: 0,
      subscription_status: 'FREE',
      credits: 0,
      otp_enabled: false,
      role: 'USER',
    };

    if (isMissing) {
      await supabase.from('profiles').upsert([payload], { onConflict: 'id' });
      const next = await supabase.from('profiles').select('*').eq('id', u.id).single();
      if (!next.error && next.data) {
        setProfile(next.data as Profile);
        return;
      }
    }

    setProfile({
      id: u.id,
      username,
      telegram_id: username,
      balance: 0,
      subscription_status: 'FREE',
      credits: 0,
      otp_enabled: false,
      role: 'USER',
      created_at: new Date().toISOString(),
    } as Profile);
  };

  useEffect(() => {
    // Check active sessions
    supabase.auth.getSession().then((result: any) => {
      const session = result.data?.session;
      setUser(session?.user ?? null);
      if (session?.user) ensureProfile(session.user);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription: authSubscription } } = supabase.auth.onAuthStateChange((_event: string, session: any) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        ensureProfile(session.user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      authSubscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    // Real-time profile subscription
    let profileSubscription: any = null;

    if (user) {
      const channel = supabase.channel(`public:profiles:id=eq.${user.id}`);
      if (channel && channel.on) {
        profileSubscription = channel
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'profiles',
              filter: `id=eq.${user.id}`,
            },
            (payload: any) => {
              setProfile(payload.new as Profile);
            }
          )
          .subscribe();
      }
    }

    return () => {
      if (profileSubscription) profileSubscription.unsubscribe();
    };
  }, [user?.id]);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (!error && data) {
      setProfile(data);
    }
  };

  const refreshProfile = async () => {
    if (user) await fetchProfile(user.id);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
