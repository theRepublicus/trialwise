const $=s=>document.querySelector(s)
$('#more')?.addEventListener('click',e=>{let open=$('.cards').classList.toggle('all');e.target.textContent=open?'Show fewer ↑':'View all 16 ↓';e.target.setAttribute('aria-expanded',open)})

// Rotate whole links so keyboard order follows the visible logos.
const sources = $('.attribution')
if (sources) {
  const row = $('.source-row')
  const controls = $('.source-actions')
  const [back, toggle, next] = controls.querySelectorAll('button')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = reduce.matches, hovering = false, frame, previous
  let offset = 0, width = 0, visible = 0

  // Six originals fill at most five slots plus the incoming edge.
  // Recycle the departing link only once it is completely out of view.
  function layout() {
    visible = Number(getComputedStyle(row).getPropertyValue('--visible'))
    width = row.firstElementChild.getBoundingClientRect().width
    render()
  }
  function render() {
    row.style.transform = 'translate3d(' + (-offset * width) + 'px,0,0)'
    Array.from(row.children).forEach((item, i) => {
      const hidden = i >= visible + offset
      if (item.inert !== hidden) item.inert = hidden
    })
  }
  function scrollLogos(time) {
    if (previous != null && width) {
      const speed = visible <= 2 ? 30 : 42
      offset += speed * Math.min(time - previous, 80) / (1000 * width)
      if (offset >= 1) {
        offset -= 1
        row.append(row.firstElementChild)
      }
      render()
    }
    previous = time
    frame = requestAnimationFrame(scrollLogos)
  }
  function update() {
    cancelAnimationFrame(frame)
    previous = null
    toggle.setAttribute('aria-label', paused ? 'Start rotation' : 'Pause rotation')
    if (!sources.hidden && !paused && !hovering && !document.hidden && !row.contains(document.activeElement))
      frame = requestAnimationFrame(scrollLogos)
  }
  function step(direction) {
    paused = true
    update()
    if (direction > 0) row.append(row.firstElementChild)
    else row.prepend(row.lastElementChild)
    offset = 0
    render()
  }
  controls.hidden = false
  sources.classList.add('rotating')
  back.onclick = () => step(-1)
  next.onclick = () => step(1)
  toggle.onclick = () => { paused = !paused; update() }
  row.onfocusin = event => {
    paused = true
    update()
    if (event.target.matches(':focus-visible')) {
      if (row.children[visible] === event.target) row.append(row.firstElementChild)
      offset = 0
      render()
    }
  }
  row.onpointerenter = e => { if (e.pointerType === 'mouse') { hovering = true; update() } }
  row.onpointerleave = () => { hovering = false; update() }
  reduce.onchange = () => { paused = reduce.matches; update() }
  document.addEventListener('visibilitychange', update)
  new MutationObserver(update).observe(sources,{attributes:true,attributeFilter:['hidden']})
  new ResizeObserver(layout).observe(row)
  layout()
  update()
}
