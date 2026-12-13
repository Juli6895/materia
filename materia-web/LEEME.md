# MATERIA — sitio web

Sitio estático (HTML + CSS + JS), sin dependencias. Listo para Vercel.

| Archivo | Qué es |
|---|---|
| `index.html` | Página principal |
| `marca.html` | Manual de marca + propuestas de nombre (`/marca`) |
| `styles.css` | Estilos y paleta de marca |
| `main.js` | Animaciones, laboratorio de ideas, formulario |
| `config.js` | **Único archivo que debes editar**: correo y enlace de citas |

## 1. Conectar las citas virtuales con Google Calendar

1. Entra a Google Calendar con **contacto@lakaja.co**.
2. **Crear → Programación de citas**.
3. Duración 60 min, define tu disponibilidad y en "Ubicación" elige **Videoconferencia de Google Meet**.
4. Guarda → **Compartir** → copia el **enlace de la página de reservas**.
5. Pégalo en `config.js` → `bookingUrl: "..."`.

Cada reserva crea el evento en tu calendario, con enlace de Meet, y envía la invitación al cliente y a ti.

## 2. Publicar en Vercel

```powershell
cd materia-web
npx vercel login
npx vercel --prod
```

La primera vez te pregunta el nombre del proyecto (usa `materia`). Te dará una URL tipo `materia-xxxx.vercel.app`.

## 3. Conectar el dominio (cuando lo compres)

Vercel → Proyecto → **Settings → Domains → Add** → escribe tu dominio y copia los registros DNS (A / CNAME) que te indique en el panel de tu proveedor de dominio.
