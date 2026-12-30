/**
 * The 3D stage: one fixed canvas holding the Gami card, the wallet phone and the GAMI coin.
 * Each .chap in the story is a station with a pose; scrolling moves the objects between poses.
 * Loaded on demand from Story.tsx, so three.js never reaches the other pages.
 */
import * as T from 'three';
import { GAMI_MARK } from './scroll';

export type Station = 'hero' | 'home' | 'wallet' | 'convert' | 'rate' | 'two' | 'live';
/** x, y as a share of half the view; z in scene units; three angles in radians; size. */
type Pose = [number, number, number, number, number, number, number];
type Stations = Record<Station, { card: Pose; phone: Pose; coin: Pose }>;

/** Words below the object instead of beside it. Keep in step with the media query in story.css. */
const STACKED = '(max-width:639px),(max-width:900px) and (max-aspect-ratio:1/1)';

/** Starts the stage inside `host`. Throws when WebGL is not available; returns a cleanup function.
 * Calls `onFail` when a wallet screen does not load. */
export function startStage(host: HTMLElement, chaps: HTMLElement[], hub: HTMLElement, onFail: () => void) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = document.createElement('canvas')
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  host.append(canvas)
  gl.outputEncoding = T.sRGBEncoding
  gl.toneMapping = T.ACESFilmicToneMapping
  gl.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 60)
  cam.position.z = 14

  // studio light: a dark room with softboxes, baked to an environment map
  const room = new T.Scene()
  room.add(new T.Mesh(new T.BoxGeometry(30, 30, 30), new T.MeshBasicMaterial({ color: 0x1b1626, side: T.BackSide })))
  const soft = (c: string, k: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m)
  }
  soft('#ffffff', 9, 9, 3, -5, 10, 5); soft('#ffffff', 5, 2, 12, 11, 1, 4)
  soft('#9c6cff', 7, 5, 10, -12, -1, 1); soft('#ff3d8b', 4, 10, 2, 3, -11, 4); soft('#ffffff', 2, 3, 12, 5, 3, 13)
  scene.environment = new T.PMREMGenerator(gl).fromScene(room, .03).texture
  const key = new T.DirectionalLight('#ffffff', 1.1); key.position.set(7, 8, 5); scene.add(key)

  const mat = (color: string, metalness: number, roughness: number, more: T.MeshPhysicalMaterialParameters = {}) => new T.MeshPhysicalMaterial({ color, metalness, roughness, ...more })
  const round = (w: number, h: number, r: number) => {
    const s = new T.Shape(), x = w / 2, y = h / 2
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
    s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false)
    s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
    s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
    return s
  }
  const slab = (shape: T.Shape, depth: number, bevel: number, m: T.Material) => {
    const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 40 })
    g.translate(0, 0, -depth / 2)
    return new T.Mesh(g, m)
  }
  const face = <M extends T.Material>(w: number, h: number, r: number, m: M) => {          // flat rounded panel with 0..1 texture coordinates
    const g = new T.ShapeGeometry(round(w, h, r), 24), p = g.getAttribute('position') as T.BufferAttribute, uv = g.getAttribute('uv') as T.BufferAttribute
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5)
    return new T.Mesh(g, m)
  }
  const markShape = (k: number) => {                // the Gami mark as a solid shape
    const s = new T.Shape(), f = (x: number, y: number): [number, number] => [(x - 50) * k, (48.8 - y) * k]
    const L = (x: number, y: number) => s.lineTo(...f(x, y)), Q = (a: number, b: number, x: number, y: number) => s.quadraticCurveTo(...f(a, b), ...f(x, y))
    s.moveTo(...f(52.63, 14.69)); Q(50, 13.1, 47.37, 14.69); L(22.27, 29.47); Q(19.72, 31, 19.72, 33.93); L(19.72, 63.67)
    Q(19.72, 66.6, 22.27, 68.14); L(47.37, 82.92); Q(50, 84.5, 52.63, 82.92); L(77.73, 68.14); Q(80.28, 66.6, 80.28, 63.67)
    for (const q of [[80.28, 40.83], [50, 40.83], [43.54, 51.83], [68.75, 51.83], [68.75, 59.85], [50, 70.89], [31.25, 59.85], [31.25, 37.76], [50, 26.72], [68.75, 37.76], [80.28, 30.97]]) L(q[0], q[1])
    return s
  }
  const paint = (w: number, h: number, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    fn(c.getContext('2d')!, w, h)
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8
    return t
  }
  const mark = new Path2D(GAMI_MARK)

  /* card */
  const CW = 4.28, CH = 2.7
  const card = new T.Group()
  card.add(slab(round(CW, CH, .17), .05, .025, mat('#7a4bff', .85, .25)))
  const art = (back: boolean) => paint(2048, 1292, (g, w, h) => {
    g.fillStyle = '#0b0a10'; g.fillRect(0, 0, w, h)
    g.save(); g.translate(back ? w * .5 : w * .82, h * .5); g.scale(back ? 21 : 24, back ? 21 : 24); g.translate(-50, -48.8)
    g.fillStyle = '#6e3cfb'; g.fill(mark); g.restore()
    if (back) { g.fillStyle = '#000'; g.fillRect(0, h * .1, w, h * .17); return }
    g.fillStyle = '#fff'; g.font = '700 150px "Space Grotesk",sans-serif'; g.fillText('GAMI', 120, 236)
    g.font = '700 74px "Space Grotesk",sans-serif'; g.fillText('Player One', 120, h - 262)
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(120, h - 178, 740, 40)
    g.fillStyle = '#ffeb55'; g.font = '700 74px "Space Grotesk",sans-serif'; g.textAlign = 'right'; g.fillText('Level 2', 860, h - 262)
  })
  const gloss = { clearcoat: 1, clearcoatRoughness: .12 }, ink = { ...gloss, clearcoat: .8, envMapIntensity: .32, toneMapped: false }
  const front = face(CW - .05, CH - .05, .15, mat('#ffffff', 0, .55, { map: art(false), ...ink, emissive: '#ffffff', emissiveIntensity: .5 })); front.position.z = .052
  const rear = face(CW - .05, CH - .05, .15, mat('#ffffff', 0, .55, { map: art(true), ...ink })); rear.position.z = -.052; rear.rotation.y = Math.PI
  const px = (v: number) => (v / 2048 - .5) * (CW - .05), py = (v: number) => (.5 - v / 1292) * (CH - .05)
  const bar = new T.Mesh(new T.PlaneGeometry(1, 40 / 1292 * (CH - .05)).translate(.5, 0, 0), new T.MeshBasicMaterial({ color: '#ffeb55', toneMapped: false }))
  bar.position.set(px(120), py(1292 - 158), .056)
  const chip = slab(round(.56, .42, .07), .012, .008, mat('#ffd97a', 1, .28)); chip.position.set(px(258), py(520), .056)
  const cut = mat('#8a6a22', 1, .5)
  for (const [w, h, x, y] of [[.56, .012, 0, .07], [.56, .012, 0, -.07], [.012, .42, -.11, 0], [.012, .42, .11, 0]]) {
    const l = new T.Mesh(new T.PlaneGeometry(w, h), cut); l.position.set(x, y, .0155); chip.add(l)
  }
  card.add(front, rear, bar, chip)

  front.material.emissiveMap = front.material.map

  /* wallet phone */
  const PH = 5.3, PW = PH * 780 / 1688 + .16
  const phone = new T.Group()
  phone.add(slab(round(PW, PH + .16, .38), .26, .07, mat('#6e3cfb', .75, .3)))
  const glass = face(PW - .05, PH + .11, .36, mat('#050507', .2, .15)); glass.position.z = .204
  phone.add(glass)
  const load = new T.TextureLoader()
  const screens = ['/story/home.png', '/story/wallet.png', '/story/convert.png'].map((src, i) => {
    const t = load.load(src, () => kick(), undefined, onFail); t.encoding = T.sRGBEncoding; t.anisotropy = 8
    const m = face(PW - .18, PH - .02, .3, new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, opacity: i ? 0 : 1 }))
    m.position.z = .206 + i * .003; phone.add(m); return m
  })

  /* coin */
  const coin = new T.Group(), disc = new T.Shape(); disc.absarc(0, 0, 1.62, 0, Math.PI * 2, false)
  const violet = mat('#6e3cfb', .75, .3, { ...gloss, envMapIntensity: .6, emissive: '#6e3cfb', emissiveIntensity: .3 })
  const bright = mat('#ffffff', .3, .3, { ...gloss, envMapIntensity: .7, emissive: '#ffffff', emissiveIntensity: .22 })
  coin.add(slab(disc, .2, .07, violet))
  for (const s of [1, -1]) {
    const g = new T.Group(); g.rotation.y = s < 0 ? Math.PI : 0
    const rim = new T.Mesh(new T.TorusGeometry(1.44, .055, 16, 90), bright); rim.position.z = .17
    const m = slab(markShape(.0315), .07, .02, bright); m.position.z = .2
    g.add(rim, m); coin.add(g)
  }
  for (let i = 0; i < 72; i++) {            // milled edge
    const a = i / 72 * Math.PI * 2, n = new T.Mesh(new T.BoxGeometry(.03, .05, .2), bright)
    n.position.set(Math.cos(a) * 1.625, Math.sin(a) * 1.625, 0); n.rotation.z = a; coin.add(n)
  }
  scene.add(card, phone, coin)

  /* poses: x,y as a share of half the view; z in scene units; angles in turns of a radian; s = size */
  const away = (x: number, y: number, ry = 0): Pose => [x, y, 0, 0, ry, 0, .8]
  const WIDE: Stations = {
    hero:   { card: [.44, -.02, 0, -.28, -.5, .2, 1.27],   phone: away(.5, -2.4, -.8), coin: away(.6, -4) },
    home:   { card: [.27, .3, -1.6, -.1, -.45, .32, .92], phone: [.5, -.02, 0, .04, -.42, .04, .98], coin: away(.6, -3.4) },
    wallet: { card: [.62, -.38, 1.4, -.35, -.5, -.16, .7], phone: [.46, 0, 0, .02, .34, -.03, .98], coin: away(.6, -2.8) },
    convert:{ card: [.5, 2.3, -.5, -.1, -.3, 1.2, .8],    phone: [.5, -.02, .2, .03, -.3, .03, .98], coin: away(.5, -2.2) },
    rate:   { card: away(.5, 2.6), phone: away(.5, 2.4, .8), coin: [.48, .02, 0, .16, -.5, .1, 1.12] },
    two:    { card: away(.5, 2.6), phone: away(.5, 2.6, .8), coin: [.5, 0, .4, .1, Math.PI * 2 - 1.05, -.18, 1.16] },
    live:   { card: away(.5, 2.6), phone: away(.5, 2.6, .8), coin: [.6, -.1, .8, .34, Math.PI * 2 + .5, .2, 1.36] }
  }
  // phones: object on top, words below
  const TALL: Stations = {
    hero:   { card: [.12, .42, 0, -.25, -.45, .22, .8],   phone: away(.2, -2.6, -.8), coin: away(.2, -4) },
    home:   { card: [-.3, .62, -1.4, -.1, -.4, .3, .55],  phone: [.14, .32, 0, .03, -.36, .04, .68], coin: away(0, -3.4) },
    wallet: { card: [.4, .16, 1.2, -.3, -.5, -.16, .4],   phone: [-.06, .32, 0, .02, .3, -.03, .68], coin: away(0, -2.8) },
    convert:{ card: [0, 2.4, 0, 0, 0, 1, .6],             phone: [.06, .32, 0, .03, -.24, .03, .68], coin: away(0, -2.2) },
    rate:   { card: away(0, 2.6), phone: away(0, 2.4, .8), coin: [.1, .44, 0, .16, -.45, .1, .74] },
    two:    { card: away(0, 2.6), phone: away(0, 2.6, .8), coin: [-.06, .42, 0, .1, Math.PI * 2 - .9, -.18, .74] },
    live:   { card: away(0, 2.6), phone: away(0, 2.6, .8), coin: [.16, .42, 0, .34, Math.PI * 2 + .45, .2, .84] }
  }
  let dead = false
  let vw = 1, vh = 1, tall = false, marks: number[] = [], halfW = 1, halfH = 1, y: number | null = null, raf = 0, mx = 0, my = 0, tx = 0, ty = 0
  const ease = (t: number) => t * t * (3 - 2 * t)
  function size() {
    vw = canvas.clientWidth; vh = canvas.clientHeight
    gl.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix()
    halfH = Math.tan(14 * Math.PI / 180) * 14; halfW = halfH * cam.aspect
    tall = matchMedia(STACKED).matches
    marks = chaps.map(c => { const b = c.getBoundingClientRect(); return b.top + scrollY + b.height / 2 - vh / 2 })
    kick()
  }
  function frame() {
    raf = 0
    const to = scrollY, k = calm.matches ? 1 : .18
    y = y === null ? to : Math.abs(to - y) < .3 ? to : y + (to - y) * k
    tx += (mx - tx) * .08; ty += (my - ty) * .08
    let i = 0
    while (i < marks.length - 2 && y > marks[i + 1]) i++
    const raw = Math.min(1, Math.max(0, (y - marks[i]) / (marks[i + 1] - marks[i])))
    const t = ease(Math.min(1, Math.max(0, (raw - .1) / .8)))
    const set = tall ? TALL : WIDE, a = set[chaps[i].dataset.pose as Station], b = set[chaps[i + 1].dataset.pose as Station]
    const fit = tall ? Math.min(1, halfW / 1.75) : Math.min(1, halfW / 5.2)
    for (const [name, o] of [['card', card], ['phone', phone], ['coin', coin]] as const) {
      const v = a[name].map((n, j) => n + (b[name][j] - n) * t)
      o.position.set(v[0] * halfW, v[1] * halfH, v[2])
      o.rotation.set(v[3] + ty * .12, v[4] + tx * .22, v[5])
      o.scale.setScalar(v[6] * fit)
      o.visible = Math.abs(v[1]) < 2.2
    }
    const f = i + t                                        // which wallet screen is showing
    screens[1].material.opacity = Math.min(1, Math.max(0, (f - 1.35) * 3.3))
    screens[2].material.opacity = Math.min(1, Math.max(0, (f - 2.35) * 3.3))
    const fill = Math.min(1, .3 + Math.max(0, y) / Math.max(1, marks[1]) * .533)   // 1,250 of 1,500 XP
    bar.scale.x = Math.min(.833, fill) * 740 / 2048 * (CW - .05)
    // The hub hides the stage while it fills the screen, and everything after the last station covers it for good.
    const lim = hub.getBoundingClientRect(), gone = chaps[chaps.length - 1].getBoundingClientRect().bottom <= 0
    canvas.style.visibility = gone ? 'hidden' : 'visible'
    if (!gone && !(lim.top <= 0 && lim.bottom >= vh)) gl.render(scene, cam)
    if (y !== to || Math.abs(mx - tx) + Math.abs(my - ty) > .004) kick()
  }
  function kick() { if (!raf && !dead) raf = requestAnimationFrame(frame) }
  addEventListener('scroll', kick, { passive: true })
  const onMove = (e: PointerEvent) => {
    if (calm.matches || e.pointerType === 'touch') return
    mx = e.clientX / vw * 2 - 1; my = e.clientY / vh * 2 - 1; kick()
  }
  addEventListener('pointermove', onMove)
  const stageWatch = new ResizeObserver(size)
  stageWatch.observe(canvas); stageWatch.observe(document.body)
  document.fonts.load('700 150px "Space Grotesk"').then(() => { if (dead) return; front.material.map = front.material.emissiveMap = art(false); front.material.needsUpdate = true; kick() }).catch(() => {})

  return () => {
    dead = true
    cancelAnimationFrame(raf)
    removeEventListener('scroll', kick)
    removeEventListener('pointermove', onMove)
    stageWatch.disconnect()
    gl.dispose()
    gl.forceContextLoss()
    canvas.remove()
  }
}
