export type WindowRange = { start: number; end: number };

export function calcWindow(
  scrollTop: number,
  viewportHeight: number,
  estimatedRowHeight: number,
  total: number,
  overscan = 6
): WindowRange {
  const visibleStart = Math.floor(scrollTop / estimatedRowHeight);
  const visibleCount = Math.ceil(viewportHeight / estimatedRowHeight);
  const start = Math.max(0, visibleStart - overscan);
  const end = Math.min(total, visibleStart + visibleCount + overscan);
  return { start, end };
}
