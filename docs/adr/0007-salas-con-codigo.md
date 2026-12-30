# ADR-0007: Salas con código por servidores MQTT públicos

**Estado:** Aceptada  
**Fecha:** 2026-12-30  
**Decide:** el dueño del repositorio

## Contexto

Con el enlace de [ADR-0002](0002-la-partida-viaja-en-el-enlace.md) los móviles no se comunican. Hacen falta tres cosas que así son imposibles: entrar con un código corto poniendo cada uno su nombre, mezclar gente con móvil y sin móvil en la misma partida, y no dejar empezar el debate hasta que todos hayan levantado su ficha.

La web sigue en GitHub Pages, sin servidor propio, y tiene que estar lista para el día siguiente.

## Decisión

Los móviles de una sala se mandan mensajes pequeños y cifrados a través de tres servidores MQTT públicos y gratuitos (EMQX, HiveMQ y Mosquitto), conectados a la vez. El móvil del anfitrión hace de autoridad. El enlace sin conexión se conserva como plan B.

## Opciones

### A: servidores MQTT públicos

| Aspecto | Valoración |
|---|---|
| Complejidad | Media: unas 150 líneas, sin librerías |
| Coste | Cero, sin cuentas ni claves |
| Resistencia a la mala red | Buena: conexiones normales, tres caminos a la vez |
| Garantías | Ninguna: son servidores de pruebas |

**A favor:** no hay que registrarse en nada y funciona igual con datos que con wifi.
**En contra:** pueden caer sin aviso, usan puertos que alguna red bloquea y los mensajes pasan por terceros.

### B: conexión directa entre móviles (WebRTC con PeerJS)

| Aspecto | Valoración |
|---|---|
| Complejidad | Media, con librería |
| Coste | Cero |
| Resistencia a la mala red | Regular: entre operadoras móviles suele necesitar un repetidor |
| Garantías | Ninguna: depende de su servidor público |

**A favor:** los datos van de móvil a móvil.
**En contra:** un solo servidor para encontrarse, y muchas redes móviles impiden la conexión directa.

### C: base de datos en directo (Firebase, Supabase)

| Aspecto | Valoración |
|---|---|
| Complejidad | Media |
| Coste | Gratis con límites |
| Resistencia a la mala red | Buena |
| Garantías | Las mejores de las tres |

**A favor:** servicio profesional y estable.
**En contra:** el dueño tendría que crear una cuenta y un proyecto, y configurar permisos, la víspera de la fiesta.

## Análisis

C es la opción más sólida a largo plazo, pero depende de trámites que no caben en el plazo. Entre A y B, A no necesita conexión directa entre móviles y reparte el riesgo entre tres servidores. Como cualquiera puede fallar, los otros dos modos de juego no dependen de ellos.

## Consecuencias

- Las rondas, el resultado y los puntos llegan solos a todos los móviles.
- El debate no se activa hasta tener todas las fichas vistas. Para no quedarse bloqueados por un móvil sin batería, esa ficha se puede mirar en el del anfitrión.
- Los nombres pasan cifrados por servidores ajenos. Con 6 cifras el cifrado es ligero: no hay que usar las salas para nada privado.
- Si el juego se usa a menudo, conviene pasar a C. Solo habría que cambiar `web/js/red.js`.
