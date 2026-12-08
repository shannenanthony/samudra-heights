import { useFrame } from '@react-three/fiber'
import { Instance, Instances } from '@react-three/drei'
import { FLOOR_COUNT, floorY } from './data'
import { build, bush, cityCaps, cityLawns, cityPads, cityShapes, cityTrees, loungerSoft, loungerWood, noise, palmLeaves, palmTrunk, shadePole, shadeTop, treeLeaves, treeTrunk, type Box } from './geometry'
import type { Mats } from './materials'
import { useLift } from './useFloor'
import { calm } from './motion'

type Spot = { x: number; z: number; s: number; r: number; y?: number }
const spot = (x: number, z: number, i: number, s = 1): Spot => ({ x, z, s: s * (0.8 + noise(i + 5) * 0.45), r: noise(i) * 6.28 })
const line = (n: number, f: (t: number, i: number) => Spot) => Array.from({ length: n }, (_, i) => f(i / (n - 1), i))

const TREES: Spot[] = [
  ...line(7, (t, i) => spot(-11 + t * 22, -11 + noise(i) * 1.5, i)),
  ...line(6, (t, i) => spot(10.6 + noise(i + 3), -7 + t * 17, i + 20)),
  ...line(5, (t, i) => spot(-11.2, -7 + t * 9, i + 40)),
  ...line(22, (t, i) => spot(17.6, -34 + t * 68, i + 60, 0.8)),
  ...line(12, (t, i) => spot(-16 + t * 60, -17.6, i + 90, 0.8)),
  ...line(34, (_, i) => spot(-8 + noise(i + 400) * 44, 18 + noise(i + 450) * 20, i + 400, 1.1)).filter((p) => !(p.x > 11 && p.x < 23 && p.z > 18)),
]
const PALMS: Spot[] = [
  ...line(4, (t, i) => spot(-8.6 + t * 8, 11.2, i + 7, 0.75)), ...line(3, (t, i) => spot(-9, 4.8 + t * 4, i + 17, 0.8)),
  spot(6.6, 11.6, 35, 0.7),
  ...line(22, (t, i) => spot(-17.9, -44 + t * 88, i + 120, 0.95)),
]
const BUSHES: Spot[] = [
  ...line(26, (t, i) => spot(2.35, 5.8 + t * 6.6, i, 1)), ...line(26, (t, i) => spot(5.65, 5.8 + t * 6.6, i + 9, 1)),
  ...line(60, (t, i) => spot(-12.6 + t * 25, 12.7, i + 200, 1.3)).filter((b) => Math.abs(b.x - 4) > 1.8),
  ...line(40, (t, i) => spot(-6.3 + t * 12.6, -4.2, i + 300, 1.1)),
  ...line(16, (t, i) => spot(-6.2, -4 + t * 7, i + 350, 1.1)),
]
const CITY_TREES: Spot[] = cityTrees.map(([x, z], i) => spot(x, z, i + 700, 0.62))

// A flat box with a rectangular hole cut in it, so the pool can sink into the ground.
const POOL = { x: -3.6, z: 7.6, w: 5.4, d: 2.6, deep: 0.42 }
function around(w: number, h: number, d: number, x: number, y: number, z: number): Box[] {
  const l = POOL.x - POOL.w / 2, r = POOL.x + POOL.w / 2, n = POOL.z - POOL.d / 2, f = POOL.z + POOL.d / 2
  const L = x - w / 2, R = x + w / 2, N = z - d / 2, F = z + d / 2
  return [[l - L, h, d, (l + L) / 2, y, z], [R - r, h, d, (r + R) / 2, y, z], [POOL.w, h, n - N, POOL.x, y, (n + N) / 2], [POOL.w, h, F - f, POOL.x, y, (f + F) / 2]]
}
const wall = 0.06, mid = 0.13 - POOL.deep / 2
const poolShape = build([
  [POOL.w, 0.02, POOL.d, POOL.x, 0.13 - POOL.deep, POOL.z],
  [POOL.w, POOL.deep, wall, POOL.x, mid, POOL.z - POOL.d / 2], [POOL.w, POOL.deep, wall, POOL.x, mid, POOL.z + POOL.d / 2],
  [wall, POOL.deep, POOL.d, POOL.x - POOL.w / 2, mid, POOL.z], [wall, POOL.deep, POOL.d, POOL.x + POOL.w / 2, mid, POOL.z],
  ...[0, 1, 2].map((i): Box => [0.22, POOL.deep - 0.1 - i * 0.1, 1, POOL.x + POOL.w / 2 - 0.11 - i * 0.22, 0.13 - POOL.deep + (POOL.deep - 0.1 - i * 0.1) / 2, POOL.z]), // steps
])
const poolTop = build([[POOL.w, 0.004, POOL.d, POOL.x, 0.1, POOL.z]])

const flat = { ground: build(around(640, 0.02, 640, 0, -0.01, 0)), plot: build([...around(26, 0.06, 26, 0, 0.03, 0), [48, 0.06, 23, 13.5, 0.02, 28]]), plaza: build([[12.4, 0.06, 9, 0, 0.06, 1], [2.6, 0.06, 9, 4, 0.06, 9.3], [4, 0.06, 3.4, 8.2, 0.06, 6]]),
  deck: build(around(7, 0.1, 4.4, -3.6, 0.08, 7.7)), rim: build([[5.64, 0.04, 0.12, -3.6, 0.13, 6.24], [5.64, 0.04, 0.12, -3.6, 0.13, 8.96], [0.12, 0.04, 2.6, -6.36, 0.13, 7.6], [0.12, 0.04, 2.6, -0.84, 0.13, 7.6]]),
  roads: build([[34, 0.03, 2.6, 0, 0.02, 14.65], [34, 0.03, 2.6, 0, 0.02, -14.65], [2.6, 0.03, 120, 14.65, 0.05, 0], [2.6, 0.03, 120, -14.65, 0.021, 0]]),
  walk: build([[1, 0.05, 120, 16.5, 0.04, 0], [1.6, 0.05, 120, -16.8, 0.03, 0], [28, 0.05, 0.4, 0, 0.04, 13.15], [28, 0.05, 0.4, 0, 0.04, -13.15]]),
  dash: build(Array.from({ length: 30 }, (_, i): Box[] => [[0.5, 0.01, 0.05, -14.5 + i, 0.045, 14.65], [0.05, 0.01, 0.5, 14.65, 0.046, -14.5 + i * 1.2 + (i % 2) * 0.01], [0.05, 0.01, 0.5, -14.65, 0.046, -16 + i * 1.2]]).flat().filter((_, i) => i % 2 === 0)),
  sand: build([[4, 0.02, 200, -20, 0.012, 0]]),
}
const lobbyShape = build([[4.6, 0.95, 2.6, 0, 0.56, 0]])
const lobbyGlass = build([[6, 1, 0.02, 0, 0.58, 1.9], [6, 1, 0.02, 0, 0.58, -1.9], [0.02, 1, 3.8, 3, 0.58, 0], [0.02, 1, 3.8, -3, 0.58, 0]])
const lobbyMetal = build([...[-3, -2, -1, -0.4, 0.4, 1, 2, 3].flatMap((x): Box[] => [[0.04, 1, 0.05, x, 0.58, 1.91], [0.04, 1, 0.05, x, 0.58, -1.91]]), [0.02, 0.3, 0.03, -0.06, 0.5, 1.95], [0.02, 0.3, 0.03, 0.06, 0.5, 1.95], [0.06, 0.82, 0.06, -1.5, 0.5, 3.9], [0.06, 0.82, 0.06, 1.5, 0.5, 3.9]])
const pillars = build([-3.3, 3.3].flatMap((x) => [-2.2, 0, 2.2].map((z): Box => [0.26, 1.1, 0.26, x, 0.55, z])))
const canopy = build([[3.4, 0.08, 2.2, 0, 0.94, 3]])
const roofShape = build([[7.2, 0.14, 4.8, 0, 0, 0], [7.2, 0.26, 0.1, 0, 0.18, 2.35], [7.2, 0.26, 0.1, 0, 0.18, -2.35], [0.1, 0.26, 4.8, 3.55, 0.18, 0], [0.1, 0.26, 4.8, -3.55, 0.18, 0], [2.2, 0.85, 1.6, 0, 0.45, -0.9], [0.9, 0.4, 0.9, 0.4, 1.05, -0.9]])
const pergola = build([...Array.from({ length: 11 }, (_, i): Box => [0.05, 0.08, 2.4, 1.2 + i * 0.2, 0.72, 0.6]), [0.07, 0.7, 0.07, 1.2, 0.36, 1.7], [0.07, 0.7, 0.07, 3.2, 0.36, 1.7], [0.07, 0.7, 0.07, 1.2, 0.36, -0.5], [0.07, 0.7, 0.07, 3.2, 0.36, -0.5], [2.2, 0.07, 0.06, 2.2, 0.66, 1.7], [2.2, 0.07, 0.06, 2.2, 0.66, -0.5]])
const roofDeck = build([[3, 0.02, 4, -1.9, 0.08, 0], [3, 0.02, 4, 1.9, 0.08, 0]])

export function Roof({ openFloor, mats }: { openFloor: number | null; mats: Mats }) {
  const group = useLift(FLOOR_COUNT, openFloor)
  return (
    <group ref={group} position={[0, floorY(FLOOR_COUNT), 0]} scale={calm() ? 1 : 0.001}>
      <mesh geometry={roofShape} material={mats.plaster} castShadow receiveShadow />
      <mesh geometry={roofDeck} material={mats.oak} receiveShadow />
      <mesh geometry={pergola} material={mats.wood} castShadow />
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} geometry={bush} material={mats.leaves} position={[-3.3 + noise(i) * 0.2, 0.08, -2 + i * 0.36]} castShadow />)}
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} geometry={bush} material={mats.leaves} position={[-2.8 + i * 0.42, 0.08, 2.1]} castShadow />)}
    </group>
  )
}

// Draws many copies of one shape very cheaply.
function Copies({ spots, parts }: { spots: Spot[]; parts: { geometry: object; material: object; shadow?: boolean }[] }) {
  return parts.map((p, n) => (
    <Instances key={n} limit={spots.length} geometry={p.geometry as never} material={p.material as never} castShadow={p.shadow !== false} receiveShadow frustumCulled={false} frames={1} raycast={() => null}>
      {spots.map((t, i) => <Instance key={i} position={[t.x, t.y ?? 0.08, t.z]} rotation={[0, t.r, 0]} scale={t.s} />)}
    </Instances>
  ))
}

const seaShape = build([[300, 0.01, 600, -172, 0.005, 0]])

export default function Site({ mats }: { mats: Mats }) {
  useFrame((_, dt) => {
    if (calm()) return
    mats.sea.normalMap!.offset.x += dt * 0.006
    mats.sea.normalMap!.offset.y += dt * 0.004
    mats.poolWater.normalMap!.offset.x += dt * 0.02
    mats.poolWater.normalMap!.offset.y -= dt * 0.013
  })

  return (
    <group>
      <mesh geometry={flat.ground} material={mats.ground} receiveShadow />
      <mesh geometry={seaShape} material={mats.sea} position-y={0.012} />
      <mesh geometry={flat.sand} material={mats.sand} receiveShadow />
      <mesh geometry={flat.roads} material={mats.road} receiveShadow />
      <mesh geometry={flat.walk} material={mats.paving} receiveShadow />
      <mesh geometry={flat.dash} material={mats.paint} />
      <mesh geometry={flat.plot} material={mats.grass} receiveShadow />
      <mesh geometry={flat.plaza} material={mats.paving} receiveShadow />

      <mesh geometry={flat.deck} material={mats.wood} receiveShadow />
      <mesh geometry={flat.rim} material={mats.plaster} receiveShadow />
      <mesh geometry={poolShape} material={mats.poolTile} receiveShadow />
      <mesh geometry={poolTop} material={mats.poolWater} />
      <mesh geometry={loungerWood} material={mats.wood} castShadow />
      <mesh geometry={loungerSoft} material={mats.paint} castShadow receiveShadow />
      <mesh geometry={shadeTop} material={mats.cloth} castShadow />
      <mesh geometry={shadePole} material={mats.wood} castShadow />

      {cityShapes.map((shape, i) => <mesh key={i} geometry={shape} material={mats.city[i]} receiveShadow />)}
      <mesh geometry={cityCaps} material={mats.caps} receiveShadow />
      <mesh geometry={cityPads} material={mats.paving} receiveShadow />
      <mesh geometry={cityLawns} material={mats.grass} receiveShadow />

      <mesh geometry={lobbyShape} material={mats.lobby} />
      <mesh geometry={lobbyGlass} material={mats.glass} />
      <mesh geometry={lobbyMetal} material={mats.frame} castShadow />
      <mesh geometry={pillars} material={mats.plaster} castShadow />
      <mesh geometry={canopy} material={mats.wood} castShadow />

      <Copies spots={TREES} parts={[{ geometry: treeLeaves, material: mats.leaves }, { geometry: treeTrunk, material: mats.trunk }]} />
      <Copies spots={CITY_TREES} parts={[{ geometry: treeLeaves, material: mats.leaves, shadow: false }, { geometry: treeTrunk, material: mats.trunk, shadow: false }]} />
      <Copies spots={PALMS} parts={[{ geometry: palmLeaves, material: mats.frond }, { geometry: palmTrunk, material: mats.trunk }]} />
      <Copies spots={BUSHES} parts={[{ geometry: bush, material: mats.leaves }]} />
    </group>
  )
}
