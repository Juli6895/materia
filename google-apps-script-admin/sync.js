// Copia el código compartido de clientes desde el script de la hoja al panel de administración.
// Uso: node sync.js   (lo ejecuta `npm run subir` antes de clasp push)
const fs = require('fs');
const path = require('path');

const origen = path.join(__dirname, '..', 'google-apps-script', 'src');
const destino = path.join(__dirname, 'src');
const compartidos = ['Clientes.gs', 'Estilos.html', 'FormCliente.html', 'Panel.html'];

for (const f of compartidos) {
  fs.copyFileSync(path.join(origen, f), path.join(destino, f));
  console.log('copiado', f);
}
