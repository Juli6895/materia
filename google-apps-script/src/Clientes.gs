/**
 * MATERIA — Gestión de clientes
 * Menú "✺ Materia" en la hoja: alta de clientes, carpeta en Drive por cliente,
 * ficha con guía de la primera cita y panel de seguimiento con bitácora.
 */

const HOJA_CLIENTES = 'Clientes';
const HOJA_BITACORA = 'Bitácora';
const CARPETA_RAIZ = 'Materia – Clientes';

const COLS_CLIENTES = ['ID', 'Fecha de alta', 'Nombre', 'Empresa', 'Correo', 'Teléfono', 'Idea', 'Servicio', 'Etapa',
  'Próximo paso', 'Fecha próximo paso', 'Valor propuesta (COP)', 'Estado de pago', 'Carpeta', 'Ficha', 'Última actualización',
  // Columnas agregadas después (siempre al final, para no mover las anteriores)
  'Empresa constituida', 'Tiempo de constituida', 'Objeto social principal', 'Tipo de proyecto',
  'Tiene página web', 'Página web', 'Tiene algo iniciado', 'Avance (%)', 'Qué tienen hoy'];
const C = {}; COLS_CLIENTES.forEach((n, i) => C[n] = i + 1); // índice 1-based por nombre

const COLS_BITACORA = ['Fecha', 'ID', 'Cliente', 'Tipo', 'Resumen', 'Acuerdos', 'Próximo paso'];

const ETAPAS = ['1 · Chispa – Descubrimiento', '2 · Forma – Diseño', '3 · Materia – Construcción', '4 · Vuelo – Lanzamiento',
  'En pausa', 'Cerrado – ganado', 'Cerrado – perdido'];
const SERVICIOS = ['Por definir', 'Asesoría', 'Página web', 'MVP automatizado', 'Web + MVP'];
const PAGOS = ['Sin propuesta', 'Propuesta enviada', 'Propuesta aceptada', 'Anticipo pagado', 'Pagado completo'];
const CONSTITUIDA = ['Sí', 'No', 'En proceso'];
const TIEMPOS = ['Menos de 1 año', '1 a 3 años', '3 a 5 años', '5 a 10 años', 'Más de 10 años'];
const TIPOS_PROYECTO = ['Idea nueva (aún sin empresa)', 'Negocio nuevo para una empresa ya creada',
  'Producto nuevo para un negocio y empresa ya creados'];
const TIPOS = ['Cita virtual', 'Llamada', 'Correo', 'WhatsApp', 'Entrega', 'Nota interna'];
const SUBCARPETAS = ['00 Administrativo – propuesta, contrato, NDA, facturas', '01 Chispa – Descubrimiento',
  '02 Forma – Diseño y marca', '03 Materia – Construcción', '04 Vuelo – Lanzamiento y métricas'];

/* ---------------- Menú ---------------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('✺ Materia')
    .addItem('Nuevo cliente', 'abrirNuevoCliente')
    .addItem('Convertir contacto seleccionado en cliente', 'convertirContacto')
    .addSeparator()
    .addItem('Panel del cliente seleccionado', 'abrirPanel')
    .addItem('Escribir notas en grande (cliente seleccionado)', 'abrirNotas')
    .addToUi();
}

function abrirNotas() {
  const hoja = SpreadsheetApp.getActiveSheet();
  const fila = hoja.getActiveRange().getRow();
  if (hoja.getName() !== HOJA_CLIENTES || fila < 2) {
    SpreadsheetApp.getUi().alert('Ve a la pestaña "Clientes", haz clic en la fila del cliente y vuelve a elegir esta opción.');
    return;
  }
  abrirNotasDe(hoja.getRange(fila, C['ID']).getValue());
}

// También se llama desde el panel lateral (botón "Escribir en grande").
function abrirNotasDe(id) {
  const hoja = hojaClientes();
  const fila = filaDeCliente(hoja, id);
  const nombre = hoja.getRange(fila, C['Empresa']).getValue() || hoja.getRange(fila, C['Nombre']).getValue();
  const t = HtmlService.createTemplateFromFile('Notas');
  t.datos = jsonSeguro({ id: id, nombre: nombre, tipos: TIPOS });
  SpreadsheetApp.getUi().showModalDialog(t.evaluate().setWidth(1100).setHeight(780), 'Notas · ' + id);
}

// Hoja "Materia - Contactos". Desde la hoja se usa la activa; desde el panel de administración se abre por ID.
const ID_HOJA = '1dAwOn4FuH9WEPISTqjQ435OEjxN9u0G32Qeh1lwkNvc';
function libro() {
  return SpreadsheetApp.getActive() || SpreadsheetApp.openById(ID_HOJA);
}

// Datos para el formulario de cliente (los usa la hoja y el panel de administración).
function datosFormCliente(prefill, extra) {
  return Object.assign({}, prefill || {},
    { servicios: SERVICIOS, etapas: ETAPAS, constituida: CONSTITUIDA, tiempos: TIEMPOS, tiposProyecto: TIPOS_PROYECTO }, extra || {});
}

function datosPanel(id, extra) {
  return Object.assign({ id: id, etapas: ETAPAS, pagos: PAGOS, tipos: TIPOS }, extra || {});
}

// Lee una fila de "Contactos" con las respuestas del formulario web.
function prefillDeContacto(fila) {
  const hoja = libro().getSheetByName('Contactos');
  const v = hoja.getRange(fila, 1, 1, 17).getValues()[0];
  return {
    nombre: v[1], empresa: v[2], correo: v[3], idea: v[5], presupuesto: v[4], filaContacto: fila,
    constituida: v[8], tiempo: v[9], objetoSocial: v[10], tipoProyecto: v[11], tieneWeb: v[12], web: v[13],
    iniciado: v[14], avance: v[15] === '' || v[15] == null ? '' : Math.round(Number(v[15]) * 100), queTienen: v[16]
  };
}

function abrirNuevoCliente(prefill) {
  const t = HtmlService.createTemplateFromFile('FormCliente');
  t.datos = jsonSeguro(datosFormCliente(prefill));
  SpreadsheetApp.getUi().showModalDialog(t.evaluate().setWidth(600).setHeight(860), 'Nuevo cliente');
}

function convertirContacto() {
  const ui = SpreadsheetApp.getUi();
  const hoja = SpreadsheetApp.getActiveSheet();
  const fila = hoja.getActiveRange().getRow();
  if (hoja.getName() !== 'Contactos' || fila < 2) {
    ui.alert('Ve a la pestaña "Contactos", haz clic en la fila de la persona y vuelve a elegir esta opción.');
    return;
  }
  abrirNuevoCliente(prefillDeContacto(fila));
}

function abrirPanel() {
  const ui = SpreadsheetApp.getUi();
  const hoja = SpreadsheetApp.getActiveSheet();
  const fila = hoja.getActiveRange().getRow();
  if (hoja.getName() !== HOJA_CLIENTES || fila < 2) {
    ui.alert('Ve a la pestaña "Clientes", haz clic en la fila del cliente y vuelve a elegir esta opción.');
    return;
  }
  const id = hoja.getRange(fila, C['ID']).getValue();
  const t = HtmlService.createTemplateFromFile('Panel');
  t.datos = jsonSeguro(datosPanel(id));
  ui.showSidebar(t.evaluate().setTitle('Cliente ' + id));
}

/* ---------------- Alta de cliente ---------------- */

function guardarCliente(d) {
  if (!d || !String(d.nombre || '').trim()) throw new Error('El nombre es obligatorio.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const hoja = hojaClientes();
    const id = nuevoId(hoja);
    const etiqueta = String(d.empresa || d.nombre).trim();
    const carpeta = crearCarpetaCliente(id, etiqueta);
    let ficha = null, fichaError = '';
    try { ficha = crearFicha(id, d, carpeta); } catch (e) { fichaError = e.message; console.error('Ficha ' + id + ': ' + e.stack); }
    const ahora = new Date();

    hoja.appendRow([id, ahora, limpiarTexto(d.nombre), limpiarTexto(d.empresa), limpiarTexto(d.correo), limpiarTexto(d.telefono),
      limpiarTexto(d.idea), d.servicio || SERVICIOS[0], d.etapa || ETAPAS[0], limpiarTexto(d.proximoPaso),
      d.fechaProximo ? aFecha(d.fechaProximo) : '', '', PAGOS[0], '', '', ahora,
      d.constituida || '', d.constituida === 'Sí' ? (d.tiempo || '') : '', limpiarTexto(d.objetoSocial), d.tipoProyecto || '',
      d.tieneWeb || '', d.tieneWeb === 'Sí' ? limpiarTexto(d.web) : '', d.iniciado || '',
      d.iniciado === 'Sí' ? Number(d.avance || 0) / 100 : '', d.iniciado === 'Sí' ? limpiarTexto(d.queTienen) : '']);
    const fila = hoja.getLastRow();
    ponerEnlace(hoja.getRange(fila, C['Carpeta']), 'Abrir carpeta', carpeta.getUrl());
    if (ficha) ponerEnlace(hoja.getRange(fila, C['Ficha']), 'Abrir ficha', ficha.getUrl());
    else hoja.getRange(fila, C['Ficha']).setValue('Sin ficha (error: ' + fichaError + ')');

    registrarBitacora(id, d.nombre, 'Nota interna', 'Alta del cliente' + (d.filaContacto ? ' desde el formulario web' : ''), '', d.proximoPaso || '');

    if (d.filaContacto) {
      const contactos = libro().getSheetByName('Contactos');
      if (contactos) contactos.getRange(Number(d.filaContacto), 8).setValue('Cliente ' + id);
    }
    return { id: id, carpeta: carpeta.getUrl(), ficha: ficha ? ficha.getUrl() : '', fichaError: fichaError };
  } finally {
    lock.releaseLock();
  }
}

function nuevoId(hoja) {
  const ids = hoja.getLastRow() > 1 ? hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues().flat() : [];
  const max = ids.reduce((m, v) => Math.max(m, Number(String(v).replace(/\D/g, '')) || 0), 0);
  return 'MAT-' + String(max + 1).padStart(3, '0');
}

/* ---------------- Carpeta y ficha en Drive ---------------- */

function carpetaRaiz() {
  const props = PropertiesService.getScriptProperties();
  const guardada = props.getProperty('CARPETA_RAIZ_ID');
  if (guardada) {
    try { const f = DriveApp.getFolderById(guardada); if (!f.isTrashed()) return f; } catch (e) { /* se recrea abajo */ }
  }
  const existentes = DriveApp.getFoldersByName(CARPETA_RAIZ);
  const raiz = existentes.hasNext() ? existentes.next() : DriveApp.createFolder(CARPETA_RAIZ);
  props.setProperty('CARPETA_RAIZ_ID', raiz.getId());
  return raiz;
}

function crearCarpetaCliente(id, etiqueta) {
  const raiz = carpetaRaiz();
  const nombre = id + ' · ' + etiqueta;
  const ya = raiz.getFoldersByName(nombre);
  const carpeta = ya.hasNext() ? ya.next() : raiz.createFolder(nombre);
  SUBCARPETAS.forEach(n => { if (!carpeta.getFoldersByName(n).hasNext()) carpeta.createFolder(n); });
  return carpeta;
}

function tituloDoc(b, texto, nivel) {
  const p = b.appendParagraph(texto);
  p.setHeading(nivel);
  return p;
}

function crearFicha(id, d, carpeta) {
  const titulo = 'Ficha ' + id + ' · ' + String(d.empresa || d.nombre).trim();
  const doc = DocumentApp.create(titulo);
  const b = doc.getBody();
  const H = DocumentApp.ParagraphHeading;

  const p0 = b.getParagraphs()[0];
  p0.setText(titulo);
  p0.setHeading(H.TITLE);
  b.appendParagraph('Materia por Lakaja Tech S.A.S. · Información confidencial: las ideas del cliente quedan en reserva.').setItalic(true);

  tituloDoc(b, 'Datos del cliente', H.HEADING1);
  const tabla = [['Nombre', d.nombre], ['Empresa', d.empresa], ['Correo', d.correo], ['Teléfono', d.telefono],
    ['Servicio', d.servicio], ['Presupuesto indicado', d.presupuesto], ['Fecha de alta', Utilities.formatDate(new Date(), 'America/Bogota', 'dd/MM/yyyy')]]
    .map(r => [r[0], String(r[1] || '—')]);
  b.appendTable(tabla);

  tituloDoc(b, 'Empresa y proyecto', H.HEADING2);
  const sino = (v, extra) => v === 'Sí' && extra ? 'Sí · ' + extra : (v || '—');
  b.appendTable([
    ['Empresa constituida', sino(d.constituida, d.constituida === 'Sí' ? d.tiempo : '')],
    ['Objeto social principal', String(d.objetoSocial || '—')],
    ['Tipo de proyecto', String(d.tipoProyecto || '—')],
    ['Página web', sino(d.tieneWeb, d.web)],
    ['Algo iniciado', d.iniciado === 'Sí' ? 'Sí · ' + Number(d.avance || 0) + '% de avance' : (d.iniciado || '—')],
    ['Qué tienen hoy', d.iniciado === 'Sí' ? String(d.queTienen || '—') : '—']
  ]);

  tituloDoc(b, 'La idea, en sus palabras', H.HEADING2);
  b.appendParagraph(String(d.idea || '—'));

  tituloDoc(b, 'Guía para la primera cita (60 min)', H.HEADING1);
  const guia = [
    ['1. Conocernos (5 min)', ['Presentar a Materia y cómo trabajamos: Chispa → Forma → Materia → Vuelo.', 'Recordar que la idea queda en reserva. Ofrecer NDA si lo quiere.']],
    ['2. El problema (15 min)', ['¿Qué problema resuelve la idea? ¿A quién le duele más?', '¿Cómo lo resuelven hoy esas personas? ¿Qué les molesta de eso?', '¿Por qué ahora? ¿Qué pasó que te hizo querer hacerlo?']],
    ['3. La idea (15 min)', ['Si ya existiera, ¿qué haría tu cliente paso a paso?', '¿Qué es lo único que tiene que funcionar sí o sí en la primera versión?', '¿Hay competidores o referentes que te gusten o no te gusten?']],
    ['4. El negocio (10 min)', ['¿Cómo va a generar ingresos? ¿Quién paga y cuánto?', '¿Qué presupuesto y qué plazos tienes en mente?', '¿Quién toma las decisiones y quién va a operar el producto?']],
    ['5. Éxito (5 min)', ['En 3 meses, ¿qué tendría que pasar para decir que funcionó?', '¿Qué métrica vamos a mirar? (ventas, registros, citas, horas ahorradas…)']],
    ['6. Cierre (10 min)', ['Resumir lo que entendimos y las 3 ideas accionables.', 'Acordar el próximo paso y la fecha de envío de la propuesta.']]
  ];
  guia.forEach(([seccion, preguntas]) => {
    tituloDoc(b, seccion, H.HEADING3);
    preguntas.forEach(p => b.appendListItem(p).setGlyphType(DocumentApp.GlyphType.BULLET));
    b.appendParagraph('Respuestas: ').setItalic(false);
  });

  tituloDoc(b, 'Notas de sesiones', H.HEADING1);
  b.appendParagraph('Las sesiones que registres en el panel del cliente se agregan aquí automáticamente.').setItalic(true);
  doc.saveAndClose();

  const archivo = DriveApp.getFileById(doc.getId());
  archivo.moveTo(carpeta);
  return archivo;
}

/* ---------------- Panel del cliente ---------------- */

function datosCliente(id) {
  const hoja = hojaClientes();
  const fila = filaDeCliente(hoja, id);
  const v = hoja.getRange(fila, 1, 1, COLS_CLIENTES.length).getValues()[0];
  const enlace = col => hoja.getRange(fila, C[col]).getRichTextValue().getLinkUrl() || '';
  const fecha = x => x instanceof Date ? Utilities.formatDate(x, 'America/Bogota', 'yyyy-MM-dd') : '';

  const bit = hojaBitacora();
  const historial = bit.getLastRow() > 1
    ? bit.getRange(2, 1, bit.getLastRow() - 1, COLS_BITACORA.length).getValues()
      .filter(r => r[1] === id).reverse()
      .map(r => ({ fecha: Utilities.formatDate(r[0], 'America/Bogota', 'dd/MM/yyyy HH:mm'), tipo: r[3], resumen: r[4], acuerdos: r[5], proximo: r[6] }))
    : [];

  return {
    id: id, nombre: v[C['Nombre'] - 1], empresa: v[C['Empresa'] - 1], correo: v[C['Correo'] - 1], telefono: v[C['Teléfono'] - 1],
    idea: v[C['Idea'] - 1], servicio: v[C['Servicio'] - 1], etapa: v[C['Etapa'] - 1], proximoPaso: v[C['Próximo paso'] - 1],
    fechaProximo: fecha(v[C['Fecha próximo paso'] - 1]), valor: v[C['Valor propuesta (COP)'] - 1], pago: v[C['Estado de pago'] - 1],
    carpeta: enlace('Carpeta'), ficha: enlace('Ficha'), historial: historial,
    constituida: v[C['Empresa constituida'] - 1], tiempo: v[C['Tiempo de constituida'] - 1],
    objetoSocial: v[C['Objeto social principal'] - 1], tipoProyecto: v[C['Tipo de proyecto'] - 1],
    tieneWeb: v[C['Tiene página web'] - 1], web: v[C['Página web'] - 1], iniciado: v[C['Tiene algo iniciado'] - 1],
    avance: v[C['Avance (%)'] - 1] === '' ? '' : Math.round(Number(v[C['Avance (%)'] - 1]) * 100), queTienen: v[C['Qué tienen hoy'] - 1]
  };
}

function guardarAvance(id, cambios, sesion) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const hoja = hojaClientes();
    const fila = filaDeCliente(hoja, id);
    const set = (col, val) => hoja.getRange(fila, C[col]).setValue(val);
    set('Etapa', cambios.etapa);
    set('Próximo paso', limpiarTexto(cambios.proximoPaso));
    set('Fecha próximo paso', cambios.fechaProximo ? aFecha(cambios.fechaProximo) : '');
    set('Valor propuesta (COP)', cambios.valor ? Number(String(cambios.valor).replace(/\D/g, '')) : '');
    set('Estado de pago', cambios.pago);
    set('Última actualización', new Date());

    if (sesion && String(sesion.resumen || '').trim()) registrarSesion(hoja, fila, id, sesion, cambios.proximoPaso);
  } finally {
    lock.releaseLock();
  }
  return datosCliente(id);
}

// Guarda una sesión escrita en la ventana grande de notas.
function guardarSesion(id, sesion) {
  if (!sesion || !String(sesion.resumen || '').trim()) throw new Error('Las notas están vacías.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const hoja = hojaClientes();
    const fila = filaDeCliente(hoja, id);
    registrarSesion(hoja, fila, id, sesion, hoja.getRange(fila, C['Próximo paso']).getValue());
    hoja.getRange(fila, C['Última actualización']).setValue(new Date());
  } finally {
    lock.releaseLock();
  }
  return true;
}

// La ficha (Google Doc) guarda el texto completo, sin límite.
// La bitácora guarda hasta donde permite una celda de Google Sheets.
function registrarSesion(hoja, fila, id, sesion, proximo) {
  const nombre = hoja.getRange(fila, C['Nombre']).getValue();
  registrarBitacora(id, nombre, sesion.tipo, sesion.resumen, sesion.acuerdos, proximo);
  const urlFicha = hoja.getRange(fila, C['Ficha']).getRichTextValue().getLinkUrl();
  if (urlFicha) agregarNotaAFicha(urlFicha, sesion, proximo);
}

function agregarNotaAFicha(url, s, proximo) {
  try {
    const doc = DocumentApp.openByUrl(url);
    const b = doc.getBody();
    const fecha = Utilities.formatDate(new Date(), 'America/Bogota', 'dd/MM/yyyy HH:mm');
    tituloDoc(b, fecha + ' · ' + s.tipo, DocumentApp.ParagraphHeading.HEADING3);
    String(s.resumen).split(/\r?\n/).forEach(linea => b.appendParagraph(linea));
    if (s.acuerdos) b.appendParagraph('Acuerdos: ' + s.acuerdos);
    if (proximo) b.appendParagraph('Próximo paso: ' + proximo);
    doc.saveAndClose();
  } catch (e) {
    console.warn('No se pudo escribir en la ficha: ' + e);
  }
}

/* ---------------- Hojas ---------------- */

function hojaClientes() {
  const lib = libro();
  let h = lib.getSheetByName(HOJA_CLIENTES);
  if (h) { asegurarColumnas(h); return h; }
  h = lib.insertSheet(HOJA_CLIENTES, 0);
  encabezado(h, COLS_CLIENTES);
  formatoColumnasEmpresa(h);
  const lista = vals => SpreadsheetApp.newDataValidation().requireValueInList(vals, true).setAllowInvalid(false).build();
  h.getRange(2, C['Servicio'], 999).setDataValidation(lista(SERVICIOS));
  h.getRange(2, C['Etapa'], 999).setDataValidation(lista(ETAPAS));
  h.getRange(2, C['Estado de pago'], 999).setDataValidation(lista(PAGOS));
  h.getRange(2, C['Fecha de alta'], 999).setNumberFormat('dd/MM/yyyy');
  h.getRange(2, C['Fecha próximo paso'], 999).setNumberFormat('dd/MM/yyyy');
  h.getRange(2, C['Última actualización'], 999).setNumberFormat('dd/MM/yyyy HH:mm');
  h.getRange(2, C['Valor propuesta (COP)'], 999).setNumberFormat('$ #,##0');
  h.setColumnWidth(C['Idea'], 320);
  h.setColumnWidth(C['Etapa'], 220);
  h.setColumnWidth(C['Próximo paso'], 240);
  return h;
}

// Si la pestaña Clientes se creó con una versión anterior, agrega las columnas nuevas al final.
function asegurarColumnas(h) {
  const n = h.getLastColumn();
  if (n >= COLS_CLIENTES.length) return;
  h.getRange(1, n + 1, 1, COLS_CLIENTES.length - n).setValues([COLS_CLIENTES.slice(n)])
    .setFontWeight('bold').setBackground('#121110').setFontColor('#F4EFE6');
  formatoColumnasEmpresa(h);
}

function formatoColumnasEmpresa(h) {
  const lista = vals => SpreadsheetApp.newDataValidation().requireValueInList(vals, true).setAllowInvalid(false).build();
  h.getRange(2, C['Empresa constituida'], 999).setDataValidation(lista(CONSTITUIDA));
  h.getRange(2, C['Tiempo de constituida'], 999).setDataValidation(lista(TIEMPOS));
  h.getRange(2, C['Tipo de proyecto'], 999).setDataValidation(lista(TIPOS_PROYECTO));
  h.getRange(2, C['Tiene página web'], 999).setDataValidation(lista(['Sí', 'No']));
  h.getRange(2, C['Tiene algo iniciado'], 999).setDataValidation(lista(['Sí', 'No']));
  h.getRange(2, C['Avance (%)'], 999).setNumberFormat('0%');
  h.setColumnWidth(C['Objeto social principal'], 280);
  h.setColumnWidth(C['Tipo de proyecto'], 300);
  h.setColumnWidth(C['Qué tienen hoy'], 280);
}

function hojaBitacora() {
  const lib = libro();
  let h = lib.getSheetByName(HOJA_BITACORA);
  if (h) return h;
  h = lib.insertSheet(HOJA_BITACORA);
  encabezado(h, COLS_BITACORA);
  h.getRange(2, 1, 999).setNumberFormat('dd/MM/yyyy HH:mm');
  h.setColumnWidth(5, 360);
  h.setColumnWidth(6, 280);
  return h;
}

function encabezado(h, cols) {
  h.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#121110').setFontColor('#F4EFE6');
  h.setFrozenRows(1);
}

function registrarBitacora(id, nombre, tipo, resumen, acuerdos, proximo) {
  hojaBitacora().appendRow([new Date(), id, limpiarTexto(nombre), tipo, limpiarTexto(resumen), limpiarTexto(acuerdos), limpiarTexto(proximo)]);
}

function filaDeCliente(hoja, id) {
  const ids = hoja.getRange(2, 1, Math.max(hoja.getLastRow() - 1, 1), 1).getValues().flat();
  const i = ids.indexOf(id);
  if (i < 0) throw new Error('No encontré el cliente ' + id);
  return i + 2;
}

/* ---------------- Utilidades ---------------- */

function ponerEnlace(rango, texto, url) {
  rango.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(texto).setLinkUrl(url).build());
}

function aFecha(iso) {
  const p = String(iso).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}

// Una celda de Google Sheets admite 50.000 caracteres; lo que pase de ahí queda completo en la ficha.
const MAX_CELDA = 49000;
function limpiarTexto(v) {
  let t = String(v == null ? '' : v).trim();
  if (t.length > MAX_CELDA) t = t.slice(0, MAX_CELDA) + ' … (continúa en la ficha del cliente)';
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

// JSON seguro para incrustar en <script> (evita cerrar la etiqueta desde los datos).
function jsonSeguro(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/** Diagnóstico: crea una ficha de prueba y la envía a la papelera. Devuelve 'ok' si todo funciona. */
function probarFicha() {
  const tmp = DriveApp.createFolder('Prueba ficha Materia (se borra sola)');
  try {
    const f = crearFicha('PRUEBA', { nombre: 'Prueba', empresa: 'Prueba', constituida: 'Sí', tiempo: '1 a 3 años', iniciado: 'Sí', avance: 40, idea: 'Prueba' }, tmp);
    f.setTrashed(true);
    return 'ok';
  } finally {
    tmp.setTrashed(true);
  }
}
