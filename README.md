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
| `google-apps-script/` | Script de la hoja "Materia - Contactos": guarda los contactos del formulario web, avisa a contacto@lakaja.co y agrega el menú **✺ Materia** para gestionar clientes. |

## Gestión de clientes (hoja "Materia - Contactos")

Menú **✺ Materia** dentro de la hoja:

- **Nuevo cliente**: formulario de alta. Crea la fila en la pestaña *Clientes* (ID `MAT-001`, `MAT-002`…), una carpeta en Drive dentro de *Materia – Clientes* con subcarpetas por etapa y una ficha (Google Doc) con la guía para la primera cita.
- **Convertir contacto seleccionado en cliente**: igual que el anterior, con los datos de una fila de *Contactos*.
- **Panel del cliente seleccionado**: etapa, próximo paso, propuesta, pagos y registro de sesiones. Cada sesión queda en la pestaña *Bitácora* y en la ficha del cliente.
- **Escribir notas en grande**: ventana amplia para tomar notas sin límite durante la cita. El texto completo se guarda en la ficha; la *Bitácora* guarda hasta 49.000 caracteres por sesión. Mientras escribes, se guarda un borrador en el computador.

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
