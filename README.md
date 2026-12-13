# Materia — Tu idea, hecha materia

Sitio web de **Materia**, estudio de asesoría que convierte ideas de negocio en páginas web y MVPs automatizados.
Materia es una marca de Lakaja Tech S.A.S. (NIT 901.950.742-0).

- Sitio: https://materia-roan.vercel.app
- Manual de marca: https://materia-roan.vercel.app/marca
- Términos y confidencialidad: https://materia-roan.vercel.app/terminos

## Estructura

| Carpeta | Qué contiene |
|---|---|
| `materia-web/` | Sitio estático (HTML, CSS, JS) publicado en Vercel. Configuración editable en `config.js`. |
| `google-apps-script-admin/` | Panel de administración privado (página web de Google con acceso **solo para contacto@lakaja.co**): visitas, citas, contactos, clientes y próximos pasos. Botón **🔒 Admin** en el pie del sitio. |
| `google-apps-script/` | Script de la hoja "Materia - Contactos": guarda los contactos del formulario web, avisa a contacto@lakaja.co y agrega el menú **✺ Materia** para gestionar clientes. |

## Gestión de clientes (hoja "Materia - Contactos")

Menú **✺ Materia** dentro de la hoja:

- **Nuevo cliente**: formulario de alta. Crea la fila en la pestaña *Clientes* (ID `MAT-001`, `MAT-002`…), una carpeta en Drive dentro de *Materia – Clientes* con subcarpetas por etapa y una ficha (Google Doc) con la guía para la primera cita.
- **Convertir contacto seleccionado en cliente**: igual que el anterior, con los datos de una fila de *Contactos*.
- **Panel del cliente seleccionado**: etapa, próximo paso, propuesta, pagos y registro de sesiones. Cada sesión queda en la pestaña *Bitácora* y en la ficha del cliente.
- **Escribir notas en grande**: ventana amplia para tomar notas sin límite durante la cita. El texto completo se guarda en la ficha; la *Bitácora* guarda hasta 49.000 caracteres por sesión. Mientras escribes, se guarda un borrador en el computador.

## Panel de administración

- Dirección: https://script.google.com/macros/s/AKfycbxJkmzcJGq8abWOuh7WnbBqV2q5ol8RnEbCDXKm1RXOf7XmFGqlYobp9QejKBzw2tkz6A/exec (pide iniciar sesión con contacto@lakaja.co).
- **Visitas**: el sitio cuenta de forma anónima una visita por sesión y si la persona llega a la sección de citas (pestaña *Visitas* de la hoja). Sin cookies.
- **Citas agendadas**: eventos de Google Calendar cuyo título contiene "Materialicemos" (constante `TITULO_CITAS` en `Admin.gs`).
- El código de clientes es el mismo de la hoja: se copia con `npm run sync`. Para subir cambios:

```powershell
cd google-apps-script-admin
npm run subir
npx clasp create-deployment -i AKfycbxJkmzcJGq8abWOuh7WnbBqV2q5ol8RnEbCDXKm1RXOf7XmFGqlYobp9QejKBzw2tkz6A
```

## Generador de páginas web (panel de administración → 🌐 Generar web)

Dirección directa: la del panel + `?vista=sitios` (o `?vista=sitios&dominio=miempresa.com` para abrir una existente).

Al inicio pregunta cómo se hace la página: **Crear desde cero** (llenas los datos y se usa la plantilla de Materia) o **Ya tengo el HTML** (subes los archivos o la carpeta del diseño: index.html, .css, .js e imágenes, máximo 15 MB). Los archivos subidos se guardan en Drive, carpeta *Materia – Sitios (archivos)*, para volver a publicar sin subirlos otra vez.

1. **Empresa nueva**: llenas la información (o la tomas de un cliente de la hoja), ves la vista previa y das **Publicar página**.
   - Se publica en Vercel en un subdominio gratis (`nombre-empresa.vercel.app`).
   - Si marcas el cobro, se crea un **link de pago en Bold** y se envía por correo al cliente con copia a ti.
   - Queda guardado en la pestaña *Sitios* de la hoja (y en la ficha del cliente si elegiste uno).
2. **Ya existe**: escribes el dominio (`miempresa.com` o `miempresa.vercel.app`), se cargan sus datos, editas y publicas de nuevo en la misma dirección.
3. **Dominio propio**: *Consultar precio* muestra disponibilidad y precio en Vercel. Si el cliente ya lo tiene, marca la casilla: queda *Del cliente* y te muestra los registros DNS que el cliente debe poner en su proveedor (esa es su autorización). Si no, queda *Pendiente de compra*.
4. **Pagos y compra automática**: *Revisar pagos cada hora* consulta Bold. Cuando un cliente paga, el dominio pendiente **se compra solo** en Vercel (a tu tarjeta) si cuesta hasta el tope de Configuración (US$ 20 por defecto) y no es premium, y se conecta a la página. Si no cumple, te llega un correo y lo compras a mano con **Comprar dominio**.
5. **Entregar dominio al cliente**: en *Páginas creadas*, botón **Entregar dominio al cliente** (solo dominios comprados por Materia). Con tu confirmación pide a Vercel el código de traslado (EPP) y se lo envía al cliente con copia a ti. Los dominios recién comprados pueden tener bloqueo de traslado (~60 días). Ver cláusula 1.8 de los términos.

Primera vez: pestaña **Configuración** → token de Vercel (vercel.com → Account Settings → Tokens), llave de identidad de Bold y datos del titular de los dominios.

## Publicar cambios del sitio

El proyecto de Vercel está conectado a este repositorio (carpeta raíz: `materia-web`).

- **Cada cambio en `main` se publica solo** en https://materia-roan.vercel.app.
- Cada rama o pull request genera una **vista previa** con su propia URL, sin tocar el sitio en vivo.

```powershell
git add -A
git commit -m "Describe el cambio"
git push
```

## Actualizar el script del formulario

```powershell
cd google-apps-script
npm install
npx clasp login
npx clasp push
npx clasp update-deployment AKfycbwBJKplGWsM48FdrAvQWog78m3gIEbETAw3w8XNJiL_Yq4XWCZIwoQIUBhwEau37MR3Xg
```
