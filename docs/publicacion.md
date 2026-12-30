# Publicar la web

## Primera vez

Lo hace el dueño del repositorio, una sola vez.

1. **Hacer público el repositorio.** En **Settings > General**, abajo del todo, **Change repository visibility > Public**. Con una cuenta gratuita, GitHub Pages no funciona en repositorios privados; con GitHub Pro puede seguir privado. Al hacerlo público, cualquiera puede ver el código y las palabras.
2. **Activar Pages.** En **Settings > Pages > Build and deployment > Source**, elegir **GitHub Actions**.
3. **Comprobar la rama principal.** Solo se publica la rama marcada como principal en **Settings > General > Default branch**. El código tiene que estar en ella.
4. **Lanzar la publicación.** En **Actions > Probar y publicar > Run workflow**, con la rama principal elegida.

Cuando el trabajo `publicar` acabe en verde, la web está en <https://antberhol.github.io/Impostor-Game/>.

## Cada cambio

Con cada push a la rama principal se pasan los tests y, si van bien, se publica. En las demás ramas y en los pull requests solo se pasan los tests.

## Comprobar que ha ido bien

1. El último trabajo de **Actions** está en verde, con `probar` y `publicar`.
2. La web abre en un móvil y deja jugar una ronda.
3. Con dos móviles, uno entra en la sala del otro con el código y le sale su ficha.

## Comprobar los servidores de las salas

El trabajo `servidores` de **Actions** manda un mensaje de verdad por cada servidor y avisa de cuáles responden. Está en rojo solo si no responde ninguno. Para repetirlo antes de una fiesta: **Actions > Probar y publicar > Run workflow**. En un ordenador se puede lanzar con:

```bash
node tests/comprobar-servidores.js
```

## Volver atrás

Desde un clon del repositorio, con la rama principal al día, deshaz el último cambio:

```bash
git revert --no-edit HEAD
```

```bash
git push
```

También se puede repetir un despliegue anterior: en **Actions**, abre una ejecución que funcionara y pulsa **Re-run all jobs**.

## Problemas frecuentes

| Qué pasa | Por qué | Arreglo |
|---|---|---|
| `publicar` falla en `configure-pages` | Pages no está activado | Pasos 1 y 2 de arriba, y volver a lanzarlo |
| `publicar` sale como omitido | El push no era a la rama principal | Llevar los cambios a la rama principal |
| «Branch is not allowed to deploy to github-pages» | El entorno solo admite otra rama | **Settings > Environments > github-pages**, y permitir la rama principal |
| La web da un 404 | Aún no se ha publicado, o la dirección tiene mal las mayúsculas | Mirar la dirección exacta en **Settings > Pages** |
| `probar` falla | Alguna palabra mal escrita o un test roto | Abrir el trabajo: el mensaje dice qué falla |
| «Hay una versión nueva» al entrar en una partida | Los móviles tienen listas de palabras distintas | Recargar los dos y volver a entrar |
| «La sala no conecta» | La red bloquea los puertos 8081, 8084 y 8884, o han caído los tres servidores | Probar con datos en vez de wifi, o al revés. Si no, enlace sin conexión |
| «No la encuentro» al poner el código | Código mal escrito, o el anfitrión tiene la página cerrada | Revisar el código y dejar abierta la página del anfitrión |
| Un móvil sigue con la versión vieja | Tenía mala conexión y usó la copia guardada | Recargar con buena cobertura |
