/**
 * MATERIA — Receptor del formulario de contacto
 * Guarda cada mensaje en la hoja "Contactos" y envía un aviso a tu correo.
 *
 * Instalación: Extensiones → Apps Script en tu hoja de Google, pega este código,
 * guarda e implementa como "Aplicación web" (ver instrucciones en el chat).
 */

const EMAIL_DESTINO = 'contacto@lakaja.co';
const NOMBRE_HOJA = 'Contactos';
const COLUMNAS = ['Fecha', 'Nombre', 'Empresa', 'Correo', 'Presupuesto', 'Idea', 'Aceptó términos', 'Estado',
  // Agregadas después, siempre al final para no mover las anteriores
  'Empresa constituida', 'Tiempo de constituida', 'Objeto social principal', 'Tipo de proyecto',
  'Tiene página web', 'Página web', 'Tiene algo iniciado', 'Avance (%)', 'Qué tienen hoy'];
const COL_AVANCE = COLUMNAS.indexOf('Avance (%)') + 1;

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Conteo anónimo de visitas del sitio (sin cookies ni datos personales).
  if (p.evento) {
    if (p.evento === 'visita' || p.evento === 'agenda') registrarEvento(p.evento);
    return responder({ ok: true });
  }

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
      'Nuevo',
      limpiar(p.constituida, 20),
      limpiar(p.tiempo, 40),
      limpiar(p.objetoSocial, 500),
      limpiar(p.tipoProyecto, 80),
      limpiar(p.tieneWeb, 5),
      limpiar(p.web, 300),
      limpiar(p.iniciado, 5),
      p.iniciado === 'Sí' ? Math.min(100, Math.max(0, Number(p.avance) || 0)) / 100 : '',
      limpiar(p.queTienen, 2000)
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
      resumenEmpresa(p) +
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
    hoja.getRange(2, COL_AVANCE, 999).setNumberFormat('0%');
  } else if (hoja.getLastColumn() < COLUMNAS.length) {
    // La pestaña se creó con una versión anterior: agrega las columnas nuevas al final.
    const n = hoja.getLastColumn();
    hoja.getRange(1, n + 1, 1, COLUMNAS.length - n).setValues([COLUMNAS.slice(n)])
      .setFontWeight('bold').setBackground('#121110').setFontColor('#F4EFE6');
    hoja.getRange(2, COL_AVANCE, 999).setNumberFormat('0%');
  }
  return hoja;
}

// Una fila por día en la pestaña "Visitas": cuántas visitas y cuántas llegaron a la sección de citas.
function registrarEvento(tipo) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const libro = SpreadsheetApp.getActiveSpreadsheet();
    let hoja = libro.getSheetByName('Visitas');
    if (!hoja) {
      hoja = libro.insertSheet('Visitas');
      hoja.getRange(1, 1, 1, 3).setValues([['Fecha', 'Visitas', 'Vieron la agenda']])
        .setFontWeight('bold').setBackground('#121110').setFontColor('#F4EFE6');
      hoja.setFrozenRows(1);
      hoja.getRange(2, 1, 999).setNumberFormat('dd/MM/yyyy');
    }
    const hoy = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd');
    const ultima = hoja.getLastRow();
    const fechaUltima = ultima > 1 ? Utilities.formatDate(new Date(hoja.getRange(ultima, 1).getValue()), 'America/Bogota', 'yyyy-MM-dd') : '';
    let fila = ultima;
    if (fechaUltima !== hoy) {
      const p = hoy.split('-').map(Number);
      hoja.appendRow([new Date(p[0], p[1] - 1, p[2]), 0, 0]);
      fila = hoja.getLastRow();
    }
    const celda = hoja.getRange(fila, tipo === 'agenda' ? 3 : 2);
    celda.setValue((Number(celda.getValue()) || 0) + 1);
  } finally {
    lock.releaseLock();
  }
}

// Bloque "Empresa y proyecto" del correo de aviso (solo lo que respondió).
function resumenEmpresa(p) {
  const l = [];
  if (p.constituida) l.push('Empresa constituida: ' + p.constituida + (p.tiempo ? ' (' + p.tiempo + ')' : ''));
  if (p.objetoSocial) l.push('Objeto social: ' + p.objetoSocial);
  if (p.tipoProyecto) l.push('Tipo de proyecto: ' + p.tipoProyecto);
  if (p.tieneWeb) l.push('Página web: ' + p.tieneWeb + (p.web ? ' — ' + p.web : ''));
  if (p.iniciado) l.push('Algo iniciado: ' + p.iniciado + (p.iniciado === 'Sí' ? ' (' + (p.avance || 0) + '% de avance)' : ''));
  if (p.queTienen) l.push('Qué tienen hoy: ' + p.queTienen);
  return l.length ? 'Empresa y proyecto:\n' + l.join('\n') + '\n\n' : '';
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
