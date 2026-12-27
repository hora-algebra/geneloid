// Dense buckets keep insertion order. Queries preserve the traversal order of
// the unwrapped grid and its translated edge copies.
export function buildSpatialIndex(items, cellSize, world) {
  const cellsX = new Int32Array(items.length);
  const cellsY = new Int32Array(items.length);
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  for (let slot = 0; slot < items.length; slot++) {
    const item = items[slot];
    const x = Math.floor(item.x / cellSize);
    const y = Math.floor(item.y / cellSize);
    cellsX[slot] = x;
    cellsY[slot] = y;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }

  const columns = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const cellCount = columns * rows;
  const offsets = new Int32Array(cellCount + 1);
  for (let slot = 0; slot < items.length; slot++) {
    const cell = (cellsY[slot] - minY) * columns + cellsX[slot] - minX;
    cellsX[slot] = cell;
    offsets[cell + 1]++;
  }
  for (let cell = 0; cell < cellCount; cell++) {
    offsets[cell + 1] += offsets[cell];
  }
  const cursors = offsets.slice(0, -1);
  const slots = new Int32Array(items.length);
  for (let slot = 0; slot < items.length; slot++) {
    slots[cursors[cellsX[slot]]++] = slot;
  }
  return {
    items, cellSize, world, minX, minY, columns, rows, offsets, slots,
    stamps: new Int32Array(items.length),
    stamp: 0
  };
}

function nextStamp(index) {
  if (index.stamp === 0x7fffffff) {
    index.stamps.fill(0);
    index.stamp = 0;
  }
  return ++index.stamp;
}

export function visitSpatialIndex(index, x, y, radius, visitor) {
  if (!index) return;
  const { cellSize, world, minX, minY, columns, rows, offsets, slots, stamps, items } = index;
  const width = world?.width ?? 0;
  const height = world?.height ?? 0;
  const wrapLeft = width > 0 && x - radius < 0;
  const wrapRight = width > 0 && x + radius > width;
  const wrapTop = height > 0 && y - radius < 0;
  const wrapBottom = height > 0 && y + radius > height;
  const xCount = 1 + Number(wrapLeft) + Number(wrapRight);
  const yCount = 1 + Number(wrapTop) + Number(wrapBottom);
  // A slot can appear in multiple translated copies of the query at a seam.
  const stamp = nextStamp(index);

  for (let yi = 0; yi < yCount; yi++) {
    const centerY = yi === 0 ? y : yi === 1 && wrapTop ? y + height : y - height;
    const lowY = Math.max(0, Math.floor((centerY - radius) / cellSize) - minY);
    const highY = Math.min(rows - 1, Math.floor((centerY + radius) / cellSize) - minY);
    for (let xi = 0; xi < xCount; xi++) {
      const centerX = xi === 0 ? x : xi === 1 && wrapLeft ? x + width : x - width;
      const lowX = Math.max(0, Math.floor((centerX - radius) / cellSize) - minX);
      const highX = Math.min(columns - 1, Math.floor((centerX + radius) / cellSize) - minX);
      for (let row = lowY; row <= highY; row++) {
        for (let col = lowX; col <= highX; col++) {
          const cell = row * columns + col;
          for (let i = offsets[cell]; i < offsets[cell + 1]; i++) {
            const slot = slots[i];
            if (stamps[slot] !== stamp) {
              stamps[slot] = stamp;
              visitor(items[slot]);
            }
          }
        }
      }
    }
  }
}
