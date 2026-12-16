export function project(row, col) {
  return { x: 640 + (col - row) * 32, y: 258 + (col + row) * 16, depth: 10 + row + col };
}
export function floor(scene) {
  const g = scene.add.graphics();
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      const { x, y } = project(row, col);
      for (const offset of [10, 0]) {
        g.fillStyle(offset ? 0x143445 : (row + col) % 2 ? 0x306376 : 0x285568);
        g.fillPoints(
          [
            { x, y: y - 15 + offset },
            { x: x + 31, y: y + offset },
            { x, y: y + 15 + offset },
            { x: x - 31, y: y + offset },
          ],
          true,
        );
      }
    }
}
export function platform(scene, own, color, active) {
  const point = own ? project(6, 3) : project(1, 4);
  const { x, y } = point;
  scene.add.ellipse(x, y, 128, 62, 0x17384a).setStrokeStyle(active ? 5 : 2, color);
  scene.add.ellipse(x, y, 86, 30, 0x071c29, 0.75);
  return { ...point, y: y + 8, facing: own ? 'right' : 'left' };
}
