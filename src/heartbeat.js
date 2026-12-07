// Heartbeat client: keeps the local game server alive and notifies on exit
export function initHeartbeat(intervalMs = 2000) {
  let isExiting = false;

  function sendBeat() {
    if (isExiting) return;
    fetch('/heartbeat', { 
      method: 'POST', 
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }
    }).catch(() => {
      // Gracefully ignore if running on generic static server
    });
  }

  // Send initial heartbeat immediately
  sendBeat();

  // Send periodic heartbeat every 2 seconds
  const timer = setInterval(sendBeat, intervalMs);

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
