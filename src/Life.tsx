import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Group, InstancedMesh, MathUtils, Mesh, Object3D } from 'three'
import { birdShape, carBody, carDark, carLamps, carTails, hullShape, noise, sailShape } from './geometry'
import type { Mats } from './materials'
import { usePeople } from './models'
import { along, clock, makePath, type Path } from './motion'

const dummy = new Object3D() // a helper for working out where each copy goes

/* ---------- people ---------- */
const STRIDE = 0.37 // distance covered in two steps
const WALKS: { path: Path; y: number; people: number }[] = [
  { path: makePath([[-16.5, -22], [-16.5, 24], [-17.1, 24], [-17.1, -22]]), y: 0.06, people: 7 }, // by the sea
  { path: makePath([[3.6, 13.1], [3.6, 5.6], [2, 4.6], [0.4, 4.1], [0.5, 4.7], [2.2, 5.1], [4.4, 5.8], [4.4, 13.1]]), y: 0.09, people: 4 }, // to the front door
  { path: makePath([[-12, 13.08], [12, 13.08], [12, 13.24], [-12, 13.24]]), y: 0.07, people: 4 }, // pavement
  { path: makePath([[16.3, -20], [16.3, 18], [16.75, 18], [16.75, -20]]), y: 0.07, people: 3 },
]
// Standing still: x, z, which way they face
const STANDING: [number, number, number][] = [[-0.5, 6.1, 1.4], [-0.15, 6.2, -1.7], [2.6, 4.2, 0.2], [2.75, 4.6, 3.3], [-6.75, 9.0, 1.2]]

function People({ mats, phone }: { mats: Mats; phone: boolean }) {
  const cast = usePeople()
  const refs = useRef<(Mesh | null)[]>([])
  const walkers = useMemo(() => WALKS.flatMap(({ path, y, people }, w) => Array.from({ length: phone ? Math.ceil(people / 2) : people }, (_, i) => ({
    path, y, start: ((i + noise(i + w * 9) * 0.6) / people) * path.length, who: (i * 2 + w) % cast.length, turn: 0,
  }))), [cast, phone])

  useFrame(() => {
    walkers.forEach((w, i) => {
      const mesh = refs.current[i]
      if (!mesh) return
      const distance = w.start + clock.value * 0.26, p = along(w.path, distance), pages = cast[w.who]
      mesh.position.set(p.x, w.y, p.z)
      // turn gently at corners
      const gap = Math.atan2(p.dx, p.dz) - w.turn
      w.turn += Math.atan2(Math.sin(gap), Math.cos(gap)) * (clock.value < 0.2 ? 1 : 0.12)
      mesh.rotation.y = w.turn
      mesh.geometry = pages[Math.floor((distance / STRIDE) * (pages.length - 1)) % (pages.length - 1)]
    })
  })

  return (
    <>
      {walkers.map((w, i) => <mesh key={i} ref={(m) => { refs.current[i] = m }} geometry={cast[w.who][0]} material={mats.person} castShadow scale={0.94 + noise(i) * 0.12} raycast={() => null} />)}
      {STANDING.map(([x, z, r], i) => <mesh key={i} geometry={cast[(i * 3 + 1) % cast.length][cast[0].length - 1]} material={mats.person} position={[x, i === 2 || i === 3 ? 0.09 : 0.135, z]} rotation-y={r} castShadow raycast={() => null} />)}
    </>
  )
}

/* ---------- cars ---------- */
// A square road with rounded corners. Cars keep left, as in India, so the two lanes go opposite ways.
function loop(half: number, backwards: boolean): Path {
  const r = 1.1, pts: [number, number][] = []
  ;[[1, -1, 0], [-1, -1, 1], [-1, 1, 2], [1, 1, 3]].forEach(([sx, sz, n]) => {
    for (let k = 0; k <= 6; k++) { const a = -(n + k / 6) * (Math.PI / 2); pts.push([sx * (half - r) + Math.cos(a) * r, sz * (half - r) + Math.sin(a) * r]) }
  })
  return makePath(backwards ? pts.reverse() : pts)
}
const LANES = [loop(14.05, false), loop(15.25, true)]
const CARS = [...Array.from({ length: 6 }, (_, i) => ({ lane: 0, start: i * 18.4 + noise(i) * 6 })), ...Array.from({ length: 6 }, (_, i) => ({ lane: 1, start: i * 19.6 + noise(i + 20) * 7 }))]
const PARKED = [[8, 6.6], [8, 5.4]]
const PAINT = ['#e8e8e6', '#8f1f1f', '#2a3138', '#c8ccd0', '#1f4468', '#e8e8e6', '#4b4f52', '#d9b23a']

function Cars({ mats }: { mats: Mats }) {
  const refs = useRef<(InstancedMesh | null)[]>([])
  const parts = [[carBody, mats.car], [carDark, mats.carDark], [carLamps, mats.headlight], [carTails, mats.taillight]] as const
  const total = CARS.length + PARKED.length
  useEffect(() => {
    const body = refs.current[0]!
    for (let i = 0; i < total; i++) body.setColorAt(i, new Color(PAINT[i % PAINT.length]))
    body.instanceColor!.needsUpdate = true
  }, [total])
  useFrame(() => {
    for (let i = 0; i < total; i++) {
      const c = CARS[i]
      if (c) {
        const p = along(LANES[c.lane], c.start + clock.value * 1.5)
        dummy.position.set(p.x, 0.06, p.z)
        dummy.rotation.set(0, Math.atan2(-p.dz, p.dx), 0)
      } else {
        const [x, z] = PARKED[i - CARS.length]
        dummy.position.set(x, 0.09, z)
        dummy.rotation.set(0, 0, 0)
      }
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      refs.current.forEach((m) => m?.setMatrixAt(i, dummy.matrix))
    }
    refs.current.forEach((m) => { if (m) m.instanceMatrix.needsUpdate = true })
  })
  return parts.map(([shape, material], i) => <instancedMesh key={i} ref={(m) => { refs.current[i] = m }} args={[shape, material, total]} castShadow={i < 2} frustumCulled={false} raycast={() => null} />)
}

/* ---------- birds and boats ---------- */
const BIRDS = 16
function Birds({ mats }: { mats: Mats }) {
  const ref = useRef<InstancedMesh>(null)
  useFrame(({ camera }) => {
    for (let i = 0; i < BIRDS; i++) {
      // two flocks, one circling the tower and one over the sea
      const sea = i >= 9, r = (sea ? 7 : 10) + noise(i) * 4, way = sea ? -1 : 1
      const a = way * clock.value * (1.5 / r) + (sea ? 2 : 0) + noise(i + 30) * 1.5
      dummy.position.set((sea ? -22 : 0) + Math.cos(a) * r, (sea ? 6 : 10.5) + noise(i + 9) * 2.5 + Math.sin(a * 2 + i) * 0.5, (sea ? -2 : 0) + Math.sin(a) * r)
      dummy.rotation.set(0, Math.atan2(-Math.sin(a) * way, Math.cos(a) * way), way * 0.35, 'YXZ')
      // birds shrink away before they can fill the screen
      dummy.scale.setScalar((0.85 + noise(i + 3) * 0.3) * MathUtils.smoothstep(dummy.position.distanceTo(camera.position), 9, 14) + 0.0001)
      dummy.updateMatrix()
      ref.current!.setMatrixAt(i, dummy.matrix)
    }
    ref.current!.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[birdShape, mats.bird, BIRDS]} frustumCulled={false} raycast={() => null} />
}

const BOATS = [[-34, -12, 1.1], [-52, 22, 1.4], [-44, -44, 1]]
function Boats({ mats }: { mats: Mats }) {
  const refs = useRef<(Group | null)[]>([])
  useFrame(() => refs.current.forEach((g, i) => {
    if (!g) return
    const t = clock.value
    g.position.set(BOATS[i][0], 0.12 + Math.sin(t * 0.9 + i) * 0.04, BOATS[i][1] + Math.sin(t * 0.02 + i) * 14)
    g.rotation.set(Math.sin(t * 0.8 + i) * 0.03, Math.cos(t * 0.02 + i) > 0 ? 0.2 : 0.2 + Math.PI, Math.sin(t * 0.7 + i * 2) * 0.06)
  }))
  return BOATS.map(([, , s], i) => (
    <group key={i} ref={(g) => { refs.current[i] = g }} scale={s}>
      <mesh geometry={hullShape} material={mats.paint} raycast={() => null} />
      <mesh geometry={sailShape} material={mats.cloth} raycast={() => null} />
      <mesh material={mats.trunk} position={[0, 1.7, 0.18]} raycast={() => null}><cylinderGeometry args={[0.025, 0.03, 3.2, 6]} /></mesh>
    </group>
  ))
}

export default function Life({ mats, phone }: { mats: Mats; phone: boolean }) {
  return <><People mats={mats} phone={phone} /><Cars mats={mats} /><Birds mats={mats} /><Boats mats={mats} /></>
}
