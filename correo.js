import { EMAILJS_CONFIG } from './correo-config.js';

export function correoConfigurado(config = EMAILJS_CONFIG) {
  return ['serviceId', 'templateId', 'publicKey'].every(clave => typeof config[clave] === 'string' && config[clave].trim());
}

export async function enviarCorreo({ alumno, mensaje, plataforma, asunto }, solicitar = fetch, config = EMAILJS_CONFIG) {
  if (!correoConfigurado(config)) throw new Error('El correo está pendiente de configuración. Contacta con la profesora o utiliza el chat.');
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 20000);
  try {
    const respuesta = await solicitar('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controlador.signal,
      body: JSON.stringify({
        service_id: config.serviceId,
        template_id: config.templateId,
        user_id: config.publicKey,
        template_params: { alumno, mensaje, plataforma, asunto },
      }),
    });
    if (respuesta.status === 429) throw new Error('Se ha alcanzado un límite del servicio de correo. Prueba más tarde o contacta con la profesora por el chat.');
    if ([400, 401, 403, 404, 422].includes(respuesta.status)) throw new Error('Es necesario revisar la conexión y la plantilla de EmailJS. Avisa a la profesora desde el chat.');
    if (respuesta.status >= 500) throw new Error('El servicio de correo está temporalmente fuera de servicio. Prueba más tarde.');
    if (!respuesta.ok || (await respuesta.text()).trim() !== 'OK') throw new Error('El servicio no ha confirmado el envío. Tu mensaje del chat no se ha perdido.');
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('El servicio tarda demasiado en responder. No se puede confirmar el envío.');
    if (error.name === 'TypeError') throw new Error('No se ha podido conectar con EmailJS. Comprueba tu conexión o prueba más tarde.');
    throw error;
  } finally { clearTimeout(temporizador); }
}