import { LIGHT_LABEL, money0, type Goals, type Light } from '@/lib/finance';

const STEPS = [['keep', 'Mínimo', 'yellow'], ['gain', 'Sueldo', 'green'], ['strong', 'Lo ideal', 'top']] as const;

/** Avance contra las tres metas: barra con marcas y lo que falta para cada una */
export function GoalTrack({ have, goals, light, citas }: { have: number; goals: Goals; light: Light; citas: (v: number) => number }) {
  const max = Math.max(goals.strong, have, 1);
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <div className="stack">
      <div className="track" aria-hidden>
        <div className="fill" style={{ width: pct(have), background: `var(--l-${light === 'off' ? 'red' : light})` }} />
        {STEPS.slice(0, 2).map(([k]) => <div key={k} className="mark" style={{ left: pct(goals[k]) }} />)}
      </div>
      <div className="goals">
        {STEPS.map(([k, label, l]) => {
          const left = goals[k] - have;
          return (
            <div key={k}>
              <span className="n"><span className={`light ${left <= 0 ? l : ''}`} />{label}</span>
              <b>{money0(goals[k])}</b>
              {left <= 0 ? 'Lograda' : `Faltan ${citas(left)} ${citas(left) === 1 ? 'cita' : 'citas'}`}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const Verdict = ({ light, children }: { light: Light; children?: React.ReactNode }) => (
  <div className={`verdict ${light}`}><span className={`light ${light}`} />{children ?? LIGHT_LABEL[light]}</div>
);
