/** Usage statistics: tells the server when this visit to the game starts, that it is going on, and when it ends. */

const BEAT = 60_000
/** Back after this long away counts as a new visit. */
const NEW_VISIT_AFTER = 30 * 60_000

export function trackSession() {
  let id = crypto.randomUUID()
  let last = 0
  const beat = () => {
    last = Date.now()
    // keepalive lets the last one get through while the page is closing.
    void fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
      credentials: 'same-origin',
      keepalive: true,
    }).catch(() => {})
  }
  beat()
  setInterval(() => {
    if (!document.hidden) beat()
  }, BEAT)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - last > NEW_VISIT_AFTER) id = crypto.randomUUID()
    beat()
  })
  window.addEventListener('pagehide', beat)
}
