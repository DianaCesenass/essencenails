'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Icon } from './Icon';
import { Empty, Group } from './ui';
import { addDays, dayChip, fmtDay, fmtTime, mxToday, type Slot, type Staff } from '@/lib/types';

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
  const [first, setFirst] = useState<Slot | null>(null);   // la hora libre más próxima
  const [seeking, setSeeking] = useState(true);
  const key = serviceIds.slice().sort().join(',');

  /** Primer día con lugar a partir de una fecha (o null si ya no hay en los días que puede agendar) */
  const seek = async (from: string) => {
    for (const d of days.slice(Math.max(0, days.indexOf(from)))) {
      const { data, error } = await supabase().rpc('available_slots', { p_date: d, p_service_ids: serviceIds, p_staff: who });
      if (error) return null;
      if ((data as Slot[])?.length) return { d, slot: (data as Slot[])[0] };
    }
    return null;
  };
  useEffect(() => {
    let live = true;
    setFirst(null); setSeeking(true);
    seek(today).then((hit) => { if (!live) return; setSeeking(false); if (hit) { setFirst(hit.slot); setDate(hit.d); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, key]);
  const keep = useRef<Slot | null>(null);   // hora elegida que debe sobrevivir al cambio de día
  const [none, setNone] = useState(false);
  const jump = async () => { setSeeking(true); const hit = await seek(addDays(date, 1)); setSeeking(false); if (hit) setDate(hit.d); else setNone(true); };
  useEffect(() => { setNone(false); }, [date, who, key]);

  useEffect(() => {
    let live = true;
    setSlots(null); setErr(null); onChange(keep.current); keep.current = null;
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

  const take = () => {
    if (!first) return;
    const d = new Date(first.slot_start).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
    if (d === date) onChange(first); else { keep.current = first; setDate(d); }
  };

  const opening = seeking && !first && !none;   // aún buscando el primer día con lugar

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
      {first && value?.slot_start !== first.slot_start && (
        <button type="button" className="soon" onClick={take}>
          <span>Lo más pronto<b>{fmtDay(first.slot_start)}, {fmtTime(first.slot_start)}</b></span><Icon name="right" />
        </button>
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
        {(slots === null || opening) && !err && <div className="sk" role="status" style={{ height: 100 }}><span className="sr">Buscando horarios…</span></div>}
        {slots?.length === 0 && !opening && (
          <Empty icon="clock" title={none ? 'No quedan horarios más adelante' : 'Este día no tengo lugar'}
            action={!none && <button type="button" className="btn line sm" disabled={seeking} onClick={jump}>{seeking ? 'Buscando…' : 'Ver el siguiente día con lugar'}</button>}>
            {none ? 'Escríbeme por WhatsApp y te busco un espacio.' : 'Está lleno o no abro.'}</Empty>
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
