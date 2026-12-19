// Build links relative to the script so they work on a subpath and nested guides.
;(() => {
  const root = new URL('./', document.currentScript.src)
  const header = document.querySelector('header')
  const brand = header?.querySelector('.brand')
  if (!brand) return
  const report = 'australian-clinical-trials-report/'
  const entries = [
    ['Find trials', 'Search by cancer type and state', '#trial-finder'],
    ['Compare studies', 'View two trials side by side', report+'#observatory'],
    ['Hospital directory', 'Look up hospitals by state', 'cancer-trial-hospitals/'],
    ['Trial map', 'Explore study locations', report+'#map'],
    ['Postcode search', 'Check listings in your area', report+'#postcode'],
    ['Research tracker', 'Browse research by cancer type', 'cancer-clinical-trials/#research-tracker'],
    ['Travel assistance', 'Find support in your state', report+'#travel'],
    ['Appointment checklist', 'Prepare questions for your doctor', report+'#checklist']
  ]
  const trigger = document.createElement('button')
  trigger.type = 'button'
  trigger.className = 'tools-toggle'
  trigger.textContent = 'Tools'
  trigger.setAttribute('aria-controls','patient-tools')
  trigger.setAttribute('aria-expanded','false')
  const panel = document.createElement('nav')
  panel.id = 'patient-tools'
  panel.setAttribute('aria-label','Patient tools')
  panel.hidden = true
  for (const [label, description, path] of entries) {
    const link = document.createElement('a')
    link.href = new URL(path, root)
    const title = document.createElement('strong')
    title.textContent = label
    const sub = document.createElement('span')
    sub.textContent = description
    link.append(title,sub)
    panel.append(link)
  }
  brand.after(trigger, panel)
  header.classList.add('has-tools')
  function open(show) {
    panel.hidden = !show
    trigger.setAttribute('aria-expanded',String(show))
    if (show) {
      header.querySelectorAll('details[open]').forEach(el => el.open = false)
      panel.scrollTop = 0
    }
  }
  trigger.onclick = () => open(panel.hidden)
  document.addEventListener('click', e => {
    if (!panel.hidden && !trigger.contains(e.target)) open(false)
  })
  document.addEventListener('focusin', e => {
    if (!panel.hidden && !panel.contains(e.target) && e.target !== trigger) open(false)
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) { open(false); trigger.focus() }
  })
})()
