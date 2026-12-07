// Heartbeat client: keeps the local game server alive and notifies on exit
export function initHeartbeat(intervalMs = 2000) {
  const host = (typeof window !== 'undefined' && window.location && window.location.hostname) || '';
  if (host !== 'localhost' && host !== '127.0.0.1' && host !== '::1' && host !== '[::1]') {
    return;
  }

  let isExiting = false;
  let timer = null;

  function sendBeat() {
    if (isExiting) return;
    fetch('/heartbeat', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }
    }).then(res => {
      if (!res.ok) {
        isExiting = true;
        if (timer) clearInterval(timer);
      }
    }).catch(() => {
      // Gracefully ignore if running on generic static server
    });
  }

  // Send initial heartbeat immediately
  sendBeat();

  // Send periodic heartbeat every 2 seconds
  timer = setInterval(sendBeat, intervalMs);

  // Immediately send a heartbeat when returning to the tab
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      sendBeat();
    }
  });

  // Send shutdown beacon when tab/window is closing or navigating away
  const onUnload = () => {
    isExiting = true;
    clearInterval(timer);
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/shutdown', JSON.stringify({ reason: 'pagehide' }));
      } else {
        fetch('/shutdown', { method: 'POST', keepalive: true }).catch(() => {});
      }
    } catch (e) {}
  };

  window.addEventListener('beforeunload', onUnload);
  window.addEventListener('pagehide', onUnload);
}
