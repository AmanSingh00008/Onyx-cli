export function terminalWidth(columns: unknown): number {
  const candidate = typeof columns === 'number' && Number.isFinite(columns) && columns > 0 ? Math.floor(columns) : 80;
  return Math.max(40, Math.min(candidate, 120));
}
