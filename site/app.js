const $=s=>document.querySelector(s)
$('#more')?.addEventListener('click',e=>{let open=$('.cards').classList.toggle('all');e.target.textContent=open?'Show fewer ↑':'View all 16 ↓';e.target.setAttribute('aria-expanded',open)})

// Rotate whole links so keyboard order follows the visible logos.
const sources = $('.attribution')
if (sources) {
  const row = $('.source-row')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let frame, previous, offset = 0, width = 0

  // Move each link to the end only after its whole slot is off screen.
  function scrollLogos(time) {
    if (previous != null && width) {
      const speed = row.clientWidth < 550 ? 30 : 42
      offset += speed * Math.min(time - previous, 80) / (1000 * width)
      if (offset >= 1) {
        offset -= 1
        row.append(row.firstElementChild)
      }
      row.style.transform = 'translate3d(' + (-offset * width) + 'px,0,0)'
    }
    previous = time
    frame = requestAnimationFrame(scrollLogos)
  }

  function update() {
    cancelAnimationFrame(frame)
    previous = null
    // Keep every source reachable when navigating by keyboard or without motion.
    const staticList = reduce.matches || row.querySelector(':focus-visible')
    sources.classList.toggle('rotating', !staticList)
    if (staticList) {
      row.style.transform = ''
      offset = 0
    } else if (!sources.hidden && !document.hidden) {
      frame = requestAnimationFrame(scrollLogos)
    }
  }
  row.addEventListener('focusin', update)
  row.addEventListener('focusout', () => queueMicrotask(update))
  reduce.addEventListener('change', update)
  document.addEventListener('visibilitychange', update)
  new MutationObserver(update).observe(sources,{attributes:true,attributeFilter:['hidden']})
  new ResizeObserver(() => { width = row.firstElementChild.getBoundingClientRect().width }).observe(row)
  update()
}
