export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function buildMonthlyBackfillChunks(
  endDate: string,
  monthsBack: number,
): Array<{ startDate: string; endDate: string }> {
  const count = Math.max(0, Math.min(60, Math.floor(monthsBack)));
  if (count === 0) return [];

  const chunks: Array<{ startDate: string; endDate: string }> = [];
  let cursorEnd = endDate;
  for (let i = 0; i < count; i += 1) {
    const startDate = shiftIsoDate(cursorEnd, -29);
    chunks.push({ startDate, endDate: cursorEnd });
    cursorEnd = shiftIsoDate(startDate, -1);
  }
  return chunks;
}
