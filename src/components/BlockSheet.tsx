'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Field, Sheet, ask, notify } from './ui';
import { mxDate } from '@/lib/appointments';
import { fmtDay, fmtTime, type Staff } from '@/lib/types';

export type Off = { id: number; staff_id: string | null; starts_at: string; ends_at: string; reason: string | null };

export const offWhen = (o: Off) => {
  const a = mxDate(o.starts_at), b = mxDate(o.ends_at);
  return a === b ? `${fmtDay(o.starts_at)}, ${fmtTime(o.starts_at)} a ${fmtTime(o.ends_at)}` : `${fmtDay(o.starts_at)} ${fmtTime(o.starts_at)} a ${fmtDay(o.ends_at)} ${fmtTime(o.ends_at)}`;
};

/** Quita un bloqueo (pregunta antes). Regresa true si se quitó. */
export async function unblock(id: number) {
  if (!await ask({ title: '¿Quitar este bloqueo?', text: 'Las clientas podrán agendar en ese horario.', ok: 'Quitar bloqueo' })) return false;
  const { error } = await supabase().from('time_off').delete().eq('id', id);
  if (error) notify(error.message, 'err');
  return !error;
}

export function BlockSheet({ date, staff, onClose, onDone }: { date: string; staff: Staff[]; onClose: () => void; onDone: () => void }) {
  const [blk, setBlk] = useState({ date, from: '10:00', to: '19:00', staff: '', reason: '' });
  const [all, setAll] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!all && blk.to <= blk.from) return setErr('La hora de fin debe ser después de la de inicio.');
    setBusy(true); setErr(null);
    const at = (t: string) => new Date(`${blk.date}T${t}-06:00`).toISOString();
    const { error } = await supabase().from('time_off').insert({
      staff_id: blk.staff || null,
      starts_at: at(all ? '00:00:00' : `${blk.from}:00`),
      ends_at: at(all ? '23:59:00' : `${blk.to}:00`),
      reason: blk.reason.trim() || null,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    onDone();
    notify('Horario bloqueado. Las citas que ya estaban en ese rango no se mueven.');
  };

  return (
    <Sheet title="Bloquear horario" onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <Field label="Día"><input type="date" required value={blk.date} onChange={(e) => setBlk({ ...blk, date: e.target.value })} /></Field>
        <label className="check-row"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /><span>Todo el día</span></label>
        {!all && (
          <div className="two">
            <Field label="Desde"><input type="time" required value={blk.from} onChange={(e) => setBlk({ ...blk, from: e.target.value })} /></Field>
            <Field label="Hasta"><input type="time" required value={blk.to} onChange={(e) => setBlk({ ...blk, to: e.target.value })} /></Field>
          </div>
        )}
        {staff.length > 1 && (
          <Field label="Para quién">
            <select value={blk.staff} onChange={(e) => setBlk({ ...blk, staff: e.target.value })}>
              <option value="">Todo el local</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Motivo (opcional)" hint="Solo lo ves tú."><input maxLength={80} value={blk.reason} onChange={(e) => setBlk({ ...blk, reason: e.target.value })} /></Field>
        {err && <div className="msg err" role="alert">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Bloquear'}</button>
      </form>
    </Sheet>
  );
}
