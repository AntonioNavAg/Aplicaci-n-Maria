export const INTERVALO_AVISO = 30 * 60 * 1000;
const destino = 'https://formsubmit.co/ajax/mariadiazrueda20102004@gmail.com';

export async function enviarAvisoChat(usuario, enlace, solicitar = fetch) {
  if (!usuario) throw new Error('Vuelve a iniciar sesión para enviar el aviso.');
  const respuesta = await solicitar(destino, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      Alumno: usuario,
      Mensaje: `Hola, profe. ${usuario} te ha enviado un aviso para que revises vuestra conversación. Entra en la plataforma y abre su chat cuando puedas. Este correo es solo una notificación; responde al alumno desde la plataforma.`,
      Plataforma: enlace,
      _subject: 'AppVideoClases · Un alumno solicita tu atención en el chat',
    }),
  });
  if (respuesta.status >= 500) {
    throw new Error('El servicio de correo está temporalmente fuera de servicio. Tu chat sigue funcionando. Prueba más tarde.');
  }
  if (respuesta.status === 429) {
    throw new Error('El servicio ha recibido demasiados avisos. Espera unos minutos antes de volver a intentarlo.');
  }
  let datos;
  try { datos = await respuesta.json(); }
  catch { throw new Error('El servicio de correo no ha devuelto una respuesta válida. No se puede confirmar el envío.'); }
  if (/activat|confirm.*email|verify.*email/i.test(String(datos.message || ''))) {
    throw new Error('Falta confirmar el correo de la profesora en FormSubmit. Revisa el correo de activación y la carpeta de spam.');
  }
  if (!respuesta.ok || !(datos.success === true || datos.success === 'true')) {
    throw new Error('No se pudo enviar el aviso. Inténtalo de nuevo más tarde.');
  }
}

export function iniciarAvisoChat(esAdmin) {
  const panel = document.getElementById('aviso-chat');
  if (esAdmin || !panel) return;
  panel.classList.remove('oculto');
  const boton = document.getElementById('btn-aviso-chat');
  const estado = document.getElementById('estado-aviso-chat');
  const usuario = sessionStorage.getItem('nombreUsuario');
  const clave = `aviso-chat:${usuario}`;
  let ultimo = 0;
  let enviando = false;
  try { ultimo = Number(localStorage.getItem(clave)) || 0; } catch { /* Almacenamiento opcional. */ }
  function actualizar() {
    const restante = Math.max(0, INTERVALO_AVISO - (Date.now() - ultimo));
    boton.disabled = enviando || restante > 0;
    boton.textContent = enviando ? 'Enviando aviso…' : restante > 0 ? `Nuevo aviso en ${Math.ceil(restante / 60000)} min` : '🔔 Avisar a la profe por correo';
  }
  boton.addEventListener('click', async () => {
    if (enviando || Date.now() - ultimo < INTERVALO_AVISO) return;
    enviando = true;
    estado.textContent = 'Enviando el aviso…';
    actualizar();
    try {
      await enviarAvisoChat(usuario, new URL('menu.html', location.href).href);
      ultimo = Date.now();
      try { localStorage.setItem(clave, String(ultimo)); } catch { /* Se mantiene el plazo en esta página. */ }
      estado.textContent = 'Aviso enviado. La profe recibirá un correo para revisar el chat.';
    } catch (error) {
      estado.textContent = error.name === 'TypeError'
        ? 'No se ha podido conectar con el servicio de correo. Puede estar caído o bloqueado por la conexión. Tu mensaje permanece en el chat.'
        : error.name === 'TimeoutError' || error.name === 'AbortError'
          ? 'El servicio de correo tarda demasiado en responder. No se puede confirmar el envío. Tu mensaje permanece en el chat.'
          : error.message || 'No se pudo confirmar el envío. Tu mensaje permanece en el chat.';
    } finally { enviando = false; actualizar(); }
  });
  window.addEventListener('storage', evento => {
    if (evento.key === clave) { ultimo = Number(evento.newValue) || 0; actualizar(); }
  });
  actualizar();
  const intervalo = setInterval(actualizar, 15000);
  window.addEventListener('pagehide', () => clearInterval(intervalo), { once: true });
}
