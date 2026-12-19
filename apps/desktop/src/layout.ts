export type Box = { x: number; y: number; w: number; h: number };
// Bisect on the longest axis at the closest half-weight boundary.
export function layout<T extends { bytes: number }>(
  rows: T[],
  box: Box,
): Array<Box & { item: T }> {
  const items = rows.filter((x) => x.bytes > 0);
  if (!items.length) return [];
  if (items.length === 1) return [{ item: items[0], ...box }];
  const total = items.reduce((a, b) => a + b.bytes, 0);
  let i = 1,
    sum = items[0].bytes;
  while (
    i < items.length - 1 &&
    Math.abs(total / 2 - sum - items[i].bytes) < Math.abs(total / 2 - sum)
  )
    sum += items[i++].bytes;
  const { x, y, w, h } = box,
    ratio = sum / total;
  return [
    ...layout(
      items.slice(0, i),
      w >= h ? { ...box, w: w * ratio } : { ...box, h: h * ratio },
    ),
    ...layout(
      items.slice(i),
      w >= h
        ? { ...box, x: x + w * ratio, w: w * (1 - ratio) }
        : { ...box, y: y + h * ratio, h: h * (1 - ratio) },
    ),
  ];
}
