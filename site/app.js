const $=s=>document.querySelector(s)
$('#more')?.addEventListener('click',e=>{let open=$('.cards').classList.toggle('all');e.target.textContent=open?'Show fewer ↑':'View all 16 ↓';e.target.setAttribute('aria-expanded',open)})

// Rotate whole links so keyboard order follows the visible logos.
const sources = $('.attribution')
if (sources) {
  const row = $('.source-row')
  const controls = $('.source-actions')
  const [back, toggle, next] = controls.querySelectorAll('button')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = reduce.matches, hovered = false, timer, motion
  function update() {
    clearInterval(timer)
    toggle.setAttribute('aria-label', paused ? 'Start rotation' : 'Pause rotation')
    if (!paused && !hovered && !document.hidden && !row.contains(document.activeElement))
      timer = setInterval(() => move(1), 4200)
  }
  function layout() {
    const count = Number(getComputedStyle(row).getPropertyValue('--visible'))
    Array.from(row.children).forEach((item, i) => { item.inert = i >= count })
  }
  function move(direction) {
    motion?.finish()
    const step = row.firstElementChild.getBoundingClientRect().width
    if (direction < 0) row.prepend(row.lastElementChild)
    const frames = [{transform:'translateX(0)'},{transform:'translateX(-'+step+'px)'}]
    const finish = () => {
      if (direction > 0) row.append(row.firstElementChild)
      layout()
      motion = null
    }
    if (reduce.matches || !row.animate) return finish()
    const animation = row.animate(direction > 0 ? frames : frames.reverse(), {duration:480,easing:'ease-in-out'})
    motion = {finish(){animation.onfinish = null; animation.cancel(); finish()}}
    animation.onfinish = () => motion?.finish()
  }
  controls.hidden = false
  sources.classList.add('rotating')
  back.onclick = () => { move(-1); paused = true; update() }
  next.onclick = () => { move(1); paused = true; update() }
  toggle.onclick = () => { paused = !paused; update() }
  row.onfocusin = () => { paused = true; update() }
  sources.onmouseenter = () => { hovered = true; update() }
  sources.onmouseleave = () => { hovered = false; update() }
  reduce.onchange = () => { paused = reduce.matches; update() }
  document.addEventListener('visibilitychange', update)
  new ResizeObserver(layout).observe(row)
  layout()
  update()
}
