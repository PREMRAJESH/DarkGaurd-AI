/**
 * Powers the three timer demos on the sandbox page:
 *  - #static-timer: never changes (fake — static graphic)
 *  - #reset-timer: counts down 3s then jumps back up (fake — resets)
 *  - #genuine-timer: counts down continuously toward a fixed deadline
 */

function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = Math.floor(clamped % 60);
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function startResettingTimer(el: HTMLElement, startSeconds: number): void {
  let remaining = startSeconds;
  setInterval(() => {
    remaining -= 1;
    if (remaining <= startSeconds - 5) {
      remaining = startSeconds; // jumps back up — the "fake" tell
    }
    el.textContent = formatTime(remaining);
  }, 1000);
}

function startGenuineTimer(el: HTMLElement, startSeconds: number): void {
  let remaining = startSeconds;
  setInterval(() => {
    remaining = Math.max(0, remaining - 1);
    el.textContent = formatTime(remaining);
  }, 1000);
}

const resetTimerEl = document.getElementById("reset-timer");
const genuineTimerEl = document.getElementById("genuine-timer");

if (resetTimerEl) startResettingTimer(resetTimerEl, 9 * 60 + 59);
if (genuineTimerEl) startGenuineTimer(genuineTimerEl, 24 * 60 + 59);

// #static-timer intentionally has no script attached — it never changes.
