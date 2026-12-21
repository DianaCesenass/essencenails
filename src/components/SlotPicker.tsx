'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { addDays, dayChip, fmtTime, mxToday, type Slot, type Staff } from '@/lib/types';

type Props = {
  serviceIds: number[];
  maxDays: number;
  staff: Staff[];
  value: Slot | null;
  onChange: (s: Slot | null) => void;
};

export function SlotPicker({ serviceIds, maxDays, staff, value, onChange }: Props) {
  const today = mxToday();
  const days = useMemo(() => Array.from({ length: maxDays + 1 }, (_, i) => addDays(today, i)), [today, maxDays]);
  const [date, setDate] = useState(today);
  const [who, setWho] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const key = serviceIds.slice().sort().join(',');

  useEffect(() => {
    let live = true;
    setSlots(null); setErr(null); onChange(null);
    supabase().rpc('available_slots', { p_date: date, p_service_ids: serviceIds, p_staff: who })
      .then(({ data, error }) => {
        if (!live) return;
        if (error) setErr(error.message); else setSlots((data as Slot[]) ?? []);
      });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, who, key]);

  const groups = useMemo(() => {
    const g: Record<string, Slot[]> = { Mañana: [], Tarde: [], Noche: [] };
    for (const s of slots ?? []) {
      const h = Number(new Date(s.slot_start).toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Mexico_City' }));
      (h < 13 ? g.Mañana : h < 18 ? g.Tarde : g.Noche).push(s);
    }
    return g;
  }, [slots]);

  return (
    <div>
      {staff.length > 1 && (
        <>
          <div className="section-title">¿Con quién?</div>
          <div className="chips">
            <button type="button" className="chip" aria-pressed={who === null} onClick={() => setWho(null)}>Con quien esté libre</button>
            {staff.map((s) => (
              <button type="button" key={s.id} className="chip" aria-pressed={who === s.id} onClick={() => setWho(s.id)}>{s.name}</button>
            ))}
          </div>
        </>
      )}
      <div className="section-title">Día</div>
      <div className="chips">
        {days.map((d) => {
          const c = dayChip(d);
          return (
            <button type="button" key={d} className="chip day" aria-pressed={d === date} onClick={() => setDate(d)}>
              <small>{d === today ? 'hoy' : c.dow}</small><b>{c.day}</b><small>{c.month}</small>
            </button>
          );
        })}
      </div>
      <div className="section-title">Hora</div>
      {err && <div className="msg err">{err}</div>}
      {slots === null && !err && <p className="muted">Buscando horarios…</p>}
      {slots?.length === 0 && <p className="muted">No hay horarios este día. Prueba otro.</p>}
      {Object.entries(groups).map(([label, list]) => list.length > 0 && (
        <div key={label} style={{ marginBottom: 12 }}>
          <div className="muted" style={{ marginBottom: 6 }}>{label}</div>
          <div className="slots">
            {list.map((s) => (
              <button type="button" key={s.slot_start} className="chip"
                      aria-pressed={value?.slot_start === s.slot_start}
                      onClick={() => onChange(s)}>
                {fmtTime(s.slot_start)}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
