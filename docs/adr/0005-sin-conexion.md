# ADR-0005: Primero internet, y si falla la copia guardada

**Estado:** Aceptada  
**Fecha:** 2026-12-30  
**Decide:** el dueño del repositorio

## Contexto

La fiesta es en Nochevieja, cuando es fácil quedarse sin datos. A la vez, todos los móviles deben tener la misma lista de palabras.

## Decisión

Un service worker guarda la web entera en la primera visita. En las siguientes pide la versión de internet y, si no llega en 2,5 segundos, usa la guardada. Desde ese momento, y durante 30 segundos, lo demás sale directamente de la copia.

## Opciones

### A: primero internet, con límite de 2,5 segundos

| Aspecto | Valoración |
|---|---|
| Actualizaciones | Llegan al recargar |
| Sin conexión | Funciona, con unos 2,5 segundos de espera si la red va mal |
| Complejidad | Baja |

### B: primero la copia guardada

| Aspecto | Valoración |
|---|---|
| Actualizaciones | Llegan una visita tarde |
| Sin conexión | Funciona al instante |
| Complejidad | Media: hay que gestionar versiones |

### C: sin copia

| Aspecto | Valoración |
|---|---|
| Actualizaciones | Siempre al día |
| Sin conexión | No funciona |
| Complejidad | Ninguna |

## Análisis

B es más rápida, pero deja a unos móviles con palabras viejas y a otros con nuevas, justo lo que rompe las partidas compartidas. C falla la noche que importa.

## Consecuencias

- Hay que abrir la web una vez con cobertura antes de la fiesta.
- Los archivos nuevos de `web/` se deben añadir a la lista de `sw.js`. Un test comprueba que los de la lista existen, pero no avisa si falta alguno.
- Si aun así las versiones no coinciden, la huella del enlace lo detecta.
