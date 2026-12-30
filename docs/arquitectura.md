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
  M1 -.->|enlace o QR| M2
```

La línea discontinua es el único contacto entre móviles: un enlace, que se manda por WhatsApp o se escanea.

## Piezas

| Archivo | Responsabilidad | Depende de |
|---|---|---|
| `palabras.js` | Datos: categorías, palabras, pistas y modos | Nada |
| `motor.js` | Reglas, sin tocar la pantalla. Funciones puras, probadas con tests | `palabras.js` |
| `app.js` | Pantallas, gestos y guardado en el navegador | `motor.js`, `palabras.js`, `vendor/qrcode.js` |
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

### El enlace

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
  ajustes --> compartir: varios móviles
  compartir --> quien
  quien --> ficha
  ficha --> debate: todos la han visto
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
```

Los móviles invitados solo pasan por `quien` y `ficha`.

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

Si el navegador no deja guardar, se juega igual, pero se pierde al recargar.

## Sin conexión

`sw.js` guarda la web entera en la primera visita. Después pide siempre la versión de internet y, si no responde en 3 segundos, usa la guardada. Ver [ADR-0005](adr/0005-sin-conexion.md).

## Tests

`npm test` comprueba el reparto, la votación, los puntos, el rechazo de enlaces manipulados, el formato de las palabras y que las pistas no delaten. Las pantallas no tienen tests en el repositorio: si se cambia `app.js`, hay que jugar una ronda a mano en cada modo.
