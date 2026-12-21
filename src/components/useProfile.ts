'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export type MyProfile = { id: string; full_name: string; phone: string | null; avatar: string; birthday: string; qr_token: string; role: 'client' | 'admin'; must_change_password: boolean };

/** Exige sesión; si `adminOnly`, exige rol admin (la seguridad real está en RLS, esto es solo navegación). */
export function useProfile(opts: { adminOnly?: boolean } = {}) {
  const router = useRouter();
  const path = usePathname();
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const sb = supabase();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { router.replace('/login'); return; }
    const { data } = await sb.from('profiles')
      .select('id, full_name, phone, avatar, birthday, qr_token, role, must_change_password')
      .eq('id', session.user.id).single();
    if (!data) { await sb.auth.signOut(); router.replace('/login'); return; }
    if (data.must_change_password && path !== '/restablecer') { router.replace('/restablecer'); return; }
    if (opts.adminOnly && data.role !== 'admin') { router.replace('/app'); return; }
    setProfile(data as MyProfile);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  return { profile, loading, reload: load, setProfile };
}
