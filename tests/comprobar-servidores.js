// Manda un mensaje de sala por cada servidor público y mira si llega.
// No es un test: depende de servicios ajenos. Uso: node tests/comprobar-servidores.js
import { SERVIDORES, abrirSala, codigoNuevo } from '../web/js/red.js';

const probar = (url) => new Promise((listo) => {
  const codigo = codigoNuevo();
  const inicio = Date.now();
  let a, b, acabado = false;
  const acabar = (ms) => { if (acabado) return; acabado = true; clearTimeout(plazo); a.cerrar(); b.cerrar(); listo({ url, ms }); };
  const plazo = setTimeout(() => acabar(null), 15000);
  const enviar = () => { if (a?.conectada && b?.conectada) a.enviar({ t: 'hola' }); };
  a = abrirSala(codigo, { servidores: [url], alRecibir() {}, alCambiar: enviar });
  b = abrirSala(codigo, { servidores: [url], alRecibir: (m) => { if (m.t === 'hola') acabar(Date.now() - inicio); }, alCambiar: enviar });
});

const aviso = process.env.GITHUB_ACTIONS ? (tipo) => `::${tipo}::` : () => '';
const resultados = await Promise.all(SERVIDORES.map(probar));
for (const { url, ms } of resultados) {
  console.log(ms === null ? `${aviso('warning')}No responde: ${url}` : `${aviso('notice')}Funciona (${ms} ms): ${url}`);
}
process.exit(resultados.some((r) => r.ms !== null) ? 0 : 1);
