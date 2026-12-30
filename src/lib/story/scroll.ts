/**
 * Two scroll-driven SVG animations for the homepage story. No dependencies, no React.
 *
 *   scrollHub(el, { items, onProgress })  one shape moves to the centre, grows and wires itself to the others
 *   journeyLine(el)                       a line that draws itself through the .stop elements as the page scrolls
 *
 * Both return a cleanup function, so they fit straight into a useEffect.
 * With reduced motion on, both show their finished state.
 */
export type Form = 'circle' | 'square' | 'diamond' | 'triangle' | 'pentagon' | 'pill';
export interface HubItem {
  name: string;
  form: Form;
  color: string;
  xp: number;
  /** Shown under the heading while this item's wire draws. */
  say: string;
  /** 24 × 24 stroke path. */
  icon: string;
}
type Attrs = Record<string, string | number>;

export const GAMI_MARK = 'M52.63 14.69A5.18 5.18 0 0 0 47.37 14.69L22.27 29.47A5.18 5.18 0 0 0 19.72 33.93L19.72 63.67A5.18 5.18 0 0 0 22.27 68.14L47.37 82.92A5.18 5.18 0 0 0 52.63 82.92L77.73 68.14A5.18 5.18 0 0 0 80.28 63.67L80.28 40.83L50 40.83L43.54 51.83L68.75 51.83L68.75 59.85L50 70.89L31.25 59.85L31.25 37.76L50 26.72L68.75 37.76L80.28 30.97Z'

const NS = 'http://www.w3.org/2000/svg'
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const part = (p: number, a: number, b: number) => clamp((p - a) / (b - a))
const ease = (t: number) => t * t * (3 - 2 * t)
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const set = (n: Element, attrs: Attrs) => {
  for (const k in attrs) n.setAttribute(k, String(attrs[k]))
}
function make<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs, parent?: Element): SVGElementTagNameMap[K] {
  const n = document.createElementNS(NS, tag)
  set(n, attrs)
  if (parent) parent.append(n)
  return n
}

/* Follows a target value taken from the scroll position and calls draw(value) until it settles. */
function follow(target: () => number, draw: (value: number) => void, layout: () => void) {
  let now: number | null = null, raf = 0
  const step = () => {
    raf = 0
    const to = target()
    if (now === null || calm()) now = to
    else now += (to - now) * 0.16
    if (Math.abs(to - now) < 0.0004) now = to
    draw(now)
    if (now !== to) raf = requestAnimationFrame(step)
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(step) }
  const again = () => { layout(); now = null; kick() }
  addEventListener('scroll', kick, { passive: true })
  const sizeWatch = new ResizeObserver(again)
  return {
    start(el: Element) { sizeWatch.observe(el); again() },
    stop() { removeEventListener('scroll', kick); sizeWatch.disconnect(); cancelAnimationFrame(raf) }
  }
}

/* ---------- 1. the hub ---------- */
const poly = (n: number, turn: number) => Array.from({ length: n }, (_, i) => {
  const a = turn + i * 2 * Math.PI / n
  return (Math.cos(a) * 1.12).toFixed(3) + ',' + (Math.sin(a) * 1.12).toFixed(3)
}).join(' ')
const FORMS: Record<Form, ['circle' | 'rect' | 'polygon', Attrs]> = {
  circle: ['circle', { r: 1 }],
  square: ['rect', { x: -.92, y: -.92, width: 1.84, height: 1.84 }],
  diamond: ['polygon', { points: poly(4, 0) }],
  triangle: ['polygon', { points: '0,-1.2 1.2,.92 -1.2,.92' }],
  pentagon: ['polygon', { points: poly(5, -Math.PI / 2) }],
  pill: ['rect', { x: -1.3, y: -.78, width: 2.6, height: 1.56, rx: .78 }]
}
// where the shapes float before the centre one takes over (share of width, share of height, turn)
const LOOSE_WIDE = [[.13, .36, -14], [.2, .62, 10], [.33, .84, 18], [.64, .36, -8], [.88, .5, 12], [.7, .8, -20]]
const LOOSE_TALL = [[.17, .37, -14], [.52, .34, 10], [.84, .42, 18], [.82, .72, -8], [.56, .85, 12], [.2, .78, -20]]

export function scrollHub(
  el: HTMLElement,
  { items, onProgress = () => {} }: { items: HubItem[]; onProgress?: (progress: number, active: number) => void },
) {
  const pin = el.querySelector<HTMLElement>('[data-pin]') || el
  const svg = make('svg', { 'aria-hidden': 'true' })
  pin.append(svg)
  const wires = make('g', { fill: 'none', 'stroke-width': 5 }, svg)
  const nodes = items.map(it => {
    const back = make('path', { stroke: '#fff', 'stroke-opacity': .16, 'stroke-width': 2, 'stroke-dasharray': '2 9' }, wires)
    const wire = make('path', { stroke: it.color, pathLength: 1, 'stroke-dasharray': '1 1' }, wires)
    const g = make('g', {}, svg)
    const body = make('g', {}, g)
    const [tag, attrs] = FORMS[it.form]
    const form = make(tag, { ...attrs, stroke: it.color, 'stroke-width': 3, 'vector-effect': 'non-scaling-stroke' }, body)
    const icon = make('path', { d: it.icon, fill: 'none', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g)
    const name = make('text', { 'text-anchor': 'middle', class: 'hub-name' }, g)
    name.textContent = it.name
    const gain = make('text', { 'text-anchor': 'middle', class: 'hub-gain', fill: it.color }, g)
    gain.textContent = '+' + it.xp
    return { it, back, wire, g, body, form, icon, name, gain }
  })
  const hub = make('g', {}, svg)
  make('polygon', { points: poly(6, -Math.PI / 2), class: 'hub-shadow', transform: 'translate(.09 .09)' }, hub)
  make('polygon', { points: poly(6, -Math.PI / 2), class: 'hub-core' }, hub)
  const mark = make('g', {}, svg)
  make('path', { d: GAMI_MARK, fill: '#fff' }, mark)
  const total = make('text', { 'text-anchor': 'middle', class: 'hub-total' }, svg)

  let W = 0, H = 0, tall = false, R = 0, r = 0, cx = 0, cy = 0, ring: number[][] = []
  function layout() {
    W = pin.clientWidth; H = pin.clientHeight
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
    tall = W < H * .95
    cx = W / 2; cy = H * (tall ? .585 : .58)
    R = tall ? Math.min(W * .235, H * (H < 740 ? .1 : .125)) : Math.min(H * .2, W * .13)
    r = tall ? Math.min(W * .078, 36) : Math.min(H * .06, 46)
    const ry = H * (tall ? .25 : .245)
    const rx = Math.min(W * (tall ? .33 : .36), 520)
    ring = tall
      ? [[-rx, -ry * .92], [0, -ry * 1.04], [rx, -ry * .92], [rx, ry * .86], [0, ry * .98], [-rx, ry * .86]]
      : [[-rx * .82, -ry], [-rx * 1.08, 0], [-rx * .82, ry], [rx * .82, -ry], [rx * 1.08, 0], [rx * .82, ry]]
  }
  function draw(p: number) {
    const come = ease(part(p, .02, .3))
    const wired = part(p, .3, .86) * items.length
    let sum = 0
    const pop = wired > 0 && wired < items.length ? Math.sin((wired % 1) * Math.PI) * .035 : 0
    const hx = mix(W * (tall ? .4 : .46), cx, come), hy = mix(H * .56, cy, come)
    const hr = mix(r * 1.15, R, come) * (1 + pop)
    nodes.forEach((n, i) => {
      const [lx, ly, turn] = (tall ? LOOSE_TALL : LOOSE_WIDE)[i]
      const x = mix(W * lx, cx + ring[i][0], come)
      const y = mix(H * ly, cy + ring[i][1], come)
      const t = ease(clamp(wired - i))
      const lit = clamp((t - .8) / .2)
      const size = r * (mix(1.25, 1, come) + lit * .12)
      n.g.setAttribute('transform', `translate(${x} ${y})`)
      n.body.setAttribute('transform', `rotate(${mix(turn, 0, come)}) scale(${size})`)
      n.form.setAttribute('fill', String(lit > .5 ? n.it.color : '#0e0e12'))
      n.icon.setAttribute('stroke', String(lit > .5 ? '#0e0e12' : '#fff'))
      n.icon.setAttribute('transform', `scale(${r / 23}) translate(-12 -12)`)
      const drop = r * 1.3 + 20
      n.name.setAttribute('y', String(drop))
      n.gain.setAttribute('y', String(drop + 22))
      n.gain.setAttribute('opacity', String(lit))
      // wire: hub edge to shape edge, with a slight bow
      const dx = x - hx, dy = y - hy, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d
      const ax = hx + ux * hr * .9, ay = hy + uy * hr * .9
      // wide: arrive level at the shape's inner side; tall: arrive from above or below, clear of the label
      const bx = tall ? x : x - Math.sign(dx) * r * 1.6
      const by = tall ? y + (dy < 0 ? drop + 30 : -r * 1.4) : y
      const path = tall
        ? `M${ax} ${ay}Q${bx} ${(ay + by) / 2} ${bx} ${by}`
        : `M${ax} ${ay}Q${(ax + bx) / 2} ${by} ${bx} ${by}`
      n.back.setAttribute('d', String(path))
      n.back.setAttribute('opacity', String(part(p, .22, .32)))
      n.wire.setAttribute('d', String(path))
      n.wire.setAttribute('stroke-dashoffset', String(1 - t))
      n.wire.setAttribute('visibility', String(t > .002 ? 'visible' : 'hidden'))
      sum += n.it.xp * t
    })
    hub.setAttribute('transform', `translate(${hx} ${hy}) scale(${hr})`)
    const ms = hr / 50 * mix(1.15, .62, come)
    mark.setAttribute('transform', `translate(${hx} ${hy - hr * .3 * come}) scale(${ms}) translate(-50 -48.8)`)
    total.setAttribute('x', String(hx)); total.setAttribute('y', String(hy + hr * .56))
    total.setAttribute('font-size', String(hr * .3))
    total.setAttribute('opacity', String(part(come, .6, 1)))
    total.textContent = Math.round(sum).toLocaleString('en-GB') + ' XP'
    onProgress(p, clamp(Math.ceil(wired) - 1, -1, items.length - 1))
  }
  const target = () => calm() ? 1 : clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - pin.offsetHeight))
  const f = follow(target, draw, layout)
  f.start(pin)
  return () => { f.stop(); svg.remove() }
}

/* ---------- 2. the journey line ---------- */
/** `tip` is how far down the screen the drawn end sits, 0 top to 1 bottom. */
export function journeyLine(el: HTMLElement, { tip = .62 } = {}) {
  const svg = make('svg', { 'aria-hidden': 'true', class: 'journey-svg' })
  el.prepend(svg)
  const track = make('path', { class: 'journey-track' }, svg)
  const line = make('path', { class: 'journey-line' }, svg)
  // the moving end sits in its own layer, above the stops
  const top = make('svg', { 'aria-hidden': 'true', class: 'journey-svg journey-top' })
  el.append(top)
  const head = make('g', { class: 'journey-head' }, top)
  make('circle', { r: 21 }, head)
  make('path', { d: GAMI_MARK, transform: 'scale(.4) translate(-50 -48.8)' }, head)
  const stops = [...el.querySelectorAll('.stop')]
  let len = 1, table: number[] = [], at: number[] = []

  function layout() {
    const box = el.getBoundingClientRect()
    for (const s of [svg, top]) s.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`)
    const pts = stops.map(s => {
      const b = s.querySelector('.dot')!.getBoundingClientRect()
      return [b.left - box.left + b.width / 2, b.top - box.top + b.height / 2]
    })
    let d = `M${pts[0][0]} ${pts[0][1]}`
    const swing = 15
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], m = (y1 - y0) * .66
      // stops in one column (phones): swing side to side so the line still reads as a path
      const s = Math.abs(x1 - x0) < 4 ? swing * (i % 2 ? 1 : -1) : 0
      d += `C${x0 + s} ${y0 + m} ${x1 + s} ${y1 - m} ${x1} ${y1}`
    }
    track.setAttribute('d', String(d)); line.setAttribute('d', String(d))
    len = line.getTotalLength()
    line.setAttribute('stroke-dasharray', `${len} ${len}`)
    // y -> length, so the drawn end keeps pace with the reader instead of racing ahead
    table = Array.from({ length: 241 }, (_, i) => line.getPointAtLength(len * i / 240).y)
    at = pts.map(q => lengthAt(q[1]))
  }
  function lengthAt(y: number) {
    if (y <= table[0]) return 0
    for (let i = 1; i < table.length; i++) if (table[i] >= y) {
      return (i - 1 + (y - table[i - 1]) / (table[i] - table[i - 1] || 1)) / 240
    }
    return 1
  }
  function draw(p: number) {
    line.setAttribute('stroke-dashoffset', String(len * (1 - p)))
    const q = line.getPointAtLength(len * p)
    head.setAttribute('transform', `translate(${q.x} ${q.y})`)
    stops.forEach((s, i) => s.classList.toggle('on', p >= at[i] - .004))
  }
  const target = () => {
    if (calm()) return 1
    return lengthAt(innerHeight * tip - el.getBoundingClientRect().top)
  }
  const f = follow(target, draw, layout)
  f.start(el)
  return () => { f.stop(); svg.remove(); top.remove() }
}
