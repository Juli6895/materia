/**
 * MATERIA — Receptor del formulario de contacto
 * Guarda cada mensaje en la hoja "Contactos" y envía un aviso a tu correo.
 *
 * Instalación: Extensiones → Apps Script en tu hoja de Google, pega este código,
 * guarda e implementa como "Aplicación web" (ver instrucciones en el chat).
 */

const EMAIL_DESTINO = 'contacto@lakaja.co';
const NOMBRE_HOJA = 'Contactos';
const COLUMNAS = ['Fecha', 'Nombre', 'Empresa', 'Correo', 'Presupuesto', 'Idea', 'Aceptó términos', 'Estado'];

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Trampa anti-spam: los humanos no ven este campo; los robots lo llenan.
  if (p.sitio_web) return responder({ ok: true });

  // Validación mínima
  if (!p.nombre || !p.idea || !esCorreo(p.correo)) return responder({ ok: false, error: 'datos incompletos' });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const hoja = obtenerHoja();
    hoja.appendRow([
      new Date(),
      limpiar(p.nombre, 120),
      limpiar(p.empresa, 120),
      limpiar(p.correo, 160),
      limpiar(p.presupuesto, 60),
      limpiar(p.idea, 5000),
      p.acepto ? 'Sí' : 'No',
      'Nuevo'
    ]);
  } finally {
    lock.releaseLock();
  }

  MailApp.sendEmail({
    to: EMAIL_DESTINO,
    replyTo: p.correo,
    name: 'Materia · Sitio web',
    subject: 'Nueva idea para materializar — ' + limpiar(p.nombre, 80),
    body:
      'Llegó un nuevo contacto desde el sitio de Materia.\n\n' +
      'Nombre: ' + p.nombre + '\n' +
      'Empresa: ' + (p.empresa || '—') + '\n' +
      'Correo: ' + p.correo + '\n' +
      'Presupuesto: ' + (p.presupuesto || '—') + '\n\n' +
      'Idea:\n' + p.idea + '\n\n' +
      'Responde este correo para escribirle directamente.\n' +
      'Todos los contactos: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl()
  });

  return responder({ ok: true });
}

// Permite comprobar en el navegador que la aplicación está publicada.
function doGet() {
  return responder({ ok: true, servicio: 'Materia · formulario' });
}

function obtenerHoja() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = libro.getSheetByName(NOMBRE_HOJA);
  if (!hoja) {
    hoja = libro.insertSheet(NOMBRE_HOJA);
    hoja.appendRow(COLUMNAS);
    hoja.setFrozenRows(1);
    hoja.getRange(1, 1, 1, COLUMNAS.length).setFontWeight('bold').setBackground('#121110').setFontColor('#F4EFE6');
    hoja.setColumnWidth(6, 420);
  }
  return hoja;
}

// Recorta el texto y evita que una celda se interprete como fórmula.
function limpiar(valor, max) {
  const texto = String(valor || '').trim().slice(0, max);
  return /^[=+\-@]/.test(texto) ? "'" + texto : texto;
}

function esCorreo(valor) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(valor || ''));
}

function responder(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

// Ejecuta esta función una vez desde el editor para autorizar los permisos
// y crear la hoja "Contactos". Te llegará un correo de prueba.
function probar() {
  doPost({ parameter: { nombre: 'Prueba', empresa: 'Materia', correo: EMAIL_DESTINO, presupuesto: 'Aún no lo sé', idea: 'Mensaje de prueba del formulario', acepto: 'on' } });
}
