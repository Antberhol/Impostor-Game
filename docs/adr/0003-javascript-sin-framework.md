# ADR-0003: JavaScript sin framework ni compilación

**Estado:** Aceptada  
**Fecha:** 2026-12-30  
**Decide:** el dueño del repositorio, que pidió el juego y dejó los detalles técnicos en manos de Claude Code

## Contexto

El juego tiene unas diez pantallas sencillas. Quien lo mantenga puede no ser programador y querrá, sobre todo, tocar palabras.

## Decisión

HTML, CSS y módulos de JavaScript que el navegador entiende directamente. `web/` se publica tal cual. La única librería, el generador de QR, está copiada en el repositorio, igual que las tipografías.

## Opciones

### A: sin framework

| Aspecto | Valoración |
|---|---|
| Complejidad | Baja |
| Peso | Unos 270 KB sin comprimir, fuentes y palabras incluidas |
| Mantenimiento | Casi nulo: no hay dependencias que actualizar |

**A favor:** lo que se edita es lo que se publica, también desde la web de GitHub.
**En contra:** el pintado de pantallas está escrito a mano.

### B: React o Svelte con Vite

| Aspecto | Valoración |
|---|---|
| Complejidad | Media |
| Peso | Algo mayor |
| Mantenimiento | Actualizar dependencias |

**A favor:** más cómodo si el juego creciera mucho.
**En contra:** hay que instalar y compilar para cambiar una palabra.

### C: todo en un único HTML

| Aspecto | Valoración |
|---|---|
| Complejidad | Baja al principio |
| Peso | Similar |
| Mantenimiento | Difícil: palabras, reglas y pantallas mezcladas |

**A favor:** un solo archivo que mandar.
**En contra:** no se pueden probar las reglas por separado.

## Análisis

B se amortiza con más pantallas o más gente trabajando. Separar datos, reglas y pantallas da lo importante (tests y un archivo de palabras limpio) sin ese coste.

## Consecuencias

- Los tests corren con Node, sin instalar nada.
- Hace falta un navegador moderno, de los últimos años.
- No se pide nada a servidores ajenos mientras se juega.
- Si las pantallas crecen mucho, conviene revisar esto.
