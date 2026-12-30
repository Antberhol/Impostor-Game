# ADR-0001: Web estática en GitHub Pages

**Estado:** Aceptada  
**Fecha:** 2026-12-30  
**Decide:** el dueño del repositorio, que pidió el juego y dejó los detalles técnicos en manos de Claude Code

## Contexto

El juego tiene que estar listo para el 31 de diciembre, no costar nada y abrirse en móviles de todo tipo. El encargo pide expresamente GitHub y GitHub Actions.

## Decisión

Una web estática en la carpeta `web/`, publicada en GitHub Pages por un workflow que antes pasa los tests.

## Opciones

### A: GitHub Pages con Actions

| Aspecto | Valoración |
|---|---|
| Complejidad | Baja |
| Coste | Cero, con el repositorio público |
| Escala | De sobra para una fiesta |
| Mantenimiento | Ninguno |

**A favor:** es lo que se pidió, no hay más cuentas que crear y un test roto no llega a publicarse.
**En contra:** no ejecuta código en el servidor. Con cuenta gratuita obliga a hacer público el repositorio.

### B: aplicación para Android e iPhone

| Aspecto | Valoración |
|---|---|
| Complejidad | Alta |
| Coste | Cuotas de desarrollador en las tiendas |
| Escala | Buena |
| Mantenimiento | Alto |

**A favor:** icono propio y acceso completo al móvil.
**En contra:** revisión de las tiendas, dos plataformas y todos tendrían que instalarla.

### C: alojamiento con servidor propio

| Aspecto | Valoración |
|---|---|
| Complejidad | Media |
| Coste | Gratis con límites, o unos euros al mes |
| Escala | Buena |
| Mantenimiento | Medio |

**A favor:** permitiría salas en directo.
**En contra:** otra cuenta, otra pieza que puede caerse esa noche y no es lo que se pidió.

## Análisis

Lo único que se pierde con A es la comunicación en directo entre móviles, y [ADR-0002](0002-la-partida-viaja-en-el-enlace.md) resuelve el reparto sin ella.

## Consecuencias

- Publicar es hacer un push a la rama principal.
- El código y las palabras quedan a la vista de cualquiera si el repositorio es público.
- Si algún día hacen falta salas en directo, habrá que revisar esta decisión.
