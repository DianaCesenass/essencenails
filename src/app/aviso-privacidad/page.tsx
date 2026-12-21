import { LegalPage } from '@/components/LegalPage';

// PLANTILLA: sustituye lo que está [ENTRE CORCHETES] y revísala contra la ley vigente antes de publicar.
export default function Aviso() {
  return (
    <LegalPage title="Aviso de privacidad">
      <p><b>[NOMBRE O RAZÓN SOCIAL]</b> (“Essence”), con domicilio en <b>[DOMICILIO COMPLETO]</b>, es responsable del tratamiento de tus datos personales.</p>
      <h3>Datos que recabamos</h3>
      <p>Nombre, correo electrónico, celular (opcional), fecha de nacimiento, e historial de visitas, montos de tickets y saldo de cashback. No recabamos datos personales sensibles.</p>
      <h3>Finalidades primarias (necesarias)</h3>
      <ul>
        <li>Crear y administrar tu cuenta en el programa Essence Club.</li>
        <li>Registrar tus visitas, calcular tu nivel y tu cashback, y permitir canjes.</li>
        <li>Identificarte en el local mediante tu código QR.</li>
      </ul>
      <h3>Finalidades secundarias</h3>
      <ul>
        <li>Felicitarte y ofrecerte un detalle en tu cumpleaños.</li>
        <li>Enviarte promociones por WhatsApp o correo.</li>
      </ul>
      <p>Si no deseas que tus datos se usen para las finalidades secundarias, escribe a <b>[CORREO DE PRIVACIDAD]</b>. Negarte no afecta tu participación en el programa.</p>
      <h3>Encargados y transferencias</h3>
      <p>Tus datos se almacenan en servidores de Supabase Inc. y la app se sirve mediante <b>[PROVEEDOR DE HOSTING]</b>, que actúan como encargados por cuenta de Essence. No transferimos tus datos a terceros sin tu consentimiento, salvo las excepciones previstas por la ley.</p>
      <h3>Derechos ARCO y revocación</h3>
      <p>Puedes acceder, rectificar, cancelar u oponerte al tratamiento de tus datos, o revocar tu consentimiento, enviando tu solicitud a <b>[CORREO DE PRIVACIDAD]</b> con tu nombre, correo de la cuenta y la descripción de lo que solicitas. Responderemos en los plazos que marca la ley. Nombre, celular e ícono los puedes cambiar tú misma en tu perfil.</p>
      <h3>Seguridad</h3>
      <p>Tu contraseña se guarda cifrada y nadie de Essence puede verla. Cada clienta solo puede consultar su propia información.</p>
      <h3>Cambios</h3>
      <p>Cualquier cambio a este aviso se publicará en esta misma página. Última actualización: <b>[FECHA]</b>.</p>
    </LegalPage>
  );
}
