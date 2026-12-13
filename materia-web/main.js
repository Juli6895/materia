(() => {
  const cfg = window.MATERIA_CONFIG || {};
  const EMAIL = cfg.email || "contacto@lakaja.co";
  document.getElementById("year").textContent = new Date().getFullYear();

  // Cursor
  const cursor = document.querySelector(".cursor");
  if (cursor && matchMedia("(hover: hover)").matches) {
    addEventListener("mousemove", e => { cursor.style.left = e.clientX + "px"; cursor.style.top = e.clientY + "px"; });
    document.querySelectorAll("a, button, .case, .card").forEach(el => {
      el.addEventListener("mouseenter", () => cursor.classList.add("big"));
      el.addEventListener("mouseleave", () => cursor.classList.remove("big"));
    });
  }

  // Reveal on scroll
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }), { threshold: .12 });
  document.querySelectorAll(".reveal").forEach((el, i) => { el.style.transitionDelay = (i % 4) * 80 + "ms"; io.observe(el); });

  // Booking
  const booking = document.getElementById("booking");
  const url = (cfg.bookingUrl || "").trim();
  if (url) {
    const src = url.includes("calendar.google.com") && !url.includes("gv=true")
      ? url + (url.includes("?") ? "&" : "?") + "gv=true" : url;
    booking.innerHTML = `<iframe src="${src}" title="Reserva una cita con MATERIA" loading="lazy"></iframe>`;
  } else {
    booking.innerHTML = `
      <div class="booking-fallback">
        <div class="cal">✺</div>
        <h3>Agenda tu cita virtual</h3>
        <p>Escríbeme y te envío la invitación de Google Meet en el horario que prefieras.</p>
        <a class="btn" href="mailto:${EMAIL}?subject=${encodeURIComponent("Quiero agendar una cita virtual")}">Solicitar cita →</a>
      </div>`;
  }

  // Laboratorio
  let type = "servicio";
  document.querySelectorAll(".chip").forEach(c => c.addEventListener("click", () => {
    document.querySelectorAll(".chip").forEach(x => x.classList.remove("active"));
    c.classList.add("active"); type = c.dataset.type;
  }));
  const recipes = {
    servicio: [["Landing de validación", "Una página con tu promesa y un botón de reserva o lista de espera."], ["Agenda + pagos", "Reservas en línea con cobro anticipado y recordatorios automáticos."], ["CRM ligero", "Cada contacto entra solo a tu base de clientes con su historial."], ["Seguimiento automático", "Correos y WhatsApp que nutren al cliente después de la primera cita."]],
    app: [["Prototipo navegable", "Las 5 pantallas clave para probar con usuarios reales."], ["MVP sin fricción", "Registro, perfil y la acción principal funcionando de punta a punta."], ["Automatizaciones + IA", "Notificaciones, tareas repetitivas e IA donde ahorran tiempo."], ["Panel de métricas", "Activación, retención y lo que de verdad valida la idea."]],
    tienda: [["Tienda de lanzamiento", "Catálogo corto, ficha de producto que vende y pago en línea."], ["Pedidos automáticos", "Del pago al despacho sin copiar y pegar datos."], ["Recuperación de carritos", "Mensajes automáticos para quien no terminó la compra."], ["Ventas en números", "Tablero con ventas, márgenes y productos estrella."]],
    interno: [["Mapa del proceso", "Dónde se pierde tiempo hoy y qué se puede automatizar."], ["Formulario inteligente", "Captura de datos única que alimenta a todos los sistemas."], ["Flujos automáticos", "Aprobaciones, avisos y reportes que se hacen solos."], ["Tablero de control", "Visibilidad en tiempo real para el equipo directivo."]]
  };
  const esc = s => s.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  document.getElementById("labForm").addEventListener("submit", e => {
    e.preventDefault();
    const idea = document.getElementById("labIdea").value.trim();
    const who = document.getElementById("labWho").value.trim() || "tus primeros clientes";
    const weeks = { servicio: 4, app: 6, tienda: 4, interno: 5 }[type];
    document.getElementById("labResult").innerHTML = `
      <div class="recipe">
        <h3>“${esc(idea.length > 90 ? idea.slice(0, 90) + "…" : idea)}”</h3>
        <p class="sub">RECETA DE MVP · PARA ${esc(who.toUpperCase())} · ~${weeks} SEMANAS</p>
        <ol>${recipes[type].map((r, i) => `<li style="animation-delay:${i * 140}ms"><b>${r[0]}</b>${r[1]}</li>`).join("")}</ol>
        <a href="#agenda" class="btn" id="labCta">Hagámoslo realidad →</a>
      </div>`;
    document.getElementById("contactIdea").value = idea + (who ? `\nPara: ${who}` : "");
  });

  // Contacto → envía a Google Sheets (si está configurado) o abre el correo
  const form = document.getElementById("contactForm");

  // Preguntas que aparecen según la respuesta anterior
  const condicionales = [...form.querySelectorAll("[data-si]")];
  const actualizar = () => condicionales.forEach(el => {
    const v = (form.querySelector(`input[name="${el.dataset.si}"]:checked`) || {}).value;
    el.hidden = !(v === "Sí" || (el.dataset.tambien && v === el.dataset.tambien));
  });
  form.addEventListener("change", actualizar);
  actualizar();
  const avance = document.getElementById("avance");
  const pintarAvance = () => { document.getElementById("avanceNum").textContent = avance.value + "%"; avance.style.setProperty("--p", avance.value + "%"); };
  avance.addEventListener("input", pintarAvance);
  pintarAvance();

  // Solo se envían las respuestas de las preguntas visibles
  const datosVisibles = () => {
    const fd = new FormData(form);
    condicionales.filter(el => el.hidden).forEach(el => el.querySelectorAll("[name]").forEach(i => fd.delete(i.name)));
    return fd;
  };

  const resumenEmpresa = d => [
    d.constituida && `Empresa constituida: ${d.constituida}${d.tiempo ? " (" + d.tiempo + ")" : ""}`,
    d.objetoSocial && `Objeto social: ${d.objetoSocial}`,
    d.tipoProyecto && `Tipo de proyecto: ${d.tipoProyecto}`,
    d.tieneWeb && `Página web: ${d.tieneWeb}${d.web ? " — " + d.web : ""}`,
    d.iniciado && `Algo iniciado: ${d.iniciado}${d.iniciado === "Sí" ? " (" + d.avance + "% de avance)" : ""}`,
    d.queTienen && `Qué tenemos hoy: ${d.queTienen}`
  ].filter(Boolean).join("\n");

  const openMail = d => {
    const extra = resumenEmpresa(d);
    const body = `Hola,\n\nSoy ${d.nombre}${d.empresa ? " de " + d.empresa : ""}.\n\nMi idea:\n${d.idea}\n\n${extra ? extra + "\n\n" : ""}Presupuesto aproximado: ${d.presupuesto}\nMi correo: ${d.correo}\n`;
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent("Nueva idea para materializar — " + d.nombre)}&body=${encodeURIComponent(body)}`;
  };
  const endpoint = (cfg.formEndpoint || "").trim();

  // Conteo anónimo: una visita por sesión del navegador y si llegó a la sección de citas.
  // No usa cookies ni envía datos personales.
  const contar = evento => {
    try {
      const k = "materia-" + evento;
      if (!endpoint || sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
      navigator.sendBeacon(endpoint, new URLSearchParams({ evento }));
    } catch { /* sin conteo, el sitio sigue igual */ }
  };
  contar("visita");
  const agendaSec = document.getElementById("agenda");
  if (agendaSec) new IntersectionObserver((en, obs) => {
    if (en.some(x => x.isIntersecting)) { contar("agenda"); obs.disconnect(); }
  }, { threshold: .4 }).observe(agendaSec);

  if (endpoint) form.querySelector(".form-note").textContent = "Tu mensaje llega directo a nuestro equipo. Te respondemos en menos de 48 horas hábiles.";

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const fd = datosVisibles();
    const d = Object.fromEntries(fd);
    if (!endpoint) return openMail(d);

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = "Enviando…";
    try {
      // no-cors: Google Apps Script no devuelve cabeceras CORS legibles; el envío igual llega.
      await fetch(endpoint, { method: "POST", mode: "no-cors", body: new URLSearchParams(fd) });
      form.innerHTML = `
        <div class="sent">
          <div class="orb"></div>
          <h3>¡Recibimos tu idea, ${esc(d.nombre.split(" ")[0])}!</h3>
          <p>Queda en reserva. Te escribiremos a <b>${esc(d.correo)}</b> en menos de 48 horas hábiles.</p>
          <a href="#agenda" class="btn">O agenda tu cita ahora →</a>
        </div>`;
    } catch {
      btn.disabled = false; btn.textContent = "Enviar mi idea →";
      if (confirm("No pudimos enviar el mensaje. ¿Quieres enviarlo desde tu correo?")) openMail(d);
    }
  });
})();
