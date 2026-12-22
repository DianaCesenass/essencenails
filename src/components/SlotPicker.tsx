'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Empty, Group } from './ui';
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

  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [date]);

  const groups = useMemo(() => {
    const g: Record<string, Slot[]> = { Mañana: [], Tarde: [], Noche: [] };
    for (const s of slots ?? []) {
      const h = Number(new Date(s.slot_start).toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Mexico_City' }));
      (h < 13 ? g.Mañana : h < 18 ? g.Tarde : g.Noche).push(s);
    }
    return g;
  }, [slots]);

  const next = days[days.indexOf(date) + 1];

  return (
    <div>
      {staff.length > 1 && (
        <Group title="¿Con quién?" bare>
          <div className="chips">
            <button type="button" className="chip" aria-pressed={who === null} onClick={() => setWho(null)}>Con quien esté libre</button>
            {staff.map((s) => (
              <button type="button" key={s.id} className="chip" aria-pressed={who === s.id} onClick={() => setWho(s.id)}>{s.name}</button>
            ))}
          </div>
        </Group>
      )}
      <Group title="Día" bare>
        <div className="chips scroll" ref={strip}>
          {days.map((d) => {
            const c = dayChip(d);
            return (
              <button type="button" key={d} className="chip day" aria-pressed={d === date} onClick={() => setDate(d)}>
                <small>{d === today ? 'hoy' : c.dow}</small><b>{c.day}</b><small>{c.month}</small>
              </button>
            );
          })}
        </div>
      </Group>
      <Group title="Hora" bare>
        {err && <div className="msg err" role="alert">{err}</div>}
        {slots === null && !err && <div className="sk" role="status" style={{ height: 100 }}><span className="sr">Buscando horarios…</span></div>}
        {slots?.length === 0 && (
          <div className="box"><Empty icon="clock" title="Sin horarios este día"
            action={next && <button type="button" className="btn line sm" onClick={() => setDate(next)}>Ver el día siguiente</button>}>
            Ya está lleno o no abrimos.</Empty></div>
        )}
        {Object.entries(groups).map(([label, list]) => list.length > 0 && (
          <div key={label}>
            <div className="slot-label">{label}</div>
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
      </Group>
    </div>
  );
}
