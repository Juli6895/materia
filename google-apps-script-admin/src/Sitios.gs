/**
 * MATERIA — Generador de páginas web para clientes.
 *
 * Flujo:
 *  1. Empresa nueva  → llenas los datos → se publica en Vercel (subdominio gratis <proyecto>.vercel.app),
 *     se crea el link de pago en Bold y se envía por correo al cliente con copia a ti.
 *  2. Empresa que ya existe → escribes su dominio → se cargan sus datos → editas y se vuelve a publicar
 *     en el mismo proyecto (misma dirección).
 *  3. Dominio propio (ej. empresa.com): se consulta precio; cuando el cliente pague, botón para comprarlo
 *     y conectarlo al proyecto.
 *
 * Llaves (se guardan en Propiedades del script, nunca en el código): pestaña "Configuración" del generador.
 *   VERCEL_TOKEN, VERCEL_TEAM_ID (opcional), BOLD_API_KEY, CONTACTO_DOMINIOS (JSON con datos del titular).
 */

const HOJA_SITIOS = 'Sitios';
const COLS_SITIOS = ['Proyecto', 'Fecha de creación', 'ID cliente', 'Empresa', 'Correo cliente', 'URL', 'Dominio propio',
  'Estado dominio', 'Valor (COP)', 'Link de pago', 'ID link Bold', 'Estado pago', 'Datos', 'Última publicación'];
const S = {}; COLS_SITIOS.forEach((n, i) => S[n] = i + 1);

const VERCEL_API = 'https://api.vercel.com';
const BOLD_API = 'https://integrations.api.bold.co';
// Compra automática del dominio cuando el cliente paga: solo si cuesta hasta este valor (US$, primer año) y no es premium.
const TOPE_POR_DEFECTO = 20;

/**
 * Ejecutar UNA vez desde el editor de Apps Script (botón ▶ Ejecutar) para que Google pida
 * aceptar los permisos nuevos: leer páginas y llamar a Vercel/Bold, enviar correos y programar la revisión de pagos.
 */
function autorizarPermisos() {
  UrlFetchApp.fetch('https://dns.google/resolve?type=A&name=example.com');
  MailApp.getRemainingDailyQuota();
  ScriptApp.getProjectTriggers();
  DriveApp.getRootFolder();
  CalendarApp.getDefaultCalendar();
  SpreadsheetApp.openById(ID_HOJA).getName();
  Session.getEffectiveUser().getEmail();
  return 'Permisos autorizados';
}

const MSG_PERMISOS = 'Falta autorizar los permisos nuevos del panel. Abre el editor de Apps Script, elige la función "autorizarPermisos", pulsa Ejecutar y acepta los permisos; luego recarga esta página.';

function esErrorPermiso_(e) { return /No cuentas con el permiso|script\.external_request|You do not have permission|Authorization is required/i.test(String((e && e.message) || e)); }

/* ---------------- Configuración ---------------- */

function props_() { return PropertiesService.getScriptProperties(); }

/** Estado de la configuración (sin devolver las llaves). */
function configSitios() {
  const p = props_().getProperties();
  let contacto = {};
  try { contacto = JSON.parse(p.CONTACTO_DOMINIOS || '{}'); } catch (e) {}
  return { vercel: !!p.VERCEL_TOKEN, team: p.VERCEL_TEAM_ID || '', bold: !!p.BOLD_API_KEY, contacto: contacto,
    autoCompra: p.AUTO_COMPRA !== 'no', tope: Number(p.TOPE_DOMINIO_USD) || TOPE_POR_DEFECTO };
}

function guardarConfigSitios(c) {
  c = c || {};
  const p = props_();
  if (String(c.vercel || '').trim()) p.setProperty('VERCEL_TOKEN', String(c.vercel).trim());
  if (String(c.bold || '').trim()) p.setProperty('BOLD_API_KEY', String(c.bold).trim());
  if (c.team != null) {
    if (String(c.team).trim()) p.setProperty('VERCEL_TEAM_ID', String(c.team).trim());
    else p.deleteProperty('VERCEL_TEAM_ID');
  }
  if (c.contacto) p.setProperty('CONTACTO_DOMINIOS', JSON.stringify(c.contacto));
  if (c.autoCompra != null) p.setProperty('AUTO_COMPRA', c.autoCompra ? 'si' : 'no');
  if (c.tope != null && Number(c.tope) > 0) p.setProperty('TOPE_DOMINIO_USD', String(Number(c.tope)));
  return configSitios();
}

/* ---------------- Datos para la pantalla ---------------- */

function datosGenerador() {
  return { config: configSitios(), sitios: listaSitios(), clientes: clientesParaSitio_() };
}

function clientesParaSitio_() {
  const h = libro().getSheetByName(HOJA_CLIENTES);
  if (!h || h.getLastRow() < 2) return [];
  return h.getRange(2, 1, h.getLastRow() - 1, COLS_CLIENTES.length).getValues().filter(r => r[0]).map(r => ({
    id: r[0], nombre: r[C['Nombre'] - 1], empresa: r[C['Empresa'] - 1], correo: r[C['Correo'] - 1],
    telefono: r[C['Teléfono'] - 1], descripcion: r[C['Objeto social principal'] - 1] || r[C['Idea'] - 1],
    web: r[C['Página web'] - 1]
  })).reverse();
}

function hojaSitios_() {
  const lib = libro();
  let h = lib.getSheetByName(HOJA_SITIOS);
  if (h) return h;
  h = lib.insertSheet(HOJA_SITIOS);
  encabezado(h, COLS_SITIOS);
  h.getRange(2, S['Fecha de creación'], 999).setNumberFormat('dd/MM/yyyy');
  h.getRange(2, S['Última publicación'], 999).setNumberFormat('dd/MM/yyyy HH:mm');
  h.getRange(2, S['Valor (COP)'], 999).setNumberFormat('$ #,##0');
  h.setColumnWidth(S['Datos'], 120);
  return h;
}

function listaSitios() {
  const h = libro().getSheetByName(HOJA_SITIOS);
  if (!h || h.getLastRow() < 2) return [];
  const tz = 'America/Bogota';
  return h.getRange(2, 1, h.getLastRow() - 1, COLS_SITIOS.length).getValues().filter(r => r[0]).map(r => ({
    proyecto: r[0], empresa: r[S['Empresa'] - 1], idCliente: r[S['ID cliente'] - 1], correo: r[S['Correo cliente'] - 1],
    url: r[S['URL'] - 1], dominio: r[S['Dominio propio'] - 1], estadoDominio: r[S['Estado dominio'] - 1],
    valor: r[S['Valor (COP)'] - 1], linkPago: r[S['Link de pago'] - 1], estadoPago: r[S['Estado pago'] - 1],
    publicado: r[S['Última publicación'] - 1] instanceof Date ? Utilities.formatDate(r[S['Última publicación'] - 1], tz, 'dd/MM/yyyy h:mm a') : ''
  })).reverse();
}

/* ---------------- Buscar empresa existente por dominio ---------------- */

function normalizarDominio_(t) {
  return String(t || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[\/?#]/)[0];
}

function filaSitio_(h, criterio) {
  if (h.getLastRow() < 2) return -1;
  const dom = normalizarDominio_(criterio);
  if (!dom) return -1;
  const filas = h.getRange(2, 1, h.getLastRow() - 1, COLS_SITIOS.length).getValues();
  for (let i = 0; i < filas.length; i++) {
    const r = filas[i];
    const candidatos = [r[0], normalizarDominio_(r[S['URL'] - 1]), normalizarDominio_(r[S['Dominio propio'] - 1])]
      .map(x => String(x || '').toLowerCase()).filter(Boolean);
    if (candidatos.indexOf(dom) >= 0 || candidatos.indexOf(dom.replace(/\.vercel\.app$/, '')) >= 0) return i + 2;
  }
  return -1;
}

/** Devuelve los datos guardados de la empresa cuyo dominio (o subdominio, o proyecto) coincide. */
function buscarSitio(dominio) {
  const h = hojaSitios_();
  const fila = filaSitio_(h, dominio);
  if (fila < 0) {
    // No lo creamos desde aquí: ¿existe en internet? Lo leemos para poder rehacerlo.
    let en = null;
    try { en = analizarSitioExistente_(dominio); } catch (e) {
      if (esErrorPermiso_(e)) throw new Error(MSG_PERMISOS);
      en = { motivo: 'Error al leerlo: ' + e.message };
    }
    const dom = normalizarDominio_(dominio);
    if (en && en.datos) return { encontrado: false, dominio: dom, existeEnLinea: true, plataforma: en.plataforma, datos: en.datos };
    // No se pudo leer: se revisa si el dominio al menos está registrado y apunta a algún servidor.
    return { encontrado: false, dominio: dom, motivo: (en && en.motivo) || 'No pude leer la página.', ips: ipsDominio_(dom) };
  }
  const r = h.getRange(fila, 1, 1, COLS_SITIOS.length).getValues()[0];
  let datos = {};
  try { datos = JSON.parse(r[S['Datos'] - 1] || '{}'); } catch (e) {}
  return {
    encontrado: true, proyecto: r[0], url: r[S['URL'] - 1], dominio: r[S['Dominio propio'] - 1],
    estadoDominio: r[S['Estado dominio'] - 1], valor: r[S['Valor (COP)'] - 1], linkPago: r[S['Link de pago'] - 1],
    estadoPago: r[S['Estado pago'] - 1], idCliente: r[S['ID cliente'] - 1], datos: datos,
    previa: datos.modo === 'html' ? indexGuardado_(r[0]) : ''
  };
}

/* ---------------- Sitios que ya existen en internet ---------------- */

function textoPlano_(h) {
  return String(h || '').replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;|&#8220;|&#8221;/g, '"').replace(/&#8217;|&#39;|&apos;/g, "'")
    .replace(/&#8211;|&#8212;/g, '-').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([aeiou])(acute|grave|uml|circ);/gi, (m, v, t) => ({ a: { acute: 'á' }, e: { acute: 'é' }, i: { acute: 'í' }, o: { acute: 'ó' }, u: { acute: 'ú', uml: 'ü' } }[v.toLowerCase()][t.toLowerCase()] || v)[v === v.toUpperCase() ? 'toUpperCase' : 'toString']())
    .replace(/&ntilde;/g, 'ñ').replace(/&Ntilde;/g, 'Ñ').replace(/&iexcl;/g, '¡').replace(/&iquest;/g, '¿').replace(/&hellip;/g, '…').replace(/&[a-z]+;/gi, ' ').replace(/\s+/g, ' ').trim();
}

function metaContenido_(html, clave) {
  const r1 = new RegExp('<meta[^>]+(?:property|name)=["\']' + clave + '["\'][^>]*content=["\']([^"\']*)["\']', 'i').exec(html);
  const r2 = new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']' + clave + '["\']', 'i').exec(html);
  return textoPlano_((r1 || r2 || [])[1] || '');
}

// Direcciones IP a las que apunta el dominio (consulta DNS pública de Google). [] si no existe o falla.
function ipsDominio_(dominio) {
  const ips = [];
  [dominio, 'www.' + dominio].forEach(n => {
    try {
      const r = UrlFetchApp.fetch('https://dns.google/resolve?type=A&name=' + encodeURIComponent(n), { muteHttpExceptions: true });
      (JSON.parse(r.getContentText()).Answer || []).forEach(a => { if (a.type === 1 && ips.indexOf(a.data) < 0) ips.push(a.data); });
    } catch (e) {}
  });
  return ips;
}

/** Lee la página pública de un dominio y devuelve datos para rehacerla (sin guardar nada). */
function analizarSitioExistente_(dominio) {
  dominio = normalizarDominio_(dominio);
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominio)) return { motivo: 'El dominio no tiene un formato válido.' };
  let r = null; const intentos = [];
  const agentes = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36', 'Mozilla/5.0 (compatible; MateriaBot/1.0)'];
  for (const u of ['https://www.' + dominio, 'https://' + dominio, 'http://' + dominio]) {
    for (const ua of agentes) {
      try {
        const x = UrlFetchApp.fetch(u, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': ua, 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'es-CO,es;q=0.9' } });
        const code = x.getResponseCode();
        if (code < 400) { if (/<html|<body|<head/i.test(x.getContentText().slice(0, 20000))) { r = x; break; } intentos.push(u + ' → no es una página web'); }
        else intentos.push(u + ' → HTTP ' + code);
      } catch (e) { if (esErrorPermiso_(e)) throw e; intentos.push(u + ' → ' + String(e.message).slice(0, 120)); }
    }
    if (r) break;
  }
  if (!r) return { motivo: intentos.slice(0, 3).join(' · ') };
  const html = r.getContentText().slice(0, 600000);
  const cab = r.getHeaders() || {};
  const plataforma = cab['x-vercel-id'] ? 'Vercel' : /wp-content|wp-json/i.test(html) ? 'WordPress' : /wixstatic|wix\.com/i.test(html) ? 'Wix'
    : /cdn\.shopify|shopify/i.test(html) ? 'Shopify' : /squarespace/i.test(html) ? 'Squarespace' : /godaddy|websitebuilder/i.test(html) ? 'GoDaddy' : 'otra plataforma';

  const titulo = textoPlano_((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1]);
  const empresa = (metaContenido_(html, 'og:site_name') || titulo.split(/\s[|–—-]\s/)[0] || dominio).slice(0, 80);
  const desc = metaContenido_(html, 'og:description') || metaContenido_(html, 'description');
  const limpio = html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ');
  const abs = u => { u = String(u || '').trim(); return /^\/\//.test(u) ? 'https:' + u : /^https:\/\//i.test(u) ? u : /^\//.test(u) ? 'https://' + dominio + u : ''; };

  const parrafos = [];
  limpio.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (m, t) => { t = textoPlano_(t); if (t.length >= 60 && t !== desc && parrafos.length < 3) parrafos.push(t.slice(0, 400)); return m; });
  const titulos = [];
  limpio.replace(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi, (m, t) => { t = textoPlano_(t); if (t.length >= 3 && t.length <= 60 && titulos.indexOf(t) < 0 && titulos.length < 8) titulos.push(t); return m; });

  const wa = (/(?:wa\.me\/|whatsapp\.com\/send\/?\?phone=)\+?(\d{10,13})/i.exec(html) || [])[1] || '';
  const tel = (/href=["']tel:([+\d\s().-]{7,20})["']/i.exec(html) || [])[1] || '';
  const correo = (/mailto:([^"'?\s<>]+@[^"'?\s<>]+)/i.exec(html) || [])[1] || '';
  const red = re => { const m = re.exec(html); return m ? 'https://' + m[1] : ''; };
  const logo = abs((/<img[^>]+src=["']([^"']+)["'][^>]*(?:class|alt|id)=["'][^"']*logo/i.exec(html) || /<img[^>]+(?:class|alt|id)=["'][^"']*logo[^"']*["'][^>]*src=["']([^"']+)["']/i.exec(html) || [])[1]);
  const color = (metaContenido_(html, 'theme-color').match(/^#[0-9a-f]{6}$/i) || [''])[0];

  return { plataforma: plataforma, datos: {
    empresa: empresa, eslogan: titulo !== empresa ? titulo.replace(empresa, '').replace(/^[\s|–—-]+|[\s|–—-]+$/g, '').slice(0, 120) : '', descripcion: [desc].concat(parrafos).filter(Boolean).join('\n'),
    servicios: titulos.slice(0, 6).join('\n'), whatsapp: wa.replace(/^57(\d{10})$/, '$1'), telefono: tel.trim(), correo: correo,
    instagram: red(/(instagram\.com\/[A-Za-z0-9_.]+)/i), facebook: red(/(facebook\.com\/(?!sharer|share|tr\b|plugins|profile\.php\b)[A-Za-z0-9_.-]{3,})/i), tiktok: red(/(tiktok\.com\/@[A-Za-z0-9_.]+)/i),
    logo: logo, imagen: abs(metaContenido_(html, 'og:image')), color: color
  } };
}

/* ---------------- Diseño propio (HTML subido) ---------------- */

const CARPETA_SITIOS = 'Materia – Sitios (archivos)';
const MAX_BYTES_SITIO = 15 * 1024 * 1024;

function carpetaSitios_() {
  const it = DriveApp.getFoldersByName(CARPETA_SITIOS);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA_SITIOS);
}

function carpetaProyecto_(proyecto) {
  const it = carpetaSitios_().getFoldersByName(proyecto);
  return it.hasNext() ? it.next() : null;
}

/** Revisa y ordena los archivos subidos: rutas seguras, que exista index.html y tamaño máximo. */
function validarArchivos_(lista) {
  if (!Array.isArray(lista) || !lista.length) throw new Error('Sube los archivos del diseño (al menos el .html).');
  if (lista.length > 300) throw new Error('Máximo 300 archivos por página.');
  let total = 0;
  const vistos = {};
  const archivos = lista.map(a => {
    const ruta = String(a.ruta || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
    if (!ruta || ruta.length > 200 || /(^|\/)\.\.?(\/|$)/.test(ruta) || /[<>:"|?*\x00-\x1f]/.test(ruta))
      throw new Error('Nombre de archivo no permitido: ' + ruta);
    if (vistos[ruta.toLowerCase()]) throw new Error('Archivo repetido: ' + ruta);
    vistos[ruta.toLowerCase()] = true;
    const data = String(a.base64 || '');
    total += Math.floor(data.length * 3 / 4);
    return { file: ruta, data: data, encoding: 'base64' };
  });
  if (total > MAX_BYTES_SITIO) throw new Error('Los archivos pesan más de 15 MB. Comprime las imágenes o súbelas a otro lado.');
  if (!archivos.some(a => a.file.toLowerCase() === 'index.html')) {
    const htmls = archivos.filter(a => /\.html?$/i.test(a.file) && a.file.indexOf('/') < 0);
    if (htmls.length !== 1) throw new Error('Falta el archivo index.html (la página de inicio) en la raíz.');
    htmls[0].file = 'index.html';
  }
  return archivos;
}

/** Guarda una copia de los archivos en Drive para poder volver a publicar sin subirlos otra vez. */
function guardarArchivosDrive_(proyecto, archivos) {
  const vieja = carpetaProyecto_(proyecto);
  if (vieja) vieja.setTrashed(true);
  const carpeta = carpetaSitios_().createFolder(proyecto);
  archivos.forEach(a => carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(a.data), null, a.file)));
}

function leerArchivosDrive_(proyecto) {
  const carpeta = carpetaProyecto_(proyecto);
  if (!carpeta) throw new Error('No encontré los archivos guardados de esta página: súbelos de nuevo.');
  const out = [];
  const it = carpeta.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    out.push({ file: f.getName(), data: Utilities.base64Encode(f.getBlob().getBytes()), encoding: 'base64' });
  }
  if (!out.length) throw new Error('La carpeta de archivos de esta página está vacía: súbelos de nuevo.');
  return out;
}

function indexGuardado_(proyecto) {
  try {
    const c = carpetaProyecto_(proyecto);
    const it = c && c.getFilesByName('index.html');
    return it && it.hasNext() ? it.next().getBlob().getDataAsString('UTF-8') : '';
  } catch (e) { return ''; }
}

/* ---------------- Vista previa y generación ---------------- */

function vistaPreviaSitio(d) { return plantillaSitio(d); }

function slug_(t) {
  const s = String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  return s || 'sitio';
}

/**
 * Publica (o vuelve a publicar) la página y, si se pide, crea y envía el link de pago.
 * d: datos de la empresa + { proyecto (si ya existe), idCliente, dominio, valor, cobrar (bool), correoCliente }
 */
function generarSitio(d) {
  d = d || {};
  if (!String(d.empresa || '').trim()) throw new Error('Escribe el nombre de la empresa.');
  const cfg = props_().getProperties();
  if (!cfg.VERCEL_TOKEN) throw new Error('Falta la llave de Vercel. Agrégala en Configuración.');
  const valor = Math.round(Number(String(d.valor || '').replace(/[^\d]/g, '')) || 0);
  if (d.cobrar) {
    if (!cfg.BOLD_API_KEY) throw new Error('Falta la llave de Bold. Agrégala en Configuración o desmarca "Enviar link de pago".');
    if (valor < 1000) throw new Error('Escribe el valor a cobrar (mínimo $1.000).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.correoCliente || '').trim())) throw new Error('Escribe el correo del cliente para enviarle el link de pago.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const h = hojaSitios_();
    let fila = d.proyecto ? filaSitio_(h, d.proyecto) : -1;
    const proyecto = fila > 0 ? String(h.getRange(fila, 1).getValue()) : proyectoLibre_(h, slug_(d.empresa));
    // Diseño propio (archivos subidos) o página desde cero con la plantilla de Materia.
    let datos, archivos;
    if (d.modo === 'html') {
      if (d.archivos && d.archivos.length) {
        archivos = validarArchivos_(d.archivos);
        guardarArchivosDrive_(proyecto, archivos);
      } else {
        archivos = leerArchivosDrive_(proyecto);
      }
      datos = { modo: 'html', empresa: String(d.empresa).trim().slice(0, 200), archivos: archivos.map(a => a.file).slice(0, 300) };
    } else {
      datos = datosLimpios_(d);
      archivos = [{ file: 'index.html', data: Utilities.base64Encode(plantillaSitio(datos), Utilities.Charset.UTF_8), encoding: 'base64' }];
    }

    // 1. Publicar en Vercel
    const pub = publicarVercel_(proyecto, archivos);
    const ahora = new Date();

    // 2. Dominio propio (si ya está comprado/registrado en otro lado, se conecta; si no, queda pendiente)
    const dominio = normalizarDominio_(d.dominio);
    let dns = null, estadoDominio = fila > 0 ? h.getRange(fila, S['Estado dominio']).getValue() : '';
    if (dominio && d.dominioYaEsDelCliente && !/^(Comprado|Entregado)/.test(estadoDominio)) {
      dns = conectarDominio_(proyecto, dominio);
      estadoDominio = dns.verificado ? 'Del cliente – conectado' : 'Del cliente – falta DNS';
    } else if (dominio && !/^(Del cliente|Comprado|Entregado)/.test(estadoDominio)) {
      estadoDominio = 'Pendiente de compra';
    } else if (!dominio) {
      estadoDominio = '';
    }

    // 3. Link de pago Bold + correo
    let pago = null;
    if (d.cobrar) {
      pago = crearLinkBold_(proyecto, datos.empresa, valor, d.descripcionPago);
      enviarCorreoPago_(d.correoCliente, datos.empresa, pub.url, pago.url, valor, dominio, d.mensaje);
    }

    // 4. Guardar en la hoja "Sitios"
    const json = JSON.stringify(datos);
    if (fila < 0) {
      h.appendRow([proyecto, ahora, d.idCliente || '', datos.empresa, d.correoCliente || '', pub.url, dominio, estadoDominio,
        valor || '', pago ? pago.url : '', pago ? pago.id : '', pago ? 'Enviado' : 'Sin cobro', json, ahora]);
      fila = h.getLastRow();
    } else {
      const set = (col, v) => h.getRange(fila, S[col]).setValue(v);
      set('Empresa', datos.empresa); set('URL', pub.url); set('Dominio propio', dominio); set('Estado dominio', estadoDominio);
      if (d.idCliente) set('ID cliente', d.idCliente);
      if (d.correoCliente) set('Correo cliente', d.correoCliente);
      if (pago) { set('Valor (COP)', valor); set('Link de pago', pago.url); set('ID link Bold', pago.id); set('Estado pago', 'Enviado'); }
      set('Datos', json); set('Última publicación', ahora);
    }

    // 5. Reflejarlo en la ficha del cliente (si se eligió uno)
    if (d.idCliente) actualizarCliente_(d.idCliente, pub.url, pago ? valor : null);

    return { proyecto: proyecto, url: pub.url, dominio: dominio, estadoDominio: estadoDominio, dns: dns,
      pago: pago ? { url: pago.url, valor: valor, correo: d.correoCliente } : null, sitios: listaSitios() };
  } finally {
    lock.releaseLock();
  }
}

function datosLimpios_(d) {
  const campos = ['empresa', 'eslogan', 'descripcion', 'servicios', 'ciudad', 'direccion', 'horario', 'telefono', 'whatsapp',
    'correo', 'instagram', 'facebook', 'tiktok', 'logo', 'imagen', 'color', 'color2'];
  const o = {};
  campos.forEach(k => o[k] = String(d[k] == null ? '' : d[k]).trim().slice(0, 5000));
  return o;
}

// Evita chocar con un proyecto de otra empresa ya guardado en la hoja.
function proyectoLibre_(h, base) {
  const usados = h.getLastRow() > 1 ? h.getRange(2, 1, h.getLastRow() - 1, 1).getValues().flat().map(String) : [];
  let p = base, n = 2;
  while (usados.indexOf(p) >= 0) p = base + '-' + n++;
  return p;
}

function actualizarCliente_(id, url, valor) {
  try {
    const hoja = hojaClientes();
    const fila = filaDeCliente(hoja, id);
    hoja.getRange(fila, C['Tiene página web']).setValue('Sí');
    hoja.getRange(fila, C['Página web']).setValue(url);
    if (valor) {
      hoja.getRange(fila, C['Valor propuesta (COP)']).setValue(valor);
      hoja.getRange(fila, C['Estado de pago']).setValue('Propuesta enviada');
    }
    hoja.getRange(fila, C['Última actualización']).setValue(new Date());
    registrarBitacora(id, hoja.getRange(fila, C['Nombre']).getValue(), 'Entrega',
      'Página web publicada en ' + url + (valor ? ' · link de pago enviado por $ ' + valor.toLocaleString('es-CO') : ''), '', '');
  } catch (e) {
    console.error('No pude actualizar el cliente ' + id + ': ' + e.message);
  }
}

/* ---------------- Vercel ---------------- */

function vercel_(metodo, ruta, cuerpo, yaReintento) {
  const p = props_().getProperties();
  const team = p.VERCEL_TEAM_ID ? (ruta.indexOf('?') >= 0 ? '&' : '?') + 'teamId=' + encodeURIComponent(p.VERCEL_TEAM_ID) : '';
  const opciones = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + p.VERCEL_TOKEN } };
  if (cuerpo !== undefined) { opciones.contentType = 'application/json'; opciones.payload = JSON.stringify(cuerpo); }
  const r = UrlFetchApp.fetch(VERCEL_API + ruta + team, opciones);
  let j = {};
  try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) {}
  const code = r.getResponseCode();
  if (code >= 300) {
    const err = new Error('Vercel (' + code + ') en ' + metodo.toUpperCase() + ' ' + ruta.split('?')[0] + ': ' + ((j.error && (j.error.message || j.error.code)) || r.getContentText().slice(0, 300)));
    err.codigo = j.error && j.error.code; err.status = code;
    // Una cuenta de Vercel puede ser un "equipo": el token solo sirve indicando su ID. Se busca solo y se reintenta una vez.
    if (code === 403 && !p.VERCEL_TEAM_ID && !yaReintento && ruta.indexOf('/v2/teams') < 0 && detectarEquipo_()) return vercel_(metodo, ruta, cuerpo, true);
    throw err;
  }
  return j;
}

// Sube cada archivo por separado: dentro del despliegue, Vercel no acepta más de 10 MB en total.
// Devuelve las referencias { file, sha, size } que usa POST /v13/deployments.
function subirArchivosVercel_(archivos) {
  const refs = [], pendientes = {};
  archivos.forEach(a => {
    const bytes = Utilities.base64Decode(a.data);
    const sha = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, bytes).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
    refs.push({ file: a.file, sha: sha, size: bytes.length });
    pendientes[sha] = { file: a.file, bytes: bytes };
  });
  let faltan = Object.keys(pendientes), error = '';
  for (let intento = 0; intento < 3 && faltan.length; intento++) {
    if (intento) Utilities.sleep(1500);
    const p = props_().getProperties();
    const url = VERCEL_API + '/v2/files' + (p.VERCEL_TEAM_ID ? '?teamId=' + encodeURIComponent(p.VERCEL_TEAM_ID) : '');
    const fallidos = [];
    for (let i = 0; i < faltan.length; i += 10) {
      const lote = faltan.slice(i, i + 10);
      UrlFetchApp.fetchAll(lote.map(sha => ({
        url: url, method: 'post', muteHttpExceptions: true, contentType: 'application/octet-stream', payload: pendientes[sha].bytes,
        headers: { Authorization: 'Bearer ' + p.VERCEL_TOKEN, 'x-vercel-digest': sha }
      }))).forEach((r, k) => {
        const code = r.getResponseCode();
        if (code < 300) return;
        fallidos.push(lote[k]);
        error = 'Vercel (' + code + ') al subir ' + pendientes[lote[k]].file + ': ' + r.getContentText().slice(0, 300);
        const reintentable = code === 429 || code >= 500 || (code === 403 && !p.VERCEL_TEAM_ID && detectarEquipo_());
        if (!reintentable) throw new Error(error);
      });
    }
    faltan = fallidos;
  }
  if (faltan.length) throw new Error(error);
  return refs;
}

function publicarVercel_(proyecto, archivos) {
  const dep = vercel_('post', '/v13/deployments?skipAutoDetectionConfirmation=1', {
    name: proyecto,
    target: 'production',
    projectSettings: { framework: null },
    files: subirArchivosVercel_(archivos)
  });

  // Que la página sea pública (Vercel protege por defecto las vistas previas, no producción; se desactiva por si acaso).
  try { vercel_('patch', '/v9/projects/' + encodeURIComponent(dep.projectId || proyecto), { ssoProtection: null }); } catch (e) { console.warn(e.message); }

  // Esperar a que quede lista para leer su dirección final.
  let info = dep;
  for (let i = 0; i < 12 && ['READY', 'ERROR', 'CANCELED'].indexOf(info.readyState) < 0; i++) {
    Utilities.sleep(2500);
    info = vercel_('get', '/v13/deployments/' + encodeURIComponent(dep.id));
  }
  if (info.readyState === 'ERROR' || info.readyState === 'CANCELED') throw new Error('Vercel no pudo publicar la página (' + info.readyState + ').');

  const alias = (info.alias || dep.alias || []).filter(a => /\.vercel\.app$/.test(a)).sort((a, b) => a.length - b.length);
  const dominio = alias[0] || proyectoDominioVercel_(dep.projectId || proyecto) || info.url || dep.url;
  return { url: 'https://' + dominio, id: dep.id, projectId: dep.projectId };
}

function proyectoDominioVercel_(proyecto) {
  try {
    const r = vercel_('get', '/v9/projects/' + encodeURIComponent(proyecto) + '/domains');
    const doms = (r.domains || []).map(x => x.name).filter(n => /\.vercel\.app$/.test(n)).sort((a, b) => a.length - b.length);
    return doms[0] || '';
  } catch (e) { return ''; }
}

// Busca el equipo al que pertenece el token. Si hay uno solo, lo guarda. Devuelve su ID o ''.
function detectarEquipo_() {
  try {
    const r = UrlFetchApp.fetch(VERCEL_API + '/v2/teams?limit=20', { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + props_().getProperty('VERCEL_TOKEN') } });
    if (r.getResponseCode() >= 300) return '';
    const t = JSON.parse(r.getContentText() || '{}').teams || [];
    if (t.length !== 1) return '';
    props_().setProperty('VERCEL_TEAM_ID', t[0].id);
    return t[0].id;
  } catch (e) { return ''; }
}

/** Prueba la conexión con Vercel: quién es el dueño del token y qué proyectos ve. */
function probarVercel() {
  if (!props_().getProperty('VERCEL_TOKEN')) throw new Error('Aún no hay token de Vercel guardado.');
  const out = { pasos: [] };
  try {
    const u = vercel_('get', '/v2/user').user || {};
    out.pasos.push('✓ El token es válido: cuenta ' + (u.username || u.email || u.id) + (u.defaultTeamId ? ' (equipo por defecto ' + u.defaultTeamId + ')' : ''));
    const eq = props_().getProperty('VERCEL_TEAM_ID');
    if (eq) out.pasos.push('✓ Se usa el ID de equipo ' + eq + (props_().getProperty('VERCEL_TEAM_ID') ? ' (guardado automáticamente o desde Configuración)' : ''));
  } catch (e) {
    out.pasos.push('✗ El token no sirve: ' + e.message);
    try {
      const r = UrlFetchApp.fetch(VERCEL_API + '/v2/teams?limit=20', { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + props_().getProperty('VERCEL_TOKEN') } });
      out.pasos.push('Consulta de equipos: HTTP ' + r.getResponseCode() + (r.getResponseCode() < 300 ? ' → ' + ((JSON.parse(r.getContentText()).teams || []).map(t => t.slug + ' = ' + t.id).join(', ') || 'ninguno') : ' (el token parece mal copiado o ya no existe: crea otro y vuelve a guardarlo)'));
    } catch (x) {}
    return out;
  }
  try {
    const p = vercel_('get', '/v9/projects?limit=20').projects || [];
    out.pasos.push('✓ Puede ver ' + p.length + ' proyectos: ' + p.map(x => x.name).slice(0, 8).join(', '));
  } catch (e) { out.pasos.push('✗ No puede listar proyectos: ' + e.message); }
  return out;
}

/** Agrega el dominio (y www) al proyecto y devuelve los registros DNS que hay que configurar. */
function conectarDominio_(proyecto, dominio) {
  const agregar = nombre => {
    try { return vercel_('post', '/v10/projects/' + encodeURIComponent(proyecto) + '/domains', { name: nombre }); }
    catch (e) { if (e.status === 409) return { name: nombre, verified: true, yaEstaba: true }; throw e; }
  };
  const raiz = agregar(dominio);
  const partes = dominio.split('.').length;
  const esRaiz = partes === 2 || (partes === 3 && /\.(com|net|org|gov|edu)\.co$/.test(dominio));
  let www = null;
  if (esRaiz) {
    try { www = agregar('www.' + dominio); } catch (e) { console.warn(e.message); }
  }
  const registros = [];
  if (esRaiz) {
    registros.push({ tipo: 'A', nombre: '@', valor: '76.76.21.21' });
    registros.push({ tipo: 'CNAME', nombre: 'www', valor: 'cname.vercel-dns.com' });
  } else {
    registros.push({ tipo: 'CNAME', nombre: dominio.split('.')[0], valor: 'cname.vercel-dns.com' });
  }
  [raiz, www].filter(Boolean).forEach(x => (x.verification || []).forEach(v =>
    registros.push({ tipo: v.type, nombre: v.domain, valor: v.value })));
  // "verified" solo dice que Vercel aceptó el dominio; "misconfigured" dice si el DNS todavía apunta a otro servidor.
  let apunta = false;
  if (raiz.verified) {
    try { apunta = vercel_('get', '/v6/domains/' + encodeURIComponent(dominio) + '/config').misconfigured === false; } catch (e) { console.warn(e.message); }
  }
  return { verificado: apunta, registros: registros };
}

/** Consulta si un dominio está disponible y su precio (USD, por año) en Vercel. */
function consultarDominio(dominio) {
  dominio = normalizarDominio_(dominio);
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominio)) throw new Error('Escribe un dominio válido, por ejemplo miempresa.com');
  const tld = terminacionSoportada_(dominio);
  if (tld === false) return { dominio: dominio, disponible: false, motivo: 'Vercel no vende dominios con esa terminación.' };
  const r = vercel_('post', '/v1/registrar/domains/search', { domains: [dominio] });
  const x = (r.results || [])[0] || {};
  const disponible = x.available === true || x.available === 'true';
  return { dominio: dominio, disponible: disponible, precio: Number(x.price) || null, renovacion: Number(x.renewalPrice) || null,
    premium: x.premium === true || x.premium === 'true', anios: x.years,
    motivo: disponible ? '' : 'Ya está registrado por alguien más.' };
}

// true / false según la lista de terminaciones que vende Vercel; null si no se pudo consultar.
function terminacionSoportada_(dominio) {
  const cache = CacheService.getScriptCache();
  let lista = cache.get('tlds_vercel');
  if (!lista) {
    try { lista = JSON.stringify(vercel_('get', '/v1/registrar/tlds/supported')); cache.put('tlds_vercel', lista, 21600); }
    catch (e) { console.warn('TLDs: ' + e.message); return null; }
  }
  const tlds = (JSON.parse(lista) || []).map(t => String(t).toLowerCase().replace(/^\./, ''));
  if (!tlds.length) return null;
  const partes = dominio.split('.');
  for (let i = 1; i < partes.length; i++) if (tlds.indexOf(partes.slice(i).join('.')) >= 0) return true;
  return false;
}

/**
 * Compra el dominio en Vercel (con la tarjeta registrada en tu cuenta de Vercel) y lo conecta al proyecto.
 * Solo se llama desde el botón "Comprar y conectar", que pide confirmación con el precio.
 */
function comprarDominio(proyecto, dominio, precioEsperado) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return comprarDominio_(proyecto, dominio, precioEsperado); } finally { lock.releaseLock(); }
}

function comprarDominio_(proyecto, dominio, precioEsperado) {
  dominio = normalizarDominio_(dominio);
  const h0 = hojaSitios_();
  const f0 = filaSitio_(h0, proyecto);
  if (f0 > 0 && /^(Comprado|Del cliente|Entregado)/.test(String(h0.getRange(f0, S['Estado dominio']).getValue())))
    throw new Error('Ese dominio ya fue comprado o conectado; no se vuelve a comprar.');
  const cfg = configSitios();
  const c = cfg.contacto || {};
  const faltan = ['firstName', 'lastName', 'email', 'phone', 'address1', 'city', 'state', 'zip', 'country'].filter(k => !String(c[k] || '').trim());
  if (faltan.length) throw new Error('Completa los datos del titular del dominio en Configuración.');
  const r = vercel_('post', '/v1/registrar/domains/' + encodeURIComponent(dominio) + '/buy', {
    autoRenew: true, years: 1, expectedPrice: Number(precioEsperado), contactInformation: c
  });
  const h = hojaSitios_();
  const fila = filaSitio_(h, proyecto);
  if (fila > 0) { h.getRange(fila, S['Dominio propio']).setValue(dominio); h.getRange(fila, S['Estado dominio']).setValue('Comprado – conectando'); }

  // El registro tarda unos segundos; se intenta conectar de una vez y, si no, queda para "Conectar".
  let dns = null;
  try {
    Utilities.sleep(5000);
    dns = conectarDominio_(proyecto, dominio);
    if (fila > 0) h.getRange(fila, S['Estado dominio']).setValue('Comprado – conectado');
  } catch (e) { console.warn('Conectar después de comprar: ' + e.message); }
  if (fila > 0) {
    const idCliente = h.getRange(fila, S['ID cliente']).getValue();
    if (idCliente) registrarBitacora(idCliente, h.getRange(fila, S['Empresa']).getValue(), 'Nota interna',
      'Dominio ' + dominio + ' comprado en Vercel por US$ ' + precioEsperado + ' (orden ' + r.orderId + ').', '', '');
  }
  return { orden: r.orderId, dns: dns, sitios: listaSitios() };
}

/** Conecta un dominio (comprado o que el cliente ya tenía) a un proyecto existente. */
function conectarDominio(proyecto, dominio) {
  dominio = normalizarDominio_(dominio);
  const dns = conectarDominio_(proyecto, dominio);
  const h = hojaSitios_();
  const fila = filaSitio_(h, proyecto);
  if (fila > 0) {
    h.getRange(fila, S['Dominio propio']).setValue(dominio);
    const comprado = /^Comprado/.test(String(h.getRange(fila, S['Estado dominio']).getValue()));
    h.getRange(fila, S['Estado dominio']).setValue(comprado ? (dns.verificado ? 'Comprado – conectado' : 'Comprado – conectando')
      : (dns.verificado ? 'Del cliente – conectado' : 'Del cliente – falta DNS'));
  }
  return { dns: dns, sitios: listaSitios() };
}

/**
 * Entrega el dominio al cliente (con tu autorización: botón + confirmación en el panel).
 * Pide a Vercel el código de autorización (EPP) y se lo envía al cliente con copia a ti,
 * para que lo traslade a su propio proveedor (GoDaddy, Hostinger, etc.).
 */
function entregarDominio(proyecto, correo) {
  const h = hojaSitios_();
  const fila = filaSitio_(h, proyecto);
  if (fila < 0) throw new Error('No encontré esa página.');
  const r = h.getRange(fila, 1, 1, COLS_SITIOS.length).getValues()[0];
  const dominio = normalizarDominio_(r[S['Dominio propio'] - 1]);
  if (!dominio) throw new Error('Esta página no tiene dominio propio.');
  if (!/^Comprado/.test(r[S['Estado dominio'] - 1])) throw new Error('Solo se entregan dominios comprados por Materia.');
  correo = String(correo || r[S['Correo cliente'] - 1] || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new Error('Escribe el correo del cliente.');

  let codigo;
  try {
    codigo = vercel_('get', '/v1/registrar/domains/' + encodeURIComponent(dominio) + '/auth-code').authCode;
  } catch (e) {
    if (e.codigo === 'domain_cannot_be_transfered_out_until')
      throw new Error('Aún no se puede trasladar: los dominios recién comprados quedan bloqueados unos días (normalmente 60). ' + e.message);
    throw e;
  }
  if (!codigo) throw new Error('Vercel no devolvió el código de autorización.');

  const yo = Session.getEffectiveUser().getEmail();
  const empresa = r[S['Empresa'] - 1];
  MailApp.sendEmail({
    to: correo, cc: yo, replyTo: yo, name: 'Materia',
    subject: 'Autorización para trasladar tu dominio ' + dominio,
    body: 'Autorizamos el traslado del dominio ' + dominio + ' a tu nombre.\nCódigo de autorización (EPP): ' + codigo +
      '\n\nPasos: 1) Crea una cuenta en el proveedor que prefieras. 2) Elige "Transferir dominio", escribe ' + dominio +
      ' y pega el código. 3) Paga la transferencia (incluye un año de renovación). Te llegará un correo para aprobarla.',
    htmlBody: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#121110">' +
      '<h1 style="font-family:Georgia,serif;font-weight:600;font-size:24px">Autorizamos el traslado de ' + esc_(dominio) + '</h1>' +
      '<p>Como lo acordamos, el dominio de <b>' + esc_(empresa) + '</b> puede pasar a tu nombre. Este es el código de autorización (EPP):</p>' +
      '<p style="font:bold 18px monospace;background:#F4EFE6;padding:14px;border-radius:10px">' + esc_(codigo) + '</p>' +
      '<ol><li>Crea una cuenta en el proveedor que prefieras (GoDaddy, Hostinger, Namecheap, etc.).</li>' +
      '<li>Elige <b>Transferir dominio</b>, escribe <b>' + esc_(dominio) + '</b> y pega el código.</li>' +
      '<li>Paga la transferencia (normalmente incluye un año más de renovación).</li>' +
      '<li>Si quieres que tu página siga funcionando, conserva estos registros DNS: <code>A @ 76.76.21.21</code> y <code>CNAME www cname.vercel-dns.com</code>.</li></ol>' +
      '<p style="font-size:13px;color:#6E6A62">Guarda este código en privado: quien lo tenga puede trasladar el dominio. Materia es una marca de Lakaja Tech S.A.S.</p></div>'
  });

  h.getRange(fila, S['Estado dominio']).setValue('Entregado al cliente');
  if (r[S['ID cliente'] - 1]) registrarBitacora(r[S['ID cliente'] - 1], empresa, 'Correo',
    'Autorizado el traslado del dominio ' + dominio + ': código EPP enviado a ' + correo + '.', '', '');
  return { correo: correo, dominio: dominio, sitios: listaSitios() };
}

/* ---------------- Bold ---------------- */

function bold_(metodo, ruta, cuerpo) {
  const llave = props_().getProperty('BOLD_API_KEY');
  const opciones = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'x-api-key ' + llave } };
  if (cuerpo !== undefined) { opciones.contentType = 'application/json'; opciones.payload = JSON.stringify(cuerpo); }
  const r = UrlFetchApp.fetch(BOLD_API + ruta, opciones);
  let j = {};
  try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) {}
  if (r.getResponseCode() >= 300 || (j.errors && j.errors.length)) {
    const m = (j.errors || []).map(e => e.message || e.detail || JSON.stringify(e)).join('; ') || r.getContentText().slice(0, 300);
    throw new Error('Bold (' + r.getResponseCode() + '): ' + m);
  }
  return j;
}

function crearLinkBold_(proyecto, empresa, valor, descripcion) {
  const desc = String(descripcion || ('Página web ' + empresa)).replace(/\s+/g, ' ').trim().slice(0, 100);
  const r = bold_('post', '/online/link/v1', {
    amount_type: 'CLOSE',
    amount: { currency: 'COP', total_amount: valor, tip_amount: 0 },
    reference: (proyecto.replace(/[^a-zA-Z0-9_-]/g, '') + '-' + Date.now()).slice(-60),
    description: desc.length >= 2 ? desc : 'Página web'
  });
  const p = r.payload || {};
  if (!p.url) throw new Error('Bold no devolvió el link de pago.');
  return { url: p.url, id: p.payment_link };
}

const ESTADOS_BOLD = { ACTIVE: 'Enviado', PROCESSING: 'En proceso', PAID: 'Pagado', REJECTED: 'Rechazado', CANCELLED: 'Cancelado', EXPIRED: 'Vencido' };

/** Consulta en Bold el estado de los links pendientes y actualiza la hoja (y la ficha del cliente si quedó pagado). */
function revisarPagos() {
  if (!props_().getProperty('BOLD_API_KEY')) return listaSitios();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return listaSitios(); // otra revisión está en curso
  try { revisarPagos_(); } finally { lock.releaseLock(); }
  return listaSitios();
}

function revisarPagos_() {
  const h = hojaSitios_();
  if (h.getLastRow() < 2) return [];
  const filas = h.getRange(2, 1, h.getLastRow() - 1, COLS_SITIOS.length).getValues();
  filas.forEach((r, i) => {
    const id = r[S['ID link Bold'] - 1];
    const estado = r[S['Estado pago'] - 1];
    if (!id || estado === 'Pagado') return;
    try {
      const j = bold_('get', '/online/link/v1/' + encodeURIComponent(id));
      const nuevo = ESTADOS_BOLD[(j.payload || j).status] || estado;
      if (nuevo !== estado) {
        h.getRange(i + 2, S['Estado pago']).setValue(nuevo);
        if (nuevo === 'Pagado') pagoRecibido_(r);
      }
    } catch (e) { console.warn('Bold ' + id + ': ' + e.message); }
  });
}

/** Si el cliente pidió dominio y está pendiente, lo compra solo cuando cumple el tope. Devuelve el texto para el correo. */
function compraAutomatica_(r) {
  const dominio = r[S['Dominio propio'] - 1];
  if (!dominio || r[S['Estado dominio'] - 1] !== 'Pendiente de compra') return '';
  const cfg = configSitios();
  const enlace = ' Cómpralo o revísalo desde <b>Páginas creadas</b> en el panel.';
  if (!cfg.autoCompra) return '<p>Falta comprar el dominio <b>' + esc_(dominio) + '</b> (la compra automática está apagada).' + enlace + '</p>';
  try {
    const q = consultarDominio(dominio);
    if (!q.disponible) return '<p>⚠ No compré <b>' + esc_(dominio) + '</b>: ' + esc_(q.motivo || 'no está disponible') + enlace + '</p>';
    if (q.premium) return '<p>⚠ No compré <b>' + esc_(dominio) + '</b>: es un dominio premium (US$ ' + q.precio + ').' + enlace + '</p>';
    if (!q.precio || q.precio > cfg.tope) return '<p>⚠ No compré <b>' + esc_(dominio) + '</b>: cuesta US$ ' + q.precio + ' y tu tope es US$ ' + cfg.tope + '.' + enlace + '</p>';
    const x = comprarDominio_(r[0], dominio, q.precio);
    return '<p>✓ Compré <b>' + esc_(dominio) + '</b> por US$ ' + q.precio + ' (orden ' + esc_(x.orden) + ')' +
      (x.dns ? ' y quedó conectado a la página.' : '. Aún no se pudo conectar: en unos minutos usa "Ver DNS / reintentar".') + '</p>';
  } catch (e) {
    return '<p>⚠ Falló la compra automática de <b>' + esc_(dominio) + '</b>: ' + esc_(e.message) + enlace + '</p>';
  }
}

function pagoRecibido_(r) {
  const dominioTxt = compraAutomatica_(r);
  const idCliente = r[S['ID cliente'] - 1];
  if (idCliente) {
    try {
      const hoja = hojaClientes();
      const fila = filaDeCliente(hoja, idCliente);
      hoja.getRange(fila, C['Estado de pago']).setValue('Pagado completo');
      hoja.getRange(fila, C['Última actualización']).setValue(new Date());
      registrarBitacora(idCliente, hoja.getRange(fila, C['Nombre']).getValue(), 'Nota interna',
        'Pago recibido en Bold por la página web ' + r[S['URL'] - 1], '', '');
    } catch (e) { console.warn(e.message); }
  }
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: '✓ Pago recibido · ' + r[S['Empresa'] - 1],
    htmlBody: '<p>Bold confirmó el pago de <b>' + esc_(r[S['Empresa'] - 1]) + '</b> por $ ' + Number(r[S['Valor (COP)'] - 1] || 0).toLocaleString('es-CO') +
      '.</p><p>Página: <a href="' + esc_(r[S['URL'] - 1]) + '">' + esc_(r[S['URL'] - 1]) + '</a></p>' +
      dominioTxt,
    name: 'Materia'
  });
}

/** Revisión automática cada hora (se activa con el botón "Revisar pagos cada hora"). */
function activarRevisionPagos() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'revisarPagos').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('revisarPagos').timeBased().everyHours(1).create();
  return true;
}

/* ---------------- Correo al cliente ---------------- */

function enviarCorreoPago_(correo, empresa, url, linkPago, valor, dominio, mensaje) {
  const yo = Session.getEffectiveUser().getEmail();
  const monto = '$ ' + Number(valor).toLocaleString('es-CO') + ' COP';
  const extra = String(mensaje || '').trim();
  const html =
    '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#121110">' +
    '<p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#6E6A62">Materia · Tu idea, hecha materia</p>' +
    '<h1 style="font-family:Georgia,serif;font-weight:600;font-size:28px;margin:0 0 14px">La página web de ' + esc_(empresa) + ' está lista</h1>' +
    (extra ? '<p>' + esc_(extra).replace(/\n/g, '<br>') + '</p>' : '<p>Hola, ya puedes ver cómo quedó tu página:</p>') +
    '<p><a href="' + esc_(url) + '" style="color:#FF5A1F;font-weight:bold">' + esc_(url.replace(/^https:\/\//, '')) + '</a></p>' +
    (dominio ? '<p>Cuando recibamos el pago la conectamos a tu dominio <b>' + esc_(dominio) + '</b>.</p>' : '') +
    '<p>Valor: <b>' + monto + '</b></p>' +
    '<p style="margin:26px 0"><a href="' + esc_(linkPago) + '" style="background:#121110;color:#F4EFE6;padding:14px 24px;border-radius:999px;text-decoration:none;font-weight:bold">Pagar ahora</a></p>' +
    '<p style="font-size:13px;color:#6E6A62">El pago se hace de forma segura con Bold (tarjeta, PSE, Nequi o Botón Bancolombia).<br>Si el botón no funciona, copia este enlace: ' + esc_(linkPago) + '</p>' +
    '<p style="font-size:13px;color:#6E6A62">Materia es una marca de Lakaja Tech S.A.S.</p></div>';
  MailApp.sendEmail({
    to: correo, cc: yo, replyTo: yo, name: 'Materia',
    subject: 'Tu página web está lista · ' + empresa,
    body: 'La página web de ' + empresa + ' está lista: ' + url + '\nValor: ' + monto + '\nPaga aquí: ' + linkPago,
    htmlBody: html
  });
}
