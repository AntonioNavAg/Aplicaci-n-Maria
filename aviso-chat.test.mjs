import test from 'node:test';
import assert from 'node:assert/strict';
import { enviarAvisoChat } from './aviso-chat.js';
import { enviarCorreo, correoConfigurado } from './correo.js';
const config = { serviceId: 'service_prueba', templateId: 'template_prueba', publicKey: 'publica_prueba' };

test('EmailJS recibe un aviso con plantilla y sin contraseña ni destinatario manipulable', async () => {
  let cuerpo;
  await enviarAvisoChat('alumno', 'https://aula.example/menu.html', async (url, opciones) => {
    assert.equal(url, 'https://api.emailjs.com/api/v1.0/email/send');
    cuerpo = JSON.parse(opciones.body);
    return { ok: true, status: 200, text: async () => 'OK' };
  }, config);
  assert.equal(cuerpo.template_params.alumno, 'alumno');
  assert.equal(cuerpo.template_params.plataforma, 'https://aula.example/menu.html');
  assert.equal(cuerpo.template_id, config.templateId);
  assert.equal(Object.hasOwn(cuerpo, 'accessToken'), false);
  assert.equal(Object.hasOwn(cuerpo.template_params, 'to_email'), false);
});
test('no solicita el envío mientras falte configurar la cuenta', async () => {
  assert.equal(correoConfigurado(), false);
  await assert.rejects(enviarAvisoChat('alumno', '', () => assert.fail('No debe enviar')), /pendiente de configuración/);
});
test('no acepta una respuesta inesperada como éxito', async () => {
  await assert.rejects(enviarAvisoChat('alumno', '', async () => ({ ok: true, status: 200, text: async () => '<html>Error</html>' }), config), /no ha confirmado/);
});
test('distingue cuota, configuración y caída del proveedor', async () => {
  for (const [status, mensaje] of [[429,/límite/], [403,/plantilla/], [503,/fuera de servicio/]]) {
    await assert.rejects(enviarAvisoChat('alumno','', async()=>({ok:false,status}),config), mensaje);
  }
});
test('informa de errores de conexión y tiempos de espera', async () => {
  await assert.rejects(enviarAvisoChat('alumno','', async()=>{ throw new TypeError('fetch'); },config), /conectar con EmailJS/);
  await assert.rejects(enviarAvisoChat('alumno','', async()=>{ throw new DOMException('timeout','AbortError'); },config), /demasiado/);
});
test('las dudas usan el mismo servicio y conservan su texto', async () => {
  await enviarCorreo({alumno:'ana', mensaje:'Mi duda', plataforma:'https://aula.example', asunto:'Duda'}, async (_url,opciones)=>{
    assert.equal(JSON.parse(opciones.body).template_params.mensaje,'Mi duda');
    return {ok:true,status:200,text:async()=>'OK'};
  },config);
});
test('no envía un aviso sin identificar al alumno', async () => {
  await assert.rejects(enviarAvisoChat('', '', () => assert.fail('No debe enviar'),config));
});