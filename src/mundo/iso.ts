// Proyección isométrica dimétrica 2:1 del mundo del juego. La simulación sigue en px del mapa
// (coordenadas de src/mundo/mapa.ts); esto solo convierte a pantalla y de vuelta para los taps.
// sx = x - y (+ offset), sy = (x + y) / 2. Inversa exacta para que tocar el suelo dé la celda correcta.
export const isoX = (x: number, y: number, ox: number) => x - y + ox;
export const isoY = (x: number, y: number) => (x + y) / 2;
export const mundoDeIso = (ix: number, iy: number) => ({ x: (ix + 2 * iy) / 2, y: (2 * iy - ix) / 2 });