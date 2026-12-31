# El impostor

Juego de fiesta para 3 a 20 personas. Todos ven la misma palabra menos el impostor, que tiene que disimular hasta que lo pillen o adivine cuál era. Es una web: se abre en el móvil, no se instala nada, no hay anuncios y no hay nada de pago.

**Jugar: <https://antberhol.github.io/Impostor-Game/>** (funciona en cuanto se [publique la web](docs/publicacion.md))

<p>
  <img src="docs/img/ajustes.png" width="19%" alt="Pantalla de ajustes con los jugadores como cartas">
  <img src="docs/img/ficha-tapada.png" width="19%" alt="Ficha tapada de Marta">
  <img src="docs/img/ficha-levantada.png" width="19%" alt="Ficha levantada con la palabra secreta">
  <img src="docs/img/votacion.png" width="19%" alt="Votación: elegir a quién se acusa">
  <img src="docs/img/sala.png" width="19%" alt="Sala con su código, su QR y los jugadores">
</p>

- 82 categorías y 2.090 palabras distintas, cada una con su pista escrita a mano
- Un solo móvil que se va pasando, o salas con código para que cada uno use el suyo
- El debate no empieza hasta que todos han levantado su ficha
- De 1 a 9 impostores, según cuántos seáis
- Cuatro dificultades y cuatro modos de palabras, incluido uno picante
- Sigue funcionando sin cobertura después de abrirlo una vez

## Jugar

### Con un solo móvil

Toda la partida se lleva desde un móvil, que va pasando de mano en mano. Es la opción que viene elegida, y no necesita conexión.

1. Elige **Con un solo móvil** y escribe los nombres (valen varios de golpe separados por comas).
2. Elige impostores, dificultad y categorías, y pulsa **Repartir fichas**.
3. Cada uno arrastra su ficha hacia arriba para verla. Al soltarla se tapa sola. Después pasa el móvil.
4. Decid una pista cada uno, debatid y pulsad **Señalar a un sospechoso**.

### Cada uno con su móvil

1. El anfitrión elige **Cada uno el suyo** y pulsa **Crear sala**. Sale un código de 6 cifras y un QR.
2. Los demás abren la página, tocan **Unirse con un código**, lo escriben y ponen su nombre. O escanean el QR.
3. El anfitrión se añade a mano a sí mismo y a quien no tenga móvil. Esas fichas salen en su pantalla, una detrás de otra, para ir pasándolo.
4. Al empezar, a cada uno le sale su ficha en su móvil. El anfitrión ve quién falta por levantarla, y **el debate no se puede empezar hasta que están todas vistas**.
5. Si a alguien se le olvida su palabra, vuelve a levantar su ficha en su móvil cuantas veces quiera durante la ronda. El anfitrión, y quien use su móvil, con **Repasar mi ficha**.
6. El anfitrión lleva la votación. Las rondas, el resultado y los puntos llegan solos a todos los móviles.

Se puede entrar tarde (se juega desde la siguiente ronda), salir, o recargar sin perder el sitio. Si alguien se queda sin batería, el anfitrión toca su nombre y esa persona mira la ficha en su móvil.

#### Si hay poca cobertura

- **Antes de la fiesta**, que cada uno abra la página con buena conexión hasta que ponga «Guardado en este móvil: ya se abre sin cobertura».
- **Si la señal va y viene**, no hay que hacer nada: los móviles se reconectan solos y cada uno conserva su ficha.
- **Si se va del todo**, al anfitrión le sale **Seguir solo con este móvil**: los demás miran su ficha ahí y la partida continúa. Cuando vuelve la señal, cada móvil recupera su sitio.
- **Si ya sabéis que no habrá señal**, jugad directamente con un solo móvil: no necesita conexión.

También hay un término medio. En la sala, **Jugar con un enlace sin conexión** crea un enlace que lleva dentro la partida entera: solo hace falta internet para abrirlo. A cambio, los móviles no se hablan. El anfitrión marca a mano quién ha visto su ficha, y cada uno pasa de ronda por su cuenta. Fijaos en el número de ronda, arriba a la izquierda.

### Reglas

1. **Reparto.** Todos leen la palabra menos los impostores.
2. **Pistas.** Por turnos, una pista corta relacionada, sin repetir y sin decir la palabra. El juego sortea quién empieza.
3. **Votación.** Se señala a la vez y se acusa al más votado. Si era inocente queda fuera y se da otra vuelta. Si hay empate, otra vuelta sin eliminar a nadie.
4. **Final.** Los inocentes ganan si cazan a todos los impostores. Los impostores ganan si quedan tantos como inocentes.
5. **Último intento.** Al caer el último impostor, los impostores pueden adivinar la palabra y robar la ronda. Se puede desactivar.

Puntos: 1 para cada inocente cuando ganan los inocentes, 2 para cada impostor cuando ganan los impostores. Los puntos van por nombre y se guardan aunque cambiéis los ajustes.

## Opciones

| Opción | Valores | Qué hace |
|---|---|---|
| Cómo vais a jugar | Con un solo móvil, cada uno el suyo | Se pasa un móvil, o se crea una sala con código |
| Impostores | De 1 a 9 | El máximo deja siempre más inocentes que impostores: 1 con 3 o 4 personas, 2 con 5 o 6, 3 con 7 u 8, y así |
| Dificultad | Fácil | El impostor ve la categoría y una pista |
| | Normal | Solo una pista relacionada |
| | Difícil | Solo la categoría |
| | A ciegas | Nada |
| Los impostores se conocen | Sí, no | Con 2 o más impostores, cada uno ve quién es su compinche |
| Último intento | Sí, no | El impostor cazado puede robar la ronda |
| Tiempo de debate | Sin límite, 2, 3, 5 o 10 min | Cronómetro con vibración al acabar (en iPhone no vibra) |

### Modos de palabras

| Modo | Categorías | Palabras | Ejemplos |
|---|---|---|---|
| Normal | 20 | 704 | Animales, comida, países, deportes, profesiones |
| Variado | 38 | 1.010 | Nochevieja, hoteles, hospitales, bodas, series, tecnología |
| Surrealista | 13 | 309 | Cosas que dan vergüenza, tipos de borrachos, cosas de un pueblo |
| Picante (+18) | 11 | 222 | Citas desastrosas, infidelidades, fetiches, despedidas |

Todo viene activado menos el picante. Una palabra que esté en varias categorías cuenta una vez en cada modo, y en una partida solo sale una vez.

## Antes de la fiesta

- [ ] Comprobar que la [web está publicada](docs/publicacion.md) y abrirla en un móvil.
- [ ] Que cada uno la abra una vez con cobertura, hasta que ponga «Guardado en este móvil».
- [ ] Crear una sala y jugar una ronda de prueba con dos móviles, uno con datos y otro con wifi.
- [ ] No cambiar palabras a mitad de la fiesta: los móviles tendrían listas distintas y habría que recargarlos todos.

## Añadir palabras

Están todas en [`web/js/palabras.js`](web/js/palabras.js), una por línea:

```text
Uvas = doce
```

A la izquierda la palabra y a la derecha la pista. La guía completa, con consejos para escribir buenas pistas, está en [docs/palabras.md](docs/palabras.md).

## Desarrollo

Hace falta Node 22 para los tests y Python 3 para el servidor local. No hay dependencias que instalar.

```bash
npm start
```

Abre <http://localhost:8080>. Para pasar los tests:

```bash
npm test
```

| Ruta | Qué hay |
|---|---|
| `web/` | Lo que se publica, tal cual |
| `web/js/palabras.js` | Categorías, palabras y pistas |
| `web/js/motor.js` | Reglas: reparto, votación, puntos y enlace |
| `web/js/app.js` | Pantallas y salas |
| `web/js/red.js` | Conexión entre los móviles de una sala |
| `web/css/estilo.css` | Aspecto |
| `web/sw.js` | Copia para jugar sin conexión |
| `tests/` | Tests del motor y de las palabras |
| `.github/workflows/publicar.yml` | Pasa los tests y publica |

## Documentación

- [Arquitectura](docs/arquitectura.md): cómo está hecho y por qué funciona sin servidor
- [Palabras](docs/palabras.md): cómo añadir y corregir palabras y categorías
- [Publicación](docs/publicacion.md): ponerlo en marcha, volver atrás y resolver problemas
- [Decisiones (ADR)](docs/adr/README.md): qué alternativas se descartaron y por qué

## Límites conocidos

- **Se puede hacer trampa.** Cada móvil calcula el reparto completo, así que alguien con conocimientos podría verlo. Es un juego entre amigos.
- **Las salas dependen de servidores gratuitos de terceros.** Se usan tres a la vez y basta con que funcione uno, pero nadie garantiza que estén disponibles. Si fallan, quedan el móvil compartido y el enlace sin conexión.
- **La sala vive en el móvil del anfitrión.** Si cierra la página se para; al volver a abrirla sigue donde estaba.
- **Los puntos viven en el navegador del anfitrión.** Si se borran sus datos, se pierden.

## Créditos

Generador de QR de [Kazuhiko Arase](https://github.com/kazuhikoarase/qrcode-generator) (MIT). Tipografías Dela Gothic One y Onest (SIL Open Font License, con su licencia en `web/fuentes/`).
