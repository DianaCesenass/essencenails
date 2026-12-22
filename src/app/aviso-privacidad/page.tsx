import { LegalPage } from '@/components/LegalPage';

// Falta la calle y el número del salón. Revisar contra la ley vigente.
export default function Aviso() {
  return (
    <LegalPage title="Aviso de privacidad">
      <p><b>Essence Nails</b> (“Essence”), con domicilio en Col. Hipódromo, Durango, Dgo., México, es responsable del tratamiento de tus datos personales.</p>
      <h3>Datos que recabamos</h3>
      <p>Nombre, correo electrónico, celular (opcional), fecha de nacimiento, citas e historial de visitas, montos de tickets y saldo de cashback. No recabamos datos personales sensibles.</p>
      <h3>Finalidades primarias (necesarias)</h3>
      <ul>
        <li>Crear y administrar tu cuenta en el programa Essence Club.</li>
        <li>Registrar tus visitas, calcular tu nivel y tu cashback, y permitir canjes.</li>
        <li>Agendar tus citas y avisarte sobre ellas.</li>
        <li>Identificarte en el local mediante tu código QR.</li>
      </ul>
      <h3>Finalidades secundarias</h3>
      <ul>
        <li>Felicitarte y ofrecerte un detalle en tu cumpleaños.</li>
        <li>Enviarte promociones por WhatsApp o notificaciones.</li>
      </ul>
      <p>Si no deseas que tus datos se usen para las finalidades secundarias, escribe por WhatsApp al <b>618 270 9386</b>. Negarte no afecta tu participación en el programa.</p>
      <h3>Encargados y transferencias</h3>
      <p>Tus datos se almacenan en servidores de Supabase Inc. y la app se sirve mediante Cloudflare, Inc., que actúan como encargados por cuenta de Essence. No transferimos tus datos a terceros sin tu consentimiento, salvo las excepciones previstas por la ley.</p>
      <h3>Derechos ARCO y revocación</h3>
      <p>Puedes acceder, rectificar, cancelar u oponerte al tratamiento de tus datos, o revocar tu consentimiento, enviando tu solicitud por WhatsApp al <b>618 270 9386</b> con tu nombre, correo de la cuenta y la descripción de lo que solicitas. Responderemos en los plazos que marca la ley. Nombre, celular e ícono los puedes cambiar tú misma en tu perfil.</p>
      <h3>Seguridad</h3>
      <p>Tu contraseña se guarda cifrada y nadie de Essence puede verla. Cada clienta solo puede consultar su propia información.</p>
      <h3>Cambios</h3>
      <p>Cualquier cambio a este aviso se publicará en esta misma página. Última actualización: 21 de diciembre de 2026.</p>
    </LegalPage>
  );
}
