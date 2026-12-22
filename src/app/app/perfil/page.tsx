'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/components/useProfile';
import { Tabs } from '@/components/Tabs';
import { Icon } from '@/components/Icon';
import { Field, Group, Item, Lead, PageHead, PageSkeleton, ask, notify } from '@/components/ui';
import { AVATARS, waLink } from '@/lib/types';
import { PushRow } from '@/components/PushRow';
import { signOut } from '@/lib/push';

export default function Perfil() {
  const router = useRouter();
  const { profile, loading, reload } = useProfile();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatar, setAvatar] = useState('nails');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) { setName(profile.full_name); setPhone(profile.phone ?? ''); setAvatar(profile.avatar); }
  }, [profile]);

  if (loading || !profile) return <PageSkeleton />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = phone.replace(/\D/g, '');
    if (p && p.length !== 10) return setMsg('El celular debe tener 10 dígitos.');
    setMsg(null);
    const { error } = await supabase().from('profiles')
      .update({ full_name: name.trim(), phone: p || null, avatar }).eq('id', profile.id);
    if (error) setMsg('No se pudo guardar. Intenta de nuevo.'); else notify('Cambios guardados.');
    if (!error) reload();
  };

  const newQr = async () => {
    if (!await ask({ title: '¿Cambiar tu código QR?', text: 'El anterior dejará de funcionar. Tu saldo y tus visitas no cambian.', ok: 'Cambiar código' })) return;
    const { error } = await supabase().rpc('regenerate_qr');
    if (error) notify('No se pudo cambiar el código.', 'err'); else notify('Tu código ya es nuevo.');
    reload();
  };

  const logout = async () => { await signOut(); router.replace('/'); };
  const wa = process.env.NEXT_PUBLIC_WHATSAPP;
  const bday = new Date(profile.birthday + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });

  const dirty = name !== profile.full_name || phone !== (profile.phone ?? '') || avatar !== profile.avatar;

  return (
    <main className="wrap">
      <PageHead title="Perfil" />
      <div className="cols">
        <Group title="Tus datos">
          <form className="stack" onSubmit={save}>
            <Field label="Nombre"><input value={name} minLength={2} maxLength={80} required autoComplete="name" onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Celular" hint="10 dígitos"><input type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
            <Field label="Cumpleaños" hint="No se puede cambiar."><input value={bday} disabled /></Field>
            <div role="group" aria-label="Tu ícono">
              <span className="legend">Tu ícono</span>
              <div className="avatars">
                {Object.entries(AVATARS).map(([k, v]) => (
                  <button type="button" key={k} aria-pressed={avatar === k} aria-label={k} onClick={() => setAvatar(k)}>{v}</button>
                ))}
              </div>
            </div>
            {msg && <div className="msg err" role="alert">{msg}</div>}
            <button className="btn" disabled={!dirty}>Guardar cambios</button>
          </form>
        </Group>
        <div>
          <Group title="Avisos y seguridad" flush>
            <ul className="rows">
              <li>
                <PushRow title="Avisos de tus citas" sub="Cuando la confirmemos, un día antes, cuando toque retoque y si estás por bajar de nivel." />
              </li>
              <li><Item lead={<Lead icon="qr" />} title="Cambiar mi código QR" sub="Si alguien le tomó foto." onClick={newQr} /></li>
            </ul>
          </Group>
          <Group title="Essence" flush>
            <ul className="rows">
              {wa && <li><Item lead={<Lead icon="chat" />} title="Escríbenos por WhatsApp" external href={waLink(wa, `Hola, soy ${profile.full_name}.`)} /></li>}
              <li><Item lead={<Lead icon="doc" />} title="Aviso de privacidad" href="/aviso-privacidad" /></li>
              <li><Item lead={<Lead icon="doc" />} title="Términos del programa" href="/terminos" /></li>
            </ul>
          </Group>
          <button type="button" className="btn line" onClick={logout}><Icon name="exit" />Cerrar sesión</button>
        </div>
      </div>
      <Tabs qr={profile.qr_token} />
    </main>
  );
}
