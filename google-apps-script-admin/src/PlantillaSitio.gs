/**
 * MATERIA — Plantilla de la página web que se genera para cada empresa.
 * Solo JavaScript puro (sin servicios de Google) para poder probarla fuera de Apps Script.
 *
 * d = { empresa, eslogan, descripcion, servicios (texto, una línea por servicio: "Nombre: detalle"),
 *       ciudad, direccion, horario, telefono, whatsapp, correo, instagram, facebook, tiktok,
 *       logo (URL https), imagen (URL https de portada), color, color2 }
 */

function esc_(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function urlSegura_(u) {
  u = String(u || '').trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : '';
}

function colorSeguro_(c, porDefecto) {
  c = String(c || '').trim();
  return /^#[0-9a-f]{6}$/i.test(c) ? c : porDefecto;
}

// Texto oscuro o claro según el color de fondo.
function contraste_(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#14130f' : '#ffffff';
}

function soloDigitos_(t) { return String(t || '').replace(/\D/g, ''); }

// Celular colombiano de 10 dígitos → con indicativo 57.
function numeroWhatsapp_(t) {
  const n = soloDigitos_(t);
  return n.length === 10 ? '57' + n : n;
}

function redSocial_(v, base) {
  v = String(v || '').trim();
  if (!v) return '';
  if (/^https:\/\//i.test(v)) return urlSegura_(v);
  return base + encodeURIComponent(v.replace(/^@/, ''));
}

function listaServicios_(texto) {
  return String(texto || '').split(/\n+/).map(l => l.trim()).filter(Boolean).slice(0, 12).map(l => {
    const i = l.indexOf(':');
    return i > 0 ? { t: l.slice(0, i).trim(), d: l.slice(i + 1).trim() } : { t: l, d: '' };
  });
}

function plantillaSitio(d) {
  d = d || {};
  const empresa = String(d.empresa || '').trim() || 'Mi empresa';
  const color = colorSeguro_(d.color, '#1f4fff');
  const color2 = colorSeguro_(d.color2, '#ffb020');
  const sobreColor = contraste_(color);
  const sobreColor2 = contraste_(color2);
  const logo = urlSegura_(d.logo);
  const imagen = urlSegura_(d.imagen);
  const servicios = listaServicios_(d.servicios);
  const wa = numeroWhatsapp_(d.whatsapp);
  const tel = soloDigitos_(d.telefono);
  const correo = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(String(d.correo || '').trim()) ? String(d.correo).trim() : '';
  const redes = [
    ['Instagram', redSocial_(d.instagram, 'https://instagram.com/')],
    ['Facebook', redSocial_(d.facebook, 'https://facebook.com/')],
    ['TikTok', redSocial_(d.tiktok, 'https://tiktok.com/@')]
  ].filter(r => r[1]);
  const anio = new Date().getFullYear();
  const mensajeWa = encodeURIComponent('Hola ' + empresa + ', vi su página web y quiero más información.');
  const linkWa = wa ? 'https://wa.me/' + wa + '?text=' + mensajeWa : '';
  const iniciales = empresa.split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  const descripcion = String(d.descripcion || '').trim();
  const parrafos = descripcion.split(/\n+/).filter(Boolean).map(p => '<p>' + esc_(p) + '</p>').join('');
  const resumen = descripcion.replace(/\s+/g, ' ').slice(0, 155);

  const marca = logo
    ? '<img class="logo" src="' + esc_(logo) + '" alt="' + esc_(empresa) + '">'
    : '<span class="mono">' + esc_(iniciales) + '</span>';

  const tarjetas = servicios.map((s, i) =>
    '<article class="srv"><span class="n">' + String(i + 1).padStart(2, '0') + '</span><h3>' + esc_(s.t) + '</h3>' +
    (s.d ? '<p>' + esc_(s.d) + '</p>' : '') + '</article>').join('');

  const contacto = [
    linkWa ? '<a class="c" href="' + esc_(linkWa) + '" target="_blank" rel="noopener"><b>WhatsApp</b><span>' + esc_(d.whatsapp) + '</span></a>' : '',
    tel ? '<a class="c" href="tel:+' + (tel.length === 10 ? '57' + tel : tel) + '"><b>Teléfono</b><span>' + esc_(d.telefono) + '</span></a>' : '',
    correo ? '<a class="c" href="mailto:' + esc_(correo) + '"><b>Correo</b><span>' + esc_(correo) + '</span></a>' : '',
    (d.direccion || d.ciudad) ? '<a class="c" href="https://www.google.com/maps/search/?api=1&query=' +
      esc_(encodeURIComponent([d.direccion, d.ciudad].filter(Boolean).join(', '))) + '" target="_blank" rel="noopener"><b>Dirección</b><span>' +
      esc_([d.direccion, d.ciudad].filter(Boolean).join(' · ')) + '</span></a>' : '',
    d.horario ? '<div class="c"><b>Horario</b><span>' + esc_(d.horario) + '</span></div>' : ''
  ].join('');

  const cta = linkWa
    ? '<a class="btn" href="' + esc_(linkWa) + '" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>'
    : correo ? '<a class="btn" href="mailto:' + esc_(correo) + '">Escríbenos</a>' : '<a class="btn" href="#contacto">Contáctanos</a>';

  return '<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + esc_(empresa) + (d.eslogan ? ' · ' + esc_(d.eslogan) : '') + '</title>\n' +
    '<meta name="description" content="' + esc_(resumen || d.eslogan || empresa) + '">\n' +
    '<meta property="og:title" content="' + esc_(empresa) + '">\n' +
    '<meta property="og:description" content="' + esc_(resumen || d.eslogan || '') + '">\n' +
    (imagen ? '<meta property="og:image" content="' + esc_(imagen) + '">\n' : '') +
    '<meta name="theme-color" content="' + color + '">\n' +
    (logo ? '<link rel="icon" href="' + esc_(logo) + '">\n' : '') +
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;800&display=swap" rel="stylesheet">\n' +
    '<style>\n' +
    ':root{--c:' + color + ';--c2:' + color2 + ';--sc:' + sobreColor + ';--sc2:' + sobreColor2 + ';--t:#14130f;--g:#5f5b53;--f:#f7f5f0}\n' +
    '*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;font:17px/1.6 "Plus Jakarta Sans",system-ui,sans-serif;color:var(--t);background:#fff}\n' +
    'a{color:inherit}.wrap{max-width:1120px;margin:0 auto;padding:0 22px}\n' +
    'nav{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.92);backdrop-filter:blur(8px);border-bottom:1px solid #eee}\n' +
    'nav .wrap{display:flex;align-items:center;justify-content:space-between;height:68px;gap:16px}\n' +
    '.brand{display:flex;align-items:center;gap:10px;font-weight:800;text-decoration:none;font-size:19px}\n' +
    '.logo{height:40px;width:auto;max-width:140px;object-fit:contain}\n' +
    '.mono{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:var(--c);color:var(--sc);font-size:15px}\n' +
    'nav ul{display:flex;gap:22px;list-style:none;margin:0;padding:0;font-size:15px}nav ul a{text-decoration:none;color:var(--g)}nav ul a:hover{color:var(--t)}\n' +
    '@media(max-width:640px){nav ul{display:none}}\n' +
    '.hero{background:var(--c);color:var(--sc);position:relative;overflow:hidden}\n' +
    '.hero .wrap{display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:center;padding-top:90px;padding-bottom:90px}\n' +
    '@media(max-width:820px){.hero .wrap{grid-template-columns:1fr;padding-top:60px;padding-bottom:60px}}\n' +
    '.hero h1{font-size:clamp(38px,6vw,68px);line-height:1.02;letter-spacing:-.03em;margin:0 0 18px}\n' +
    '.hero p.lead{font-size:20px;opacity:.9;margin:0 0 30px;max-width:34ch}\n' +
    '.hero .img{aspect-ratio:4/3;border-radius:28px;background:var(--c2) center/cover no-repeat;box-shadow:0 30px 60px rgba(0,0,0,.18)}\n' +
    '.hero .blob{aspect-ratio:1;border-radius:50%;background:var(--c2);display:grid;place-items:center;color:var(--sc2);font-size:clamp(60px,10vw,120px);font-weight:800}\n' +
    '.btn{display:inline-block;background:var(--c2);color:var(--sc2);padding:15px 26px;border-radius:999px;text-decoration:none;font-weight:600;transition:transform .15s}\n' +
    '.btn:hover{transform:translateY(-2px)}\n' +
    'section.s{padding:90px 0}section.alt{background:var(--f)}\n' +
    '.eyebrow{font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:var(--c);font-weight:600;margin:0 0 10px}\n' +
    'h2{font-size:clamp(30px,4vw,44px);line-height:1.1;letter-spacing:-.02em;margin:0 0 22px}\n' +
    '.about{display:grid;grid-template-columns:.8fr 1.2fr;gap:40px}@media(max-width:820px){.about{grid-template-columns:1fr}}\n' +
    '.about p{color:var(--g);margin:0 0 14px}\n' +
    '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px}\n' +
    '.srv{background:#fff;border-radius:20px;padding:26px;border:1px solid #ebe7de}\n' +
    '.srv .n{display:inline-grid;place-items:center;width:38px;height:38px;border-radius:50%;background:var(--c);color:var(--sc);font-size:13px;font-weight:600}\n' +
    '.srv h3{margin:16px 0 6px;font-size:20px}.srv p{margin:0;color:var(--g);font-size:15px}\n' +
    '.contact{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}\n' +
    '.c{display:block;text-decoration:none;background:#fff;border:1px solid #ebe7de;border-radius:18px;padding:20px}\n' +
    'a.c:hover{border-color:var(--c)}.c b{display:block;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--c)}.c span{font-size:17px;word-break:break-word}\n' +
    'footer{background:var(--t);color:#cfcac0;padding:34px 0;font-size:14px}\n' +
    'footer .wrap{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}footer a{color:#fff;margin-left:14px}\n' +
    '.wa{position:fixed;right:18px;bottom:18px;width:58px;height:58px;border-radius:50%;background:#25d366;display:grid;place-items:center;box-shadow:0 10px 24px rgba(0,0,0,.25);z-index:9}\n' +
    '.wa svg{width:30px;height:30px;fill:#fff}\n' +
    '</style>\n</head>\n<body>\n' +
    '<nav><div class="wrap"><a class="brand" href="#">' + marca + '<span>' + esc_(empresa) + '</span></a>' +
    '<ul><li><a href="#nosotros">Nosotros</a></li>' + (servicios.length ? '<li><a href="#servicios">Servicios</a></li>' : '') +
    '<li><a href="#contacto">Contacto</a></li></ul></div></nav>\n' +
    '<header class="hero"><div class="wrap"><div>' +
    (d.ciudad ? '<p class="eyebrow" style="color:inherit;opacity:.8">' + esc_(d.ciudad) + '</p>' : '') +
    '<h1>' + esc_(d.eslogan || empresa) + '</h1>' +
    (d.eslogan ? '<p class="lead">' + esc_(empresa) + '</p>' : '') + cta + '</div>' +
    (imagen ? '<div class="img" role="img" aria-label="' + esc_(empresa) + '" style="background-image:url(\'' + esc_(imagen) + '\')"></div>'
      : '<div class="blob" aria-hidden="true">' + esc_(iniciales) + '</div>') +
    '</div></header>\n' +
    '<section class="s" id="nosotros"><div class="wrap about"><div><p class="eyebrow">Quiénes somos</p><h2>' + esc_(empresa) + '</h2></div><div>' +
    (parrafos || '<p>Conoce más sobre nosotros escribiéndonos.</p>') + '</div></div></section>\n' +
    (servicios.length ? '<section class="s alt" id="servicios"><div class="wrap"><p class="eyebrow">Lo que hacemos</p><h2>Nuestros servicios</h2><div class="grid">' +
      tarjetas + '</div></div></section>\n' : '') +
    '<section class="s" id="contacto"><div class="wrap"><p class="eyebrow">Hablemos</p><h2>Contáctanos</h2><div class="contact">' +
    (contacto || '<p>Pronto publicaremos nuestros datos de contacto.</p>') + '</div></div></section>\n' +
    '<footer><div class="wrap"><span>© ' + anio + ' ' + esc_(empresa) + '</span><span>' +
    redes.map(r => '<a href="' + esc_(r[1]) + '" target="_blank" rel="noopener">' + r[0] + '</a>').join('') +
    '</span></div></footer>\n' +
    (linkWa ? '<a class="wa" href="' + esc_(linkWa) + '" target="_blank" rel="noopener" aria-label="WhatsApp"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg></a>\n' : '') +
    '</body>\n</html>\n';
}
