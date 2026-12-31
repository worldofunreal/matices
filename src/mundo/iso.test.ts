import { test } from "node:test";
import assert from "node:assert/strict";
import { isoX, isoY, mundoDeIso } from "./iso.ts";

test("la proyección iso y su inversa son round-trip exacto", () => {
  for (const ox of [0, 544, 1000])
    for (let x = 0; x <= 960; x += 32)
      for (let y = 0; y <= 544; y += 32) {
        const ix = isoX(x, y, ox) - ox, iy = isoY(x, y);
        const m = mundoDeIso(ix, iy);
        assert.ok(Math.abs(m.x - x) < 1e-9 && Math.abs(m.y - y) < 1e-9, `round-trip ${x},${y} ox=${ox} -> ${m.x},${m.y}`);
      }
});

test("valores conocidos 2:1", () => {
  assert.equal(isoX(32, 0, 0), 32);
  assert.equal(isoY(32, 0), 16);
  assert.deepEqual(mundoDeIso(32, 16), { x: 32, y: 0 });
});