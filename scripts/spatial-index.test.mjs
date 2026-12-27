import assert from "node:assert/strict";
import test from "node:test";
import { buildSpatialIndex, visitSpatialIndex } from "../src/sim/spatial-index.js";

const world = { width: 120, height: 120 };
const items = [
  { id: 30, x: 2, y: 2 },
  { id: 40, x: 118, y: 2 },
  { id: 10, x: 2, y: 118 },
  { id: 80, x: 118, y: 118 },
  { id: 20, x: 4, y: 4 },
  { id: 60, x: 60, y: 60 }
];

function candidateIds(index, x, y, radius) {
  const ids = [];
  visitSpatialIndex(index, x, y, radius, (item) => ids.push(item.id));
  return ids;
}

test("preserves cell and insertion order across both world seams", () => {
  const index = buildSpatialIndex(items, 20, world);
  assert.deepEqual(candidateIds(index, 1, 1, 5), [30, 20, 40, 10, 80]);
});

test("does not revisit a slot when translated query areas overlap", () => {
  const index = buildSpatialIndex(items, 20, world);
  assert.deepEqual(candidateIds(index, 60, 60, 160), [30, 20, 40, 60, 10, 80]);
  assert.deepEqual(candidateIds(index, 60, 60, 160), [30, 20, 40, 60, 10, 80]);
});
