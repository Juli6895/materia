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
| `google-apps-script/` | Script de Google Apps Script que guarda los contactos del formulario en la hoja "Materia - Contactos" y envía un aviso a contacto@lakaja.co. |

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
