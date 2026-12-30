# ADR-0006: La ficha se levanta arrastrando y se tapa al soltar

**Estado:** Aceptada  
**Fecha:** 2026-12-30  
**Decide:** el dueño del repositorio, que pidió el juego y dejó los detalles técnicos en manos de Claude Code

## Contexto

El momento clave es mirar la ficha sin que la vea nadie, a menudo con un móvil que pasa de mano en mano. Tiene que entenderse sin explicaciones y no puede quedarse la palabra a la vista por un despiste.

## Decisión

La ficha es un naipe boca abajo con el nombre de la persona. Se arrastra hacia arriba para asomarse y, al soltar, cae sola. El botón para seguir no se activa hasta haberla visto. Al acusado se le levanta con el mismo gesto, pero esa carta se queda destapada.

## Opciones

### A: arrastrar y soltar

**A favor:** es el gesto de levantar una carta, el propio dedo ayuda a tapar y nunca se queda abierta.
**En contra:** hay que descubrirlo. Lo compensan un rótulo y un pequeño movimiento de la carta al principio.

### B: tocar para ver y tocar para ocultar

**A favor:** lo conoce todo el mundo.
**En contra:** es fácil pasar el móvil con la palabra en pantalla.

### C: mantener pulsado

**A favor:** también se tapa solo.
**En contra:** no se ve qué va a pasar, y en algunos móviles la pulsación larga abre menús.

## Análisis

A y C protegen igual de bien contra los despistes. A se explica sola porque imita algo que ya se hace con las cartas.

## Consecuencias

- Con teclado se levanta manteniendo la barra espaciadora o Intro.
- La palabra se borra de la página al taparse, no solo se cubre.
- Quien tenga activado reducir movimiento no ve la animación, pero el rótulo sigue ahí.
