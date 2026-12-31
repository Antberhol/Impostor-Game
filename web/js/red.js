// Comunicación entre los móviles de una sala. GitHub Pages no tiene servidor,
// así que los mensajes pasan por servidores MQTT públicos y gratuitos. Se usan
// varios a la vez: con que funcione uno, la sala funciona. Ver docs/adr/0007.
//
// Nada de lo que llega por aquí es de fiar, y cualquier mensaje se puede
// perder o llegar repetido: quien lo recibe tiene que contar con ello.

export const SERVIDORES = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];

const codificador = new TextEncoder();
const bytes = (t) => codificador.encode(t);
const resumen = async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(t)));

export const codigoNuevo = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));

// ----------------------------------------------- lo justo de MQTT 3.1.1
const texto = (t) => { const b = bytes(t); return [b.length >> 8, b.length & 255, ...b]; };

function paquete(tipo, cuerpo) {
  const largo = [];
  let n = cuerpo.length;
  do { largo.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
  return Uint8Array.from([tipo, ...largo, ...cuerpo]);
}

// Saca los paquetes completos de lo recibido y devuelve lo que sobra.
export function trocear(datos, alPaquete) {
  let i = 0;
  while (i + 1 < datos.length) {
    let largo = 0, peso = 1, j = i + 1, b;
    do {
      if (j >= datos.length) return datos.slice(i);
      b = datos[j++];
      largo += (b & 127) * peso;
      peso *= 128;
    } while (b & 128 && peso <= 2097152);
    if (j + largo > datos.length) break;
    alPaquete(datos[i], datos.subarray(j, j + largo));
    i = j + largo;
  }
  return datos.slice(i);
}

function conexion(url, tema, alMensaje, alCambiar) {
  let ws, latido, reintento, oido = 0, intentos = 0, viva = false, cerrada = false;
  const marcar = (v) => { if (v !== viva) { viva = v; alCambiar(); } };

  function abrir() {
    clearTimeout(reintento);
    if (cerrada) return;
    let resto = new Uint8Array();
    let este;
    try { este = new WebSocket(url, 'mqtt'); } catch { return; }
    ws = este;
    este.binaryType = 'arraybuffer';
    const plazo = setTimeout(() => este.close(), 15000);
    este.onopen = () => este.send(paquete(0x10, [...texto('MQTT'), 4, 2, 0, 30, ...texto(`imp${Math.random().toString(36).slice(2, 14)}`)]));
    este.onmessage = ({ data }) => {
      if (este !== ws) return;
      oido = Date.now();
      const nuevo = new Uint8Array(data);
      const todo = new Uint8Array(resto.length + nuevo.length);
      todo.set(resto); todo.set(nuevo, resto.length);
      resto = trocear(todo, (tipo, cuerpo) => {
        if (tipo === 0x20) { if (cuerpo[1] === 0) este.send(paquete(0x82, [0, 1, ...texto(tema), 0])); else este.close(); }
        else if (tipo === 0x90) { clearTimeout(plazo); intentos = 0; marcar(true); }
        else if (tipo >> 4 === 3) alMensaje(cuerpo.slice(2 + (cuerpo[0] << 8) + cuerpo[1]));
      });
    };
    este.onclose = () => {
      clearTimeout(plazo);
      if (este !== ws) return;
      clearInterval(latido);
      marcar(false);
      if (!cerrada) reintento = setTimeout(abrir, Math.min(6000, 1000 * 2 ** intentos++));
    };
    clearInterval(latido);
    latido = setInterval(() => { if (viva && este.readyState === 1) este.send(paquete(0xc0, [])); }, 10000);
  }
  abrir();
  return {
    get viva() { return viva; },
    enviar(b) { if (viva && ws.readyState === 1) ws.send(paquete(0x30, [...texto(tema), ...b])); },
    // Al volver de otra aplicación la conexión puede estar muerta sin saberlo.
    despertar() {
      if (viva && Date.now() - oido < 12000) return;
      const vieja = ws; ws = null; vieja?.close(); clearInterval(latido); marcar(false); intentos = 0; abrir();
    },
    cerrar() { cerrada = true; clearTimeout(reintento); clearInterval(latido); ws?.close(); },
  };
}

// ------------------------------------------------------------------ sala
export function abrirSala(codigo, { alRecibir, alCambiar, servidores = SERVIDORES }) {
  let conexiones = [], clave, cerrada = false;
  const vistos = new Set();

  (async () => {
    clave = await crypto.subtle.importKey('raw', await resumen(`impostor/clave/${codigo}`), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const tema = `impostor-fiesta/${[...await resumen(`impostor/sala/${codigo}`)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')}`;
    if (cerrada) return;
    conexiones = servidores.map((url) => conexion(url, tema, recibir, alCambiar));
  })().catch(alCambiar);

  async function recibir(b) {
    try {
      const iv = b.slice(0, 12);
      const marca = iv.join();
      if (vistos.has(marca)) return; // ya llegó por otro servidor
      vistos.add(marca);
      if (vistos.size > 500) vistos.delete(vistos.values().next().value);
      const m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, clave, b.slice(12))));
      if (!cerrada && m && typeof m === 'object') alRecibir(m);
    } catch { /* mensaje ajeno o dañado */ }
  }

  return {
    codigo,
    get conectada() { return conexiones.some((c) => c.viva); },
    async enviar(m) {
      if (!clave) return;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      vistos.add(iv.join());
      const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, bytes(JSON.stringify(m))));
      const b = [...iv, ...cifrado];
      conexiones.forEach((c) => c.enviar(b));
    },
    despertar() { conexiones.forEach((c) => c.despertar()); },
    cerrar() { cerrada = true; conexiones.forEach((c) => c.cerrar()); },
  };
}
