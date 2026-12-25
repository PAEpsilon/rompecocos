# Docena

Reto diario de lógica: junta números vecinos hasta que **todas las fichas valgan 12**.
Diez mapas al día, cada vez más difíciles, tres vidas para todos y contrarreloj.

## Reglas

- Tocas una ficha y después una vecina (arriba, abajo, izquierda o derecha), o la arrastras encima.
- Dos números se **suman**. Una ficha **×2** o **×3** **multiplica** el número con el que la juntes.
- Dos multiplicadores no se pueden juntar. Ninguna ficha puede pasar de 12; un 12 ya está cerrado.
- La ficha que mueves desaparece y el resultado queda en la casilla de destino, así que el orden importa: cada jugada cambia quién es vecino de quién.
- Superas el mapa cuando todas las fichas valen 12.
- Pierdes una vida si te quedas sin jugadas, se acaba el tiempo o te rindes. El mapa vuelve a empezar con el reloj completo.
- Con 0 vidas se acaba el día. El resultado es el número de mapas superados, por ejemplo `7/10`.

## Niveles

| Mapas | Nivel | Tablero | Movimientos | Multiplicadores | Jugadas trampa | Tiempo |
|---|---|---|---|---|---|---|
| 1–4 | Fácil | 4×4 | 4–6 | No | hasta 30 % | 45 s |
| 5–7 | Medio | 5×5 | 7–10 | 1–2 | 30–45 % | 75 s |
| 8–10 | Difícil | 5×5 | 11–15 | 2–4 | más del 45 % | 120 s |

«Jugadas trampa»: de todas las jugadas posibles en posiciones que aún se pueden ganar, el porcentaje que te deja sin salida. Lo calcula el solucionador recorriendo todas las partidas posibles de cada mapa.

## Cómo se generan los mapas

1. El azar parte de la fecha (`docena:AAAA-MM-DD:n`), así que todo el mundo juega los mismos mapas cada día.
2. Se reparte el tablero en zonas conectadas y en cada zona se parte el 12 en fichas (sumas y, desde el nivel medio, multiplicadores).
3. El solucionador comprueba que el mapa tiene solución y mide sus trampas. Si no encaja en su nivel, se prueba otro.

Resolver los mapas difíciles lleva unos segundos, así que se **precalculan** en `src/mapas.js`:

```
node herramientas/generar-mapas.js 2026-12-25 2027-12-31 4
```

El último número son los procesos en paralelo. Volver a ejecutarlo solo añade los días que falten y no cambia los ya generados. Si un día no está en el archivo, el juego lo genera al vuelo (más lento).

## Estructura

```
index.html                    página del juego
estilos.css                   aspecto (la base común está en ../marca/)
src/motor.js                  reglas, solucionador y generador (navegador y Node)
src/app.js                    interfaz: tablero, reloj, vidas, guardado y compartir
src/mapas.js                  mapas precalculados (generado)
herramientas/generar-mapas.js script para precalcular mapas
test/motor.test.mjs           pruebas del motor:  node --test test/
test/ui.html + ui.js          prueba de la interfaz: abrir en Chrome
test/captura.html?mapa=N      abre directamente el mapa N (0-9) para capturas
```

## Datos

Todo se guarda en el navegador (`localStorage`, clave `docena-v1`): el progreso del día y la partida en curso. Recargar no para el reloj. No hay servidor, cuentas ni analítica.

## Pendiente

- Probarlo en un móvil de verdad y ajustar tiempos y dificultad con partidas reales.
- Publicarlo (GitHub Pages u otro alojamiento estático).
- Ideas: racha de días, estadísticas, modo práctica, «modo infernal» con objetivo 24.
