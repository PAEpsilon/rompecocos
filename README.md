# Rompecocos

Juegos de un ratito para darle al coco: cálculo, lógica e ingenio, en el navegador, gratis y sin registro.

**Web:** https://paepsilon.github.io/rompecocos/

## Juegos

| Juego | Qué es | Carpeta |
|---|---|---|
| **Docena** | Junta números vecinos hasta que todo valga 12. 10 mapas al día, 3 vidas, contrarreloj. | [`docena/`](docena/) |

## Cómo está hecho

- Cada juego vive en su carpeta y es una web estática: HTML, CSS y JavaScript sin dependencias ni servidor.
- La portada (`index.html`) enlaza todos los juegos.
- Se publica con GitHub Pages desde la rama `main`: lo que entra en `main` sale en la web en un par de minutos.
- El progreso de cada jugador se guarda solo en su navegador (`localStorage`).

## Analítica

GoatCounter (`rompecocos.goatcounter.com`), sin cookies ni datos personales. Solo se cuentan visitas y acciones con nombre, por ejemplo `docena/superado/5` o `docena/vida/8/tiempo`. Al abrir los juegos en local (`file://`) no se envía nada.

Eventos de Docena:

| Evento | Cuándo |
|---|---|
| `docena/empezar` | Primer mapa del día |
| `docena/superado/N` | Mapa N superado |
| `docena/vida/N/motivo` | Vida perdida en el mapa N: `tiempo`, `atascado` o `rendirse` |
| `docena/fin/N` | Fin del día con N mapas superados |
| `docena/compartir` | Pulsa «Compartir resultado» |

## Añadir un juego

1. Crea una carpeta con su `index.html` y lo que necesite.
2. Pon un enlace `‹` a `../` en la cabecera para volver a la portada.
3. Usa el mismo script de GoatCounter y nombra los eventos `<juego>/<acción>`.
4. Añade su tarjeta en la portada y su fila en este README.

## Probar en local

Abre `index.html` con el navegador. En Docena, `docena/index.html?admin` muestra una barra para reiniciar el día o jugar otra fecha (solo funciona en local).
