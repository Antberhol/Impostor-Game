# ADR-0002: La partida viaja en el enlace, sin servidor

**Estado:** Aceptada. [ADR-0007](0007-salas-con-codigo.md) añade salas en directo; esto queda para jugar sin conexión  
**Fecha:** 2026-12-30  
**Decide:** el dueño del repositorio

## Contexto

Cada persona tiene que poder ver su ficha en su propio móvil, y todos los inocentes deben ver la misma palabra. No hay servidor ([ADR-0001](0001-web-estatica-en-github-pages.md)) y en Nochevieja las redes se saturan.

## Decisión

El enlace contiene la partida completa: nombres, opciones y una semilla. Cada móvil calcula el reparto de cada ronda a partir de ella. La votación y los puntos se llevan en un solo móvil.

## Opciones

### A: semilla compartida en el enlace

| Aspecto | Valoración |
|---|---|
| Complejidad | Baja |
| Coste | Cero |
| Escala | No depende del número de jugadores |
| Resistencia a la mala red | Alta: tras abrir el enlace no hace falta conexión |

**A favor:** nada que se pueda caer, y los nombres no salen de los móviles.
**En contra:** cada uno pasa de ronda a mano, no hay votación en cada móvil y el reparto se puede calcular desde el enlace.

### B: conexión directa entre móviles (WebRTC)

| Aspecto | Valoración |
|---|---|
| Complejidad | Alta |
| Coste | Cero con servidores públicos de terceros |
| Escala | Regular con 20 móviles |
| Resistencia a la mala red | Baja |

**A favor:** rondas y votación sincronizadas.
**En contra:** depende de un servicio ajeno para conectarse y falla en algunas redes móviles. Si el móvil principal se bloquea, se corta la sala.

### C: base de datos en directo (Firebase, Supabase)

| Aspecto | Valoración |
|---|---|
| Complejidad | Media |
| Coste | Gratis con límites |
| Escala | Buena |
| Resistencia a la mala red | Media |

**A favor:** salas de verdad y puntos compartidos.
**En contra:** exige cuenta y claves, reglas de seguridad y guardar nombres en un tercero.

## Análisis

Los jugadores están en la misma habitación: hablan, se señalan y se avisan. Lo que aportan B y C ya lo resuelve la conversación, y a cambio añaden un punto de fallo justo la peor noche del año para la red.

## Consecuencias

- Jugar con 20 móviles cuesta lo mismo que con uno.
- Todos deben estar en el mismo número de ronda. Por eso sale siempre arriba y se puede volver atrás.
- Todos necesitan la misma lista de palabras. El enlace lleva una huella y avisa si no coincide.
- Cambiar jugadores u opciones obliga a mandar otro enlace.
- Un tramposo con conocimientos podría calcular el reparto. Se acepta.
