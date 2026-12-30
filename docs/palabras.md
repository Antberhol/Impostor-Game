# Añadir y corregir palabras

Todo está en [`web/js/palabras.js`](../web/js/palabras.js). Se puede editar desde la web de GitHub, con el lápiz, también en el móvil.

## Añadir una palabra

Busca la categoría y escribe una línea nueva:

```text
Palabra = pista
```

Los espacios a los lados del `=` son obligatorios. Al guardar en la rama principal se pasan los tests y, si van bien, la web se actualiza sola.

## Añadir una categoría

Copia este bloque dentro de `CATEGORIAS`, junto a las de su modo:

```js
  categoria('Nuestro grupo', '🫂', 'Surrealista', `
El viaje a Lisboa = maleta
La furgoneta de Luis = humo
`),
```

- El modo tiene que ser `Normal`, `Variado`, `Surrealista` o `Picante`.
- Hacen falta al menos 15 palabras.
- Los nombres de categoría no se pueden repetir.
- No uses el acento grave (`` ` ``) dentro de la lista.

## Escribir buenas pistas

La pista es lo único que ve el impostor en dificultad Normal. Tiene que darle algo con lo que disimular sin resolverle la ronda.

| Palabra | Floja | Regalada | Buena |
|---|---|---|---|
| Perro | animal | ladra | correa |
| Pizza | comida | margarita | compartir |
| Faro | mar | luz para barcos | noche |

- Una o dos palabras bastan.
- Mejor algo que encaje con varias respuestas.
- Mejor un detalle, un lugar o una sensación que una definición.

Dentro de una categoría, mezcla personas, lugares, objetos y situaciones. Si todas las palabras se parecen, el impostor sobrevive a base de vaguedades.

## Qué comprueban los tests

- Que cada línea tenga palabra y pista.
- Que no haya palabras repetidas dentro de una categoría. Entre categorías sí se puede.
- Que la pista no comparta raíz con la palabra: «Sombrilla = sombra» no pasa.
- Que cada categoría tenga modo, emoji y 15 palabras o más.

El mensaje de error dice qué línea falla. Para verlo, abre la pestaña **Actions** del repositorio.

## Cuidado con los enlaces

Cambiar cualquier palabra invalida los enlaces ya mandados y obliga a recargar todos los móviles de una sala. No lo hagas durante una partida.
