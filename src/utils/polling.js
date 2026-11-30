// Runs `task` every `intervalMs`, but only while the page is visible. A tab left
// open overnight or in the background used to keep calling the API all day, which
// costs server time for nobody's benefit. When the tab comes back it refreshes at
// once, so what is shown is never stale for longer than the switch back.
// Returns a function that stops it.
export function startVisiblePolling(task, intervalMs) {
  const isVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
  const tick = () => { if (isVisible()) task(); };
  const intervalId = window.setInterval(tick, intervalMs);
  const onVisible = () => { if (isVisible()) task(); };
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    window.clearInterval(intervalId);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
