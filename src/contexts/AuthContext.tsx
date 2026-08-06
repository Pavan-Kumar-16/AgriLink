import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, AuthError } from '@supabase/supabase-js';
import { supabase, Profile, UserRole, isDemoMode } from '../lib/supabase';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isDemoMode: boolean;
  signUp: (email: string, password: string, fullName: string, role: UserRole, phone?: string) => Promise<{ error: Error | null; data?: any }>;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }: any) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        loadProfile(session.user.id, session.user.user_metadata);
      } else {
        setLoading(false);
      }
    }).catch((err: any) => {
      console.error('Error loading Supabase session, running in fallback mode:', err);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, session: any) => {
      (async () => {
        try {
          setUser(session?.user ?? null);
          if (session?.user) {
            await loadProfile(session.user.id, session.user.user_metadata);
          } else {
            setProfile(null);
            setLoading(false);
          }
        } catch (err: any) {
          console.error('Error on auth state change:', err);
          setLoading(false);
        }
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  async function loadProfile(userId: string, userMetadata?: any) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;
      
      if (data) {
        setProfile(data);
      } else if (userMetadata) {
        const role = userMetadata.role || 'farmer';
        const fullName = userMetadata.full_name || '';
        const phone = userMetadata.phone || null;

        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert({
            id: userId,
            role,
            full_name: fullName,
            phone,
          })
          .select()
          .single();

        if (createError) throw createError;

        if (role === 'farmer') {
          await supabase.from('farmers').insert({
            user_id: userId,
          });
        }

        setProfile(newProfile);
      } else {
        setProfile(null);
      }
    } catch (error) {
      console.error('Error loading or creating profile:', error);
    } finally {
      setLoading(false);
    }
  }

  async function signUp(
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string
  ): Promise<{ error: Error | null; data?: any }> {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role,
            phone: phone || null,
          }
        }
      });

      if (error) return { error };
      if (!data.user) return { error: new Error('User creation failed') };

      // Try to create the profile record immediately (succeeds if user is authenticated/email verification is disabled)
      try {
        const { error: profileError } = await supabase
          .from('profiles')
          .insert({
            id: data.user.id,
            role,
            full_name: fullName,
            phone: phone || null,
          });

        if (profileError) {
          // If it fails due to RLS/authorization (e.g. email verification is required),
          // we catch it and will let the first-login fallback handle it.
          if (profileError.code !== '42501') {
            throw profileError;
          }
        } else if (role === 'farmer') {
          const { error: farmerError } = await supabase.from('farmers').insert({
            user_id: data.user.id,
          });
          if (farmerError && farmerError.code !== '42501') {
            throw farmerError;
          }
        }
      } catch (insertError) {
        console.warn('Could not insert profile immediately (awaiting email confirmation):', insertError);
      }

      return { error: null, data };
    } catch (error: any) {
      return { error: new Error(error?.message || 'An unexpected error occurred') };
    }
  }

  async function signIn(email: string, password: string): Promise<{ error: AuthError | null }> {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  async function updateProfile(updates: Partial<Profile>): Promise<{ error: Error | null }> {
    if (!user) return { error: new Error('No user logged in') };

    try {
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id);

      if (error) throw error;

      if (profile) {
        setProfile({ ...profile, ...updates });
      }

      return { error: null };
    } catch (error: any) {
      return { error: new Error(error?.message || 'Failed to update profile') };
    }
  }

  const value = {
    user,
    profile,
    loading,
    signUp,
    signIn,
    signOut,
    updateProfile,
    isDemoMode,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
