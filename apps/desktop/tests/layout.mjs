import test from "node:test";
import assert from "node:assert/strict";
import { layout } from "../src/layout.ts";
test("area is proportional and boxes never overlap", () => {
  const boxes = layout(
    [0, 1, 2, 3, 4, 10].map((bytes) => ({ bytes })),
    { x: 0, y: 0, w: 100, h: 60 },
  );
  assert.equal(boxes.length, 5);
  for (const b of boxes) {
    assert.ok(Math.abs(b.w * b.h - 300 * b.item.bytes) < 1e-6);
    for (const c of boxes)
      if (b !== c)
        assert.ok(
          b.x + b.w <= c.x + 1e-8 ||
            c.x + c.w <= b.x + 1e-8 ||
            b.y + b.h <= c.y + 1e-8 ||
            c.y + c.h <= b.y + 1e-8,
        );
  }
});
