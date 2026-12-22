import { LegalPage } from '@/components/LegalPage';

// PLANTILLA: ajusta montos, porcentajes y vigencias a lo que configures en la tabla settings/levels.
export default function Terminos() {
  return (
    <LegalPage title="Términos de Essence Club">
      <ol style={{ paddingLeft: 18 }}>
        <li>Essence Club es un programa gratuito de lealtad de <b>[NOMBRE O RAZÓN SOCIAL]</b> para clientas mayores de 13 años.</li>
        <li>En cada visita registrada con tu QR recibes como saldo un porcentaje del ticket según tu nivel. El saldo se refleja al momento del registro.</li>
        <li>Tu nivel depende del número de visitas en los últimos 12 meses y puede subir o bajar.</li>
        <li>El saldo no es dinero: no se cambia por efectivo, no se transfiere a otra persona y solo se usa en servicios o productos de Essence, hasta el porcentaje del ticket que indique la app.</li>
        <li>El bono de bienvenida se abona una sola vez, en tu primera visita registrada.</li>
        <li>El día de tu cumpleaños se abona a tu monedero un regalo según tu nivel. Los regalos físicos (como el aceite de cutícula del nivel más alto) se entregan en tu siguiente visita durante tu mes de cumpleaños, sujetos a disponibilidad.</li>
        <li>El nail art sencillo gratis aplica a 2 uñas con diseño básico (línea, punto, sticker o piedrita): una vez por mes calendario en el segundo nivel y en cada visita en el nivel más alto. No es acumulable ni canjeable por otro servicio.</li>
        <li><b>Citas.</b> Tu nivel define con cuántos días de anticipación puedes agendar. En tu primera cita, o si faltaste a una cita en el último año, pedimos un anticipo de [MONTO] que se descuenta de tu servicio; si no se recibe en el plazo indicado en la app, el horario se libera.</li>
        <li>Puedes cancelar desde la app hasta [24] horas antes. Si cancelas después o no llegas, el anticipo no se reembolsa. Con más de [15] minutos de retraso podríamos reducir tu servicio o reagendarlo.</li>
        <li>Tu QR es personal. Si crees que alguien lo usa, cámbialo desde tu perfil.</li>
        <li>Essence puede cancelar cuentas con uso indebido o fraudulento y ajustar saldos registrados por error.</li>
        <li>[VIGENCIA DEL SALDO: p. ej. “El saldo no vence mientras tengas al menos una visita cada 12 meses”.]</li>
        <li>Essence puede modificar o terminar el programa avisando con al menos 30 días de anticipación en la app; el saldo vigente podrá usarse durante ese plazo.</li>
      </ol>
      <p className="muted">Dudas: [CORREO O WHATSAPP]</p>
    </LegalPage>
  );
}
