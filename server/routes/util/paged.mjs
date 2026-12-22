const PAGE_SIZE = 4;
const ROW_WIDTH = 16;

export function parseIndex(value) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const index = Number(value);
  return Number.isSafeInteger(index) ? index : null;
}

export function formatPage(entries, page) {
  const start = page * PAGE_SIZE;
  return entries
    .slice(start, start + PAGE_SIZE)
    .map((name, row) => `${row}:${name}`.padEnd(ROW_WIDTH).slice(0, ROW_WIDTH))
    .join("");
}
