// Public navigation only. No saved data or search state is read.
(() => {
  if (window !== top) return
  const root = new URL('.', document.currentScript.src)
  const nav = document.createElement('nav')
  nav.className = 'patient-nav'
  nav.setAttribute('aria-label', 'Patient shortcuts')
  for (const [label, path, shape] of [
    ['Home', './', 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z'],
    ['Find trials', 'find-trials/', 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6'],
    ['Saved', 'my-trials/#resume', 'M5 4q0-1 1-1h12q1 0 1 1v17l-7-5-7 5Z'],
    ['Concierge', 'concierge/', 'M4 3h16q2 0 2 2v11q0 2-2 2H9l-6 4v-4q-1 0-1-2V5q0-2 2-2ZM7 9h10M7 13h6']
  ]) {
    const link = document.createElement('a')
    link.href = new URL(path, root)
    if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page')
    link.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+shape+'"/></svg>'
    const text = document.createElement('span')
    text.textContent = label
    link.append(text)
    if (label === 'Concierge') {
      const badge = document.createElement('small')
      badge.textContent = 'Soon'
      link.append(badge)
    }
    nav.append(link)
  }
  document.body.append(nav)
})()
