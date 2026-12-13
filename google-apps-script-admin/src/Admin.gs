/**
 * MATERIA — Panel de administración (página web privada)
 * Solo la abre la cuenta dueña (acceso "Solo yo" en appsscript.json).
 *
 * Los archivos Clientes.gs, Estilos.html, FormCliente.html y Panel.html se copian
 * desde ../google-apps-script/src con `npm run sync` antes de subir: no los edites aquí.
 */

// Palabra que aparece en el título de las citas agendadas desde la página de reservas.
const TITULO_CITAS = 'Materialicemos';

function doGet(e) {
  const p = (e && e.parameter) || {};
  const url = ScriptApp.getService().getUrl();
  let t;
  // Diagnóstico: ?vista=prueba crea una ficha de prueba y la manda a la papelera.
  if (p.vista === 'prueba') {
    let r; try { r = probarFicha(); } catch (err) { r = 'error: ' + err.message; }
    return ContentService.createTextOutput('Prueba de ficha: ' + r);
  }
  if (p.vista === 'nuevo') {
    t = HtmlService.createTemplateFromFile('FormCliente');
    const prefill = p.fila ? prefillDeContacto(Number(p.fila)) : {};
    t.datos = jsonSeguro(datosFormCliente(prefill, { modo: 'web', volver: url }));
  } else if (p.vista === 'sitios') {
    t = HtmlService.createTemplateFromFile('GeneradorWeb');
    t.datos = jsonSeguro({ volver: url, dominio: p.dominio || '' });
  } else if (p.vista === 'panel' && p.id) {
    t = HtmlService.createTemplateFromFile('Panel');
    t.datos = jsonSeguro(datosPanel(String(p.id), { modo: 'web', volver: url }));
  } else {
    t = HtmlService.createTemplateFromFile('Tablero');
    t.datos = jsonSeguro({ url: url, hoja: libro().getUrl(), carpeta: carpetaRaiz().getUrl() });
  }
  return t.evaluate()
    .setTitle('Materia · Admin')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Todas las cifras del tablero. */
function datosAdmin(dias) {
  dias = Number(dias) || 30;
  const tz = 'America/Bogota';
  const ahora = new Date();
  const desde = new Date(ahora.getTime() - dias * 864e5);
  const fmt = (d, f) => Utilities.formatDate(d, tz, f || 'dd/MM/yyyy');
  const lib = libro();

  // Visitas (pestaña "Visitas": Fecha, Visitas, Vieron la agenda)
  const serie = [];
  let visitas = 0, vieronAgenda = 0, visitasTotal = 0;
  const hv = lib.getSheetByName('Visitas');
  const porDia = {};
  if (hv && hv.getLastRow() > 1) {
    hv.getRange(2, 1, hv.getLastRow() - 1, 3).getValues().forEach(r => {
      if (!(r[0] instanceof Date)) return;
      visitasTotal += Number(r[1]) || 0;
      porDia[fmt(r[0], 'yyyy-MM-dd')] = [Number(r[1]) || 0, Number(r[2]) || 0];
      if (r[0] >= desde) { visitas += Number(r[1]) || 0; vieronAgenda += Number(r[2]) || 0; }
    });
  }
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(ahora.getTime() - i * 864e5);
    const v = porDia[fmt(d, 'yyyy-MM-dd')] || [0, 0];
    serie.push({ dia: fmt(d, 'dd/MM'), visitas: v[0], agenda: v[1] });
  }

  // Contactos del formulario web
  const hc = lib.getSheetByName('Contactos');
  let contactos = 0, contactosTotal = 0, sinGestionar = 0;
  const recientes = [];
  if (hc && hc.getLastRow() > 1) {
    const filas = hc.getRange(2, 1, hc.getLastRow() - 1, Math.min(hc.getLastColumn(), 17)).getValues();
    filas.forEach((r, i) => {
      if (!r[1]) return;
      contactosTotal++;
      if (r[0] instanceof Date && r[0] >= desde) contactos++;
      if (String(r[7]) === 'Nuevo') sinGestionar++;
      recientes.push({ fila: i + 2, fecha: r[0] instanceof Date ? fmt(r[0]) : '', nombre: r[1], empresa: r[2], correo: r[3],
        idea: String(r[5]).slice(0, 160), estado: r[7], tipo: r[11] || '' });
    });
  }
  recientes.reverse();

  // Citas agendadas (Google Calendar)
  let citas = 0, citasError = '';
  const proximasCitas = [];
  try {
    const cal = CalendarApp.getDefaultCalendar();
    const eventos = cal.getEvents(new Date(ahora.getTime() - 120 * 864e5), new Date(ahora.getTime() + 60 * 864e5))
      .filter(ev => ev.getTitle().indexOf(TITULO_CITAS) >= 0);
    eventos.forEach(ev => {
      if (ev.getDateCreated() >= desde) citas++;
      if (ev.getStartTime() >= ahora) {
        const invitados = ev.getGuestList().map(g => g.getName() || g.getEmail()).filter(Boolean);
        proximasCitas.push({ fecha: fmt(ev.getStartTime(), "EEE dd/MM · h:mm a"), titulo: ev.getTitle(), con: invitados.join(', ') });
      }
    });
  } catch (err) {
    citasError = 'No pude leer el calendario: ' + err.message;
  }

  // Clientes
  const hcl = lib.getSheetByName(HOJA_CLIENTES);
  const etapas = {}; ETAPAS.forEach(e => etapas[e] = 0);
  let clientes = 0, activos = 0, nuevosClientes = 0, valorPropuestas = 0, ganados = 0;
  const pendientes = [];
  if (hcl && hcl.getLastRow() > 1) {
    hcl.getRange(2, 1, hcl.getLastRow() - 1, COLS_CLIENTES.length).getValues().forEach(r => {
      if (!r[0]) return;
      clientes++;
      const etapa = r[C['Etapa'] - 1];
      if (etapas[etapa] != null) etapas[etapa]++;
      const cerrado = /^Cerrado|En pausa/.test(etapa);
      if (!cerrado) activos++;
      if (etapa === 'Cerrado – ganado') ganados++;
      if (r[C['Fecha de alta'] - 1] instanceof Date && r[C['Fecha de alta'] - 1] >= desde) nuevosClientes++;
      valorPropuestas += Number(r[C['Valor propuesta (COP)'] - 1]) || 0;
      if (!cerrado) {
        const f = r[C['Fecha próximo paso'] - 1];
        pendientes.push({ id: r[0], nombre: r[C['Empresa'] - 1] || r[C['Nombre'] - 1], etapa: etapa,
          paso: r[C['Próximo paso'] - 1] || '—', fecha: f instanceof Date ? fmt(f) : '', orden: f instanceof Date ? f.getTime() : 9e15,
          vencido: f instanceof Date && f < new Date(ahora.toDateString()) });
      }
    });
  }
  pendientes.sort((a, b) => a.orden - b.orden);

  return {
    dias: dias, actualizado: fmt(ahora, 'dd/MM/yyyy h:mm a'),
    visitas: visitas, visitasTotal: visitasTotal, vieronAgenda: vieronAgenda, serie: serie,
    contactos: contactos, contactosTotal: contactosTotal, sinGestionar: sinGestionar, recientes: recientes.slice(0, 8),
    citas: citas, proximasCitas: proximasCitas.slice(0, 8), citasError: citasError,
    clientes: clientes, activos: activos, nuevosClientes: nuevosClientes, ganados: ganados, valorPropuestas: valorPropuestas,
    etapas: ETAPAS.map(e => ({ etapa: e, n: etapas[e] })), pendientes: pendientes.slice(0, 10)
  };
}
