// Shapes shared by every floor. Merging many boxes into one shape keeps the page fast:
// the graphics card draws one thing per floor instead of forty.
import { BoxGeometry, Color, ConeGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Euler, Matrix4, PlaneGeometry, Quaternion, TubeGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Box = [w: number, h: number, d: number, x: number, y: number, z: number]

// Lays textures on by real size, so a plank is the same width on a big wall and a small one.
function worldUV(shape: BufferGeometry) {
  const p = shape.attributes.position, n = shape.attributes.normal, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const top = Math.abs(n.getY(i)) > 0.5, side = Math.abs(n.getX(i)) > 0.5
    uv[i * 2] = side ? p.getZ(i) : p.getX(i)
    uv[i * 2 + 1] = top ? p.getZ(i) : p.getY(i)
  }
  shape.setAttribute('uv', new BufferAttribute(uv, 2))
  return shape
}

export const build = (boxes: Box[]): BufferGeometry =>
  worldUV(mergeGeometries(boxes.map(([w, h, d, x, y, z]) => new BoxGeometry(w, h, d).translate(x, y, z))))

// Same "random" numbers every time, so the scene never changes between visits.
export const noise = (n: number) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5; return s - Math.floor(s) }

const steps = (n: number, span: number) => Array.from({ length: n }, (_, i) => -span / 2 + (span * i) / (n - 1))

const BALCONIES = [-2.15, 2.15]

// Concrete: floor slab plus the balcony slabs
export const slabShape = build([
  [7.2, 0.12, 4.8, 0, 0, 0],
  ...BALCONIES.flatMap((x): Box[] => [[2.3, 0.1, 0.9, x, 0, 2.75], [2.3, 0.1, 0.9, x, 0, -2.75]]),
])

// Dark metal: slim window frames (these slide down when a floor opens), then the balcony handrails (these stay)
export const frameShape = build([
  ...steps(13, 6.5).flatMap((x): Box[] => [[0.018, 0.7, 0.035, x, 0.35, 2.12], [0.018, 0.7, 0.035, x, 0.35, -2.12]]),
  ...[2.12, -2.12].flatMap((z): Box[] => [[6.5, 0.018, 0.035, 0, 0.69, z], [6.5, 0.018, 0.035, 0, 0.012, z]]),
])
export const railMetal = build(BALCONIES.flatMap((x) => [3.16, -3.16].flatMap((z): Box[] => [
  [2.28, 0.016, 0.026, x, 0.33, z],
  ...steps(5, 2.24).map((dx): Box => [0.012, 0.28, 0.014, x + dx, 0.19, z]),
  [0.022, 0.016, 1.0, x - 1.12, 0.33, z * 0.842], [0.022, 0.016, 1.0, x + 1.12, 0.33, z * 0.842],
])))

// A thin bright line around a floor when the mouse is over it
export const edgeShape = build([0, 0.8].flatMap((y): Box[] => [
  [7.24, 0.03, 0.02, 0, y, 2.41], [7.24, 0.03, 0.02, 0, y, -2.41], [0.02, 0.03, 4.84, 3.61, y, 0], [0.02, 0.03, 4.84, -3.61, y, 0],
  ...BALCONIES.flatMap((x): Box[] => [[2.34, 0.03, 0.02, x, y, 3.21], [2.34, 0.03, 0.02, x, y, -3.21]]),
]))

// Window glass and balcony glass
export const glassShape = build([[6.5, 0.7, 0.02, 0, 0.35, 2.1], [6.5, 0.7, 0.02, 0, 0.35, -2.1], [0.02, 0.7, 4.2, 3.25, 0.35, 0], [0.02, 0.7, 4.2, -3.25, 0.35, 0]])
export const railShape = build(
  BALCONIES.flatMap((x) => [1, -1].flatMap((s): Box[] => [
    [2.24, 0.24, 0.012, x, 0.18, 3.16 * s], [0.012, 0.24, 0.95, x - 1.12, 0.18, 2.66 * s], [0.012, 0.24, 0.95, x + 1.12, 0.18, 2.66 * s],
  ])),
)

// Four different looks for a floor: what you glimpse behind the glass, and which curtains are drawn.
// Each look has two groups of rooms, so half a floor can switch its lights on before the other half.
const ROOMS = [-2.55, -1.2, 1.2, 2.55].flatMap((x) => [1, -1].map((z) => [x, z]))
export const roomLooks = [0, 1, 2, 3].map((look) => {
  const sets: BufferGeometry[][] = [[], []]
  ROOMS.forEach(([x, z], i) => {
    const card = new PlaneGeometry(1.32, 0.66), uv = card.attributes.uv, tile = Math.floor(noise(look * 31 + i * 7.3) * 4)
    for (let v = 0; v < 4; v++) uv.setX(v, (tile + 0.01 + uv.getX(v) * 0.98) / 4)
    sets[(i >> 1) % 2].push(card.rotateY(z < 0 ? Math.PI : 0).translate(x, 0.33, z * 0.95))
  })
  const curtains: Box[] = []
  steps(12, 5.96).forEach((x, i) => [1, -1].forEach((z) => { if (noise(look * 17 + i * 3.1 + z) < 0.22) curtains.push([0.3, 0.64, 0.02, x, 0.33, z * 2.04]) }))
  return { rooms: sets.map((c) => mergeGeometries(c)), curtains: build(curtains) }
})

export const oakShape = build([[6.4, 0.03, 4.1, 0, 0.065, 0], ...BALCONIES.flatMap((x): Box[] => [[2.2, 0.015, 0.85, x, 0.055, 2.72], [2.2, 0.015, 0.85, x, 0.055, -2.72]])])

// Warm wooden fins on the two side walls
export const finShape = build(
  steps(17, 4.5).flatMap((z): Box[] => [[0.16, 0.7, 0.05, 3.48, 0.35, z], [0.16, 0.7, 0.05, -3.48, 0.35, z]]),
)

/* ---------- Inside a floor: 3 BHK on the left, 2 BHK on the right, lifts in the middle ---------- */

const T = 0.045, H = 0.5
const alongX = (z: number, ...cuts: number[]): Box[] => cuts.flatMap((x, i): Box[] => (i % 2 ? [[Math.abs(x - cuts[i - 1]) + T, H, T, (x + cuts[i - 1]) / 2, 0.08 + H / 2, z]] : []))
const alongZ = (x: number, ...cuts: number[]): Box[] => cuts.flatMap((z, i): Box[] => (i % 2 ? [[T, H, Math.abs(z - cuts[i - 1]), x, 0.08 + H / 2, (z + cuts[i - 1]) / 2]] : []))
const mirror = (boxes: Box[]): Box[] => boxes.map(([w, h, d, x, y, z]) => [w, h, d, -x, y, z])

// Numbers come in start, end pairs. The gaps between pairs are doorways.
const homeWalls: Box[] = [
  ...alongZ(-0.55, -2.1, 0.42, 0.68, 2.1), // wall beside the lifts, with the front door
  ...alongX(-0.35, -3.2, -2.22, -1.98, -1.78, -1.54, -0.55), // bedrooms behind, living room in front
  ...alongZ(-1.9, -2.08, -0.35),
  ...alongX(-0.9, -3.2, -2.77, -2.55, -2.4), ...alongZ(-2.4, -0.9, -0.35), // bathroom 1
  ...alongX(-0.9, -1.2, -1.14, -0.92, -0.55), ...alongZ(-1.2, -0.9, -0.35), // bathroom 2
]
export const wallShape = build([
  ...homeWalls, ...mirror(homeWalls),
  ...alongZ(-1.7, 0.85, 1.0, 1.22, 2.08), ...alongX(0.85, -1.7, -0.55), // third bedroom
  ...alongZ(1.7, 1.15, 1.75), // TV wall
  ...alongX(0.8, -0.55, 0.55), ...alongX(-0.8, -0.55, 0.55),
])
const homeDoors: Box[] = [
  [0.24, 0.42, 0.02, -0.68, 0.29, 0.43], [0.02, 0.42, 0.23, -2.21, 0.29, -0.47], [0.02, 0.42, 0.23, -1.77, 0.29, -0.47], [0.02, 0.42, 0.2, -2.76, 0.29, -0.79], [0.02, 0.42, 0.2, -1.13, 0.29, -0.79],
]
export const doorShape = build([...homeDoors, ...mirror(homeDoors), [0.2, 0.42, 0.02, -1.58, 0.29, 1.01], [0.2, 0.42, 0.03, -0.25, 0.29, -0.76], [0.2, 0.42, 0.03, 0.05, 0.29, -0.76]])
const homeBaths: Box[] = [[0.78, 0.01, 0.53, -2.8, 0.085, -0.62], [0.63, 0.01, 0.53, -0.87, 0.085, -0.62]]
export const bathShape = build([...homeBaths, ...mirror(homeBaths)])
export const tvShape = build([[0.02, 0.2, 0.36, -1.735, 0.42, 1.45], [0.02, 0.2, 0.36, 1.735, 0.42, 1.45]])

/* ---------- Plants ---------- */

// Many leaf pictures scattered over a ball. Normals point outward so it shades like a round bush.
export function leafBall(count: number, radius: [number, number, number], size: number, seed: number) {
  const parts = Array.from({ length: count }, (_, i) => {
    const u = noise(seed + i) * 2 - 1, a = noise(seed + i + 500) * 6.283, r = 0.55 + 0.45 * noise(seed + i + 900), k = Math.sqrt(1 - u * u)
    const out = new Vector3(k * Math.cos(a), u, k * Math.sin(a))
    const face = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), out).multiply(new Quaternion().setFromEuler(new Euler((noise(seed + i + 60) - 0.5) * 1.4, (noise(seed + i + 70) - 0.5) * 1.4, a * 3)))
    const s = size * (0.75 + noise(seed + i + 40) * 0.5)
    const quad = new PlaneGeometry(s, s).applyMatrix4(new Matrix4().compose(new Vector3(out.x * radius[0] * r, out.y * radius[1] * r, out.z * radius[2] * r), face, new Vector3(1, 1, 1)))
    const n = quad.attributes.normal
    for (let v = 0; v < 4; v++) n.setXYZ(v, out.x, Math.max(out.y, -0.2) + 0.35, out.z)
    return quad
  })
  return mergeGeometries(parts)
}

export const treeLeaves = leafBall(130, [0.85, 0.75, 0.85], 0.62, 11).translate(0, 1.75, 0)
export const treeTrunk = mergeGeometries([
  new CylinderGeometry(0.05, 0.09, 1.4, 7).translate(0, 0.7, 0),
  new CylinderGeometry(0.02, 0.045, 0.8, 5).rotateZ(0.6).translate(-0.2, 1.5, 0),
  new CylinderGeometry(0.02, 0.045, 0.8, 5).rotateZ(-0.6).rotateY(1).translate(0.16, 1.5, 0.1),
])
export const bush = leafBall(26, [0.26, 0.2, 0.26], 0.3, 77).translate(0, 0.18, 0)

const palmTop = new Vector3(0.35, 2.7, 0.1)
export const palmTrunk = new TubeGeometry(new CatmullRomCurve3([new Vector3(), new Vector3(0.05, 1, 0), new Vector3(0.16, 1.9, 0.03), palmTop]), 12, 0.06, 7)
export const palmLeaves = mergeGeometries(
  Array.from({ length: 17 }, (_, i) => {
    const frond = new PlaneGeometry(1.5, 0.5, 8, 2).rotateX(-Math.PI / 2).translate(0.75, 0, 0)
    const p = frond.attributes.position, droop = 0.3 + noise(i + 4) * 0.45, rise = 0.15 + noise(i + 8) * 0.75
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v)
      p.setY(v, x * rise - x * x * (droop + rise * 0.35) - Math.abs(p.getZ(v)) * 0.35)
    }
    frond.computeVertexNormals()
    return frond.rotateY((i / 17) * 6.283 + noise(i) * 0.3).translate(palmTop.x, palmTop.y, palmTop.z)
  }),
)

/* ---------- Street life ---------- */

const wheel = (x: number, z: number) => new CylinderGeometry(0.1, 0.1, 0.07, 14).rotateX(Math.PI / 2).translate(x, 0.1, z).toNonIndexed()
export const carBody = mergeGeometries([new RoundedBoxGeometry(1.08, 0.2, 0.46, 3, 0.07).translate(0, 0.2, 0), new RoundedBoxGeometry(0.54, 0.06, 0.38, 2, 0.03).translate(-0.06, 0.42, 0)].map((g) => g.index ? g.toNonIndexed() : g))
export const carDark = mergeGeometries([(() => { const g = new RoundedBoxGeometry(0.66, 0.2, 0.41, 3, 0.07).translate(-0.06, 0.34, 0); return g.index ? g.toNonIndexed() : g })(), wheel(0.33, 0.2), wheel(-0.33, 0.2), wheel(0.33, -0.2), wheel(-0.33, -0.2)])
export const carLamps = mergeGeometries([-0.15, 0.15].map((z) => new BoxGeometry(0.02, 0.04, 0.09).translate(0.54, 0.22, z)))
export const carTails = mergeGeometries([-0.15, 0.15].map((z) => new BoxGeometry(0.02, 0.04, 0.09).translate(-0.54, 0.23, z)))

// A seagull: a thin body and two bent wings. The wings flap in materials.ts.
export const birdShape = (() => {
  const g = new BufferGeometry(), p: number[] = []
  const tri = (...v: number[]) => p.push(...v)
  for (const s of [1, -1]) {
    tri(0, 0, 0.06, s * 0.2, 0, 0.08, 0, 0, -0.06); tri(s * 0.2, 0, 0.08, s * 0.2, 0, -0.03, 0, 0, -0.06)
    tri(s * 0.2, 0, 0.08, s * 0.44, 0, -0.06, s * 0.2, 0, -0.03)
    tri(0, 0.025, 0, s * 0.03, 0, 0, 0, 0, 0.17); tri(0, 0.025, 0, 0, 0, -0.16, s * 0.03, 0, 0)
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.computeVertexNormals()
  return g
})()

export const hullShape = (() => {
  const g = new BoxGeometry(0.7, 0.35, 2.4, 1, 1, 6), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = z > 0 ? 1 - (z / 1.25) ** 2 : 1 - (z / 3) ** 2; p.setX(i, p.getX(i) * Math.max(k, 0.03) * (p.getY(i) < 0 ? 0.6 : 1)) }
  g.computeVertexNormals()
  return g
})()
export const sailShape = (() => {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0.4, 0.15, 0, 3.2, 0.15, 0.16, 0.45, -1.1, 0, 0.4, 0.25, 0, 2.7, 0.2, 0.1, 0.4, 1.1]), 3))
  g.computeVertexNormals()
  return g
})()

// Sun loungers and parasols beside the pool
const LOUNGERS = [-5.8, -5.1, -3.95, -3.25, -2.1, -1.4]
export const loungerWood = mergeGeometries(LOUNGERS.flatMap((x) => [new BoxGeometry(0.2, 0.025, 0.48).translate(x, 0.2, 9.42), ...[-0.08, 0.08].flatMap((dx) => [-0.2, 0.2].map((dz) => new BoxGeometry(0.02, 0.07, 0.02).translate(x + dx, 0.16, 9.42 + dz)))]))
export const loungerSoft = mergeGeometries(LOUNGERS.flatMap((x) => [new BoxGeometry(0.18, 0.03, 0.32).translate(x, 0.225, 9.34), new BoxGeometry(0.18, 0.03, 0.2).rotateX(-0.75).translate(x, 0.28, 9.57)]))
const SHADES = [-5.45, -3.6, -1.75]
export const shadeTop = mergeGeometries(SHADES.map((x) => new ConeGeometry(0.46, 0.18, 8, 1).translate(x, 0.82, 9.5)))
export const shadePole = mergeGeometries(SHADES.map((x) => new CylinderGeometry(0.012, 0.012, 0.8, 6).translate(x, 0.5, 9.5)))

/* ---------- Neighbourhood ---------- */

// A grid of city blocks. Each gets a pavement, then a building in one of two styles, or a little park.
const WALLS = ['#ffffff', '#f0ddc6', '#dfe6e8', '#e8c9b2', '#f6ecd8', '#cfd5d2']
const styles: Box[][] = [[], []], tints: string[][] = [[], []], caps: Box[] = [], pads: Box[] = [], lawns: Box[] = []
export const cityTrees: [number, number][] = []
for (let i = -2; i < 10; i++) for (let j = -10; j < 10; j++) {
  const x = i * 6.4 + 3.2, z = j * 6.4 + 3.2, k = i * 40 + j
  if (i === 2 || (Math.abs(x) < 18.5 && Math.abs(z) < 18.5)) continue // roads, and our own plot
  if (z > 17 && z < 40 && x > -10 && x < 40) continue // a park, so the camera has a clear view
  const park = noise(k + 90) < 0.14
  ;(park ? lawns : pads).push([5.2, 0.07, 5.2, x, 0.035, z])
  if (Math.abs(x) < 46 && Math.abs(z) < 46) for (const [a, b] of park ? [[-1.6, -1.2], [1.4, 1.5], [-1.2, 1.7], [1.7, -1.4], [0.1, 0]] : [[-2.3, 2.4], [2.4, -2.2]]) cityTrees.push([x + a, z + b])
  if (park) continue
  const w = 3 + noise(k) * 1.1, d = 3 + noise(k + 9) * 1.1, h = 1.6 + noise(k + 19) ** 2.4 * 9, style = noise(k + 29) < 0.55 ? 0 : 1, tint = WALLS[Math.floor(noise(k + 39) * 6)]
  const add = (box: Box) => { styles[style].push(box); tints[style].push(tint); caps.push([box[0] + 0.1, 0.16, box[2] + 0.1, box[3], box[4] + box[1] / 2 + 0.06, box[5]]) }
  if (h > 4) { add([w + 0.5, h * 0.3, d + 0.5, x, h * 0.15, z]); add([w * 0.8, h * 0.8, d * 0.8, x, h * 0.6, z]) } else add([w, h, d, x, h / 2, z])
  caps.push([0.8, 0.5, 0.7, x + (noise(k + 3) - 0.5) * 1.2, h + 0.3, z + (noise(k + 5) - 0.5) * 1.2])
}
const paint = (shape: BufferGeometry, colors: string[]) => {
  const c = new Float32Array(shape.attributes.position.count * 3)
  colors.forEach((hex, b) => { const k = new Color(hex); for (let v = 0; v < 24; v++) k.toArray(c, (b * 24 + v) * 3) })
  return shape.setAttribute('color', new BufferAttribute(c, 3))
}
export const cityShapes = styles.map((boxes, i) => paint(build(boxes), tints[i]))
export const cityCaps = build(caps)
export const cityPads = build(pads)
export const cityLawns = build(lawns)
