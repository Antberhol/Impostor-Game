# Arquitectura

## Qué tenía que cumplir

- Estar alojado en GitHub y publicarse con GitHub Actions.
- Funcionar en cualquier móvil sin instalar nada, también con cada persona usando el suyo.
- Aguantar una Nochevieja: redes saturadas, móviles que cierran pestañas y gente con prisa.
- Que cualquiera pueda añadir palabras sin saber programar.

GitHub Pages solo sirve archivos, no ejecuta nada. Todo lo demás sale de esa limitación.

## Vista general

```mermaid
flowchart LR
  subgraph GitHub
    R[Repositorio] -->|push| A[Actions: tests]
    A -->|si pasan| P[GitHub Pages]
  end
  P --> M1[Móvil que lleva la partida]
  P --> M2[Móvil invitado]
  M1 <-->|mensajes cifrados| S[Servidores MQTT públicos]
  S <--> M2
  M1 -.->|enlace sin conexión| M2
```

Hay tres formas de jugar, y las tres usan el mismo reparto:

| Forma | Contacto entre móviles | Necesita conexión |
|---|---|---|
| Un móvil para todos | Ninguno | Solo para abrir la web |
| Sala con código | Mensajes en directo por servidores MQTT públicos | Sí |
| Enlace sin conexión | El propio enlace, por WhatsApp o QR | Solo para abrirlo |

## Piezas

| Archivo | Responsabilidad | Depende de |
|---|---|---|
| `palabras.js` | Datos: categorías, palabras, pistas y modos | Nada |
| `motor.js` | Reglas, sin tocar la pantalla. Funciones puras, probadas con tests | `palabras.js` |
| `app.js` | Pantallas, gestos y guardado en el navegador | `motor.js`, `palabras.js`, `red.js`, `vendor/qrcode.js` |
| `red.js` | Salas: conexión, cifrado y repetidos. No sabe nada del juego | Nada |
| `sw.js` | Guarda la web para usarla sin conexión | Nada |

## Cómo reciben todos la misma palabra sin servidor

Una partida es un objeto pequeño:

```js
{
  semilla: 'k3x9a1',
  nombres: ['Marta', 'Luis', 'Íñigo'],
  impostores: 1,
  dificultad: 1,        // 0 fácil, 1 normal, 2 difícil, 3 a ciegas
  seConocen: false,
  categorias: [0, 4, 7] // posiciones en CATEGORIAS
}
```

Con la semilla se alimenta un generador de números que da siempre la misma secuencia. `repartir(partida, ronda)` baraja las palabras y sortea impostores y turno a partir de ella, así que dos móviles con la misma partida y la misma ronda obtienen el mismo resultado sin comunicarse.

```mermaid
sequenceDiagram
  participant A as Móvil de Marta (lleva la partida)
  participant B as Móvil de Luis
  A->>A: crearPartida()
  A-->>B: enlace #código (WhatsApp o QR)
  B->>B: descodificar() y comprobar
  B->>B: Luis toca su nombre
  Note over A,B: Ronda 1, cada uno por su cuenta
  A->>A: repartir(partida, 1), ficha de Marta
  B->>B: repartir(partida, 1), ficha de Luis
  Note over A: Votación y puntos
  Note over A,B: Los dos pulsan para pasar a la ronda 2
```

Este diagrama es el del enlace sin conexión. En una sala, el anfitrión difunde la partida en cada ronda y el resto del cálculo es igual.

### Salas en directo

El móvil del anfitrión manda: guarda la partida y difunde su estado completo con cada cambio y cada 3 segundos. Los demás solo hacen peticiones.

```mermaid
sequenceDiagram
  participant A as Anfitrión
  participant S as Servidores MQTT
  participant B as Invitado
  A->>S: estado (fase, jugadores, fichas vistas)
  B->>S: hola
  S->>B: estado
  B->>S: entrar (nombre)
  S->>A: entrar
  A->>S: estado con el nuevo jugador
  Note over A: Empezar
  A->>S: estado con la partida
  S->>B: estado
  Note over B: Levanta su ficha
  B->>S: vista
  S->>A: vista
  Note over A: Con todas vistas se activa el debate
```

| Mensaje | Quién lo manda | Para qué |
|---|---|---|
| `estado` | Anfitrión | Foto completa de la sala, numerada |
| `no` | Anfitrión | Rechaza un nombre repetido o una sala llena |
| `fin` | Anfitrión | Cierra la sala |
| `hola` | Invitado | Pide el estado al llegar |
| `entrar` | Invitado | Pide sitio con un nombre |
| `vista` | Invitado | Avisa de que ha levantado su ficha de esa ronda |
| `salir` | Invitado | Deja su sitio |

Reglas que lo hacen resistente a una mala red:

- **Cualquier mensaje se puede perder.** El estado va siempre entero y los invitados repiten su petición hasta verla reflejada.
- **Puede llegar repetido o desordenado,** porque viaja por varios servidores. Se descartan los ya vistos y los estados con un número anterior.
- **Se puede cerrar la pestaña.** Los dos lados guardan la sesión y vuelven con el mismo identificador.
- **Los avisos que no se repiten solos** (`fin` y `salir`) se mandan cinco veces en dos segundos.
- **Si se pierde la conexión,** el anfitrión puede quedarse con todas las fichas y seguir. Al volver la señal, cada invitado repite su nombre y recupera la suya.
- **A mitad de ronda no se borra a nadie.** Si alguien sale, su ficha pasa al móvil del anfitrión, para que la ronda no se quede bloqueada.

En las salas se crea una partida nueva en cada ronda, así que entre rondas puede entrar y salir gente.

Los mensajes van cifrados con AES-GCM y una clave derivada del código de la sala. Evita que se lean de pasada en un servidor público, pero un código de 6 cifras se puede adivinar probando: no es una protección seria.

### El enlace sin conexión

Lo que va detrás de `#` es un JSON en base64 apto para URL: huella, semilla, impostores, dificultad, si se conocen, categorías (como máscara de bits en base 36) y nombres. El navegador no envía esa parte al servidor, así que los nombres no llegan a GitHub.

La **huella** es un resumen de todas las palabras. Si dos móviles tienen listas distintas, calcularían palabras distintas sin darse cuenta; al no coincidir la huella, el juego avisa y pide recargar.

El contenido del enlace se trata como no fiable: `descodificar` valida cada campo y la pantalla escribe los nombres siempre como texto, nunca como HTML.

### El mazo

Las palabras de las categorías elegidas se barajan y se quitan las repetidas, de modo que no se repite ninguna hasta gastar el mazo. Al crear una partida nueva se prueban hasta 60 semillas y se escoge la que menos palabras ya vistas en ese móvil saca en las 15 primeras rondas.

## Fases de una ronda

```mermaid
stateDiagram-v2
  [*] --> ajustes
  ajustes --> ficha: un móvil
  ajustes --> sala: cada uno el suyo
  sala --> ficha: hay 3 o más
  sala --> compartir: enlace sin conexión
  compartir --> quien
  quien --> ficha
  ficha --> debate: un móvil, todas vistas
  ficha --> esperar: varios móviles
  esperar --> debate: todas vistas
  debate --> votar
  votar --> debate: empate
  votar --> veredicto: acusar
  votar --> resultado: rendirse
  veredicto --> debate: quedan impostores
  veredicto --> intento: cazado el último
  veredicto --> resultado: impostores en paridad
  intento --> resultado
  resultado --> ficha: siguiente ronda
  resultado --> ajustes
  resultado --> sala
```

Los invitados de una sala están en `codigo` y luego en `invitado`, que cambia según el estado que llega del anfitrión. Con el enlace sin conexión solo pasan por `quien` y `ficha`.

## Que no se vea lo que no se debe

- La palabra solo existe en la página mientras la ficha está levantada, y se borra al taparla.
- La ficha del impostor y la del inocente tienen los mismos colores y la misma forma, para que nadie distinga nada de reojo.
- El sorteo de quién empieza incluye a los impostores. Excluirlos sería una pista.
- El último intento espera a que caiga el último impostor. Enseñar la palabra antes ayudaría a los que siguen jugando.

## Qué se guarda en el móvil

Todo en `localStorage`, con el prefijo `impostor.`:

| Clave | Contenido |
|---|---|
| `ajustes` | Nombres y opciones, para no repetirlos |
| `sesion` | Partida en curso. Permite recargar o volver de WhatsApp sin perder la ronda |
| `marcador` | Puntos por nombre |
| `usadas` | Últimas 600 palabras vistas |
| `id` | Identificador al azar de este móvil en las salas |

Si el navegador no deja guardar, se juega igual, pero se pierde al recargar.

## Sin conexión

`sw.js` guarda la web entera en la primera visita. Después pide siempre la versión de internet y, si no responde en 2,5 segundos, usa la guardada. Tras el primer aviso de red lenta, durante 30 segundos sale todo directamente de la copia, para no esperar archivo por archivo. Ver [ADR-0005](adr/0005-sin-conexion.md).

## Tests

`npm test` comprueba el reparto, la votación, los puntos, el rechazo de enlaces manipulados, el formato de las palabras y que las pistas no delaten. Las pantallas no tienen tests en el repositorio: si se cambia `app.js`, hay que jugar una ronda a mano en cada modo.
