/**
 * Development-only frontend performance instrumentation.
 *
 * Collects long tasks (>50ms, the main-thread blocking budget) and
 * named interaction marks/measures so regressions can be spotted
 * with the Performance panel or `window.__pmsLongTasks` /
 * performance.getEntriesByType('measure') in DevTools. Everything
 * is a no-op in production builds (import.meta.env.DEV guard) and
 * never logs business data — only durations and task metadata.
 */

const DEV = import.meta.env.DEV;

let monitoringStarted = false;

export type PerfWindow = Window & {
  __pmsLongTasks?: Array<{ duration: number; startTime: number }>;
};

export function startPerfMonitoring(): void {
  if (!DEV || monitoringStarted) return;
  monitoringStarted = true;
  const win = window as PerfWindow;
  win.__pmsLongTasks = [];
  try {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.duration > 50) {
          win.__pmsLongTasks?.push({
            duration: Math.round(entry.duration),
            startTime: Math.round(entry.startTime),
          });
        }
      }
    });
    observer.observe({ type: 'longtask', buffered: true });
  } catch {
    /* Longtask API unavailable (e.g. Safari) — marks still work. */
  }
}

export function markInteractionStart(name: string): void {
  if (!DEV) return;
  try {
    performance.mark(`pms:${name}:start`);
  } catch {
    /* ignore */
  }
}

export function markInteractionEnd(name: string): void {
  if (!DEV) return;
  try {
    performance.mark(`pms:${name}:end`);
    performance.measure(`pms:${name}`, `pms:${name}:start`, `pms:${name}:end`);
  } catch {
    /* start mark missing (e.g. HMR) — ignore */
  }
}

/** End an interaction measure after the next painted frame. */
export function measureAfterPaint(name: string): void {
  if (!DEV) return;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => markInteractionEnd(name)),
  );
}
