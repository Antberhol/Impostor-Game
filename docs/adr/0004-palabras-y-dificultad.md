# ADR-0004: Palabras en un archivo, con pistas escritas a mano

**Estado:** Aceptada  
**Fecha:** 2026-12-30  
**Decide:** el dueño del repositorio, que pidió el juego y dejó los detalles técnicos en manos de Claude Code

## Contexto

El motivo del juego es la variedad: las aplicaciones de las tiendas limitan las categorías si no se paga. Además el impostor puede recibir una pista relacionada, y se pidió poder regular cuánto se acerca esa ayuda a la palabra.

## Decisión

Todas las palabras están en `palabras.js`, una por línea con su pista (`Uvas = doce`), agrupadas en categorías y en cuatro modos. La dificultad decide qué ve el impostor: categoría y pista, solo pista, solo categoría o nada.

## Opciones

### A: pista escrita para cada palabra

| Aspecto | Valoración |
|---|---|
| Calidad de las pistas | Alta y revisable |
| Trabajo | Hay que escribir una por palabra |
| Sin conexión | Sí |

**A favor:** se puede afinar cada pista, y los tests vigilan que no delaten.
**En contra:** añadir palabras cuesta un poco más.

### B: usar como pista otra palabra de la misma categoría

| Aspecto | Valoración |
|---|---|
| Calidad de las pistas | Irregular |
| Trabajo | Ninguno |
| Sin conexión | Sí |

**A favor:** sale gratis.
**En contra:** dentro de «Animales», «Pulpo» no ayuda con «Jirafa», e incluso despista.

### C: generar palabras y pistas con una IA durante la partida

| Aspecto | Valoración |
|---|---|
| Calidad de las pistas | Variable |
| Trabajo | Ninguno al añadir |
| Sin conexión | No |

**A favor:** palabras infinitas.
**En contra:** necesita clave, servidor, dinero y conexión.

## Análisis

Con más de 2.000 palabras no hace falta generar más esa noche. La dificultad por niveles aprovecha los datos que ya existen, sin puntuar a mano lo parecida que es cada pareja de palabras.

## Consecuencias

- Cualquiera puede añadir palabras desde la web de GitHub.
- Una palabra puede estar en varias categorías con pistas distintas; en cada partida sale una vez.
- La dificultad regula la ayuda al impostor, no el parecido entre las palabras de una categoría.
- Cambiar palabras invalida los enlaces en circulación ([ADR-0002](0002-la-partida-viaja-en-el-enlace.md)).
