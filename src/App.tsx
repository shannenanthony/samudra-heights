import { Suspense, useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor, useProgress } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { HalfFloatType, NeutralToneMapping } from 'three'
import CameraRig from './CameraRig'
import Panel from './Panel'
import Life from './Life'
import Site, { Roof } from './Site'
import Sky from './Sky'
import TowerFloor from './TowerFloor'
import { FLOORS, type Filter } from './data'
import { useMaterials } from './materials'
import { useFurniture } from './models'

// Phones skip the heavy finishing effects so they stay smooth.
const PHONE = matchMedia('(pointer: coarse), (max-width: 760px)').matches

type SceneProps = { selected: number | null; balcony: number | null; filter: Filter; night: boolean; rich: boolean; onSelect: (i: number) => void }

function Scene({ selected, balcony, filter, night, rich, onSelect }: SceneProps) {
  const mats = useMaterials()
  const furniture = useFurniture()
  const [hovered, setHovered] = useState<number | null>(null) // only one floor can ever glow
  const gl = useThree((s) => s.gl), three = useThree((s) => s.get)
  if (location.hash === '#max') Object.assign(window, { three }) // lets tests move the camera
  const openFloor = balcony === null ? selected : null

  // Stop glowing when the mouse leaves the 3D view, or when a floor is chosen.
  useEffect(() => setHovered(null), [selected, balcony])
  useEffect(() => {
    const off = () => setHovered(null)
    gl.domElement.addEventListener('pointerleave', off)
    return () => gl.domElement.removeEventListener('pointerleave', off)
  }, [gl])
  useEffect(() => { gl.domElement.style.cursor = hovered !== null && balcony === null ? 'pointer' : ''; return () => { gl.domElement.style.cursor = '' } }, [gl, hovered, balcony])

  return (
    <>
      <Sky night={night} mats={mats} phone={PHONE} />
      <Life mats={mats} phone={PHONE} />
      <Site mats={mats} />
      {FLOORS.map((floor) => <TowerFloor key={floor.index} floor={floor} openFloor={openFloor} hover={hovered === floor.index && balcony === null} filter={filter} mats={mats} furniture={furniture} onHover={setHovered} onSelect={onSelect} />)}
      <Roof openFloor={openFloor} mats={mats} />
      <CameraRig selected={selected} balcony={balcony} />
      {rich && (
        <EffectComposer multisampling={4} frameBufferType={HalfFloatType}>
          <N8AO halfRes aoRadius={0.9} distanceFalloff={0.6} intensity={1.7} color="#2a221c" />
          <Bloom mipmapBlur luminanceThreshold={1} intensity={0.35} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        </EffectComposer>
      )}
    </>
  )
}

function Loader() {
  const { active, progress } = useProgress()
  const [gone, setGone] = useState(false)
  useEffect(() => { if (!active && progress >= 100) { const t = setTimeout(() => setGone(true), 400); return () => clearTimeout(t) } }, [active, progress])
  return <div className={`loader ${gone ? 'gone' : ''}`} role="status" aria-hidden={gone}><b>Samudra Heights</b><i><span style={{ transform: `scaleX(${progress / 100})` }} /></i></div>
}

export default function App() {
  const [selected, setSelected] = useState<number | null>(null) // which floor is open
  const [balcony, setBalcony] = useState<number | null>(null) // which flat's balcony we stand on
  const [filter, setFilter] = useState<Filter>('all')
  const [night, setNight] = useState(false)
  const [rich, setRich] = useState(!PHONE)

  const pick = (index: number | null) => { setBalcony(null); setSelected(index) }

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (balcony !== null) setBalcony(null); else setSelected(null) } }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [balcony])

  return (
    <main>
      <div className="view">
        <Canvas shadows dpr={[1, PHONE ? 1.5 : 1.75]} camera={{ position: [-26, 4, 34], fov: 34, near: 0.1, far: 700 }} gl={{ toneMapping: NeutralToneMapping }}>
          <PerformanceMonitor bounds={() => [24, 60]} flipflops={1} onDecline={() => { if (location.hash !== '#max') setRich(false) }} />
          <Suspense fallback={null}>
            <Scene selected={selected} balcony={balcony} filter={filter} night={night} rich={rich} onSelect={(i) => { if (balcony === null) pick(i) }} />
          </Suspense>
        </Canvas>
        <Loader />
        <button className="time" onClick={() => setNight(!night)}>{night ? 'See it by day' : 'See it at sunset'}</button>
        {balcony !== null && <button className="leave" onClick={() => setBalcony(null)}>Step back inside</button>}
        <p className="hint">{balcony !== null ? 'Drag to look around.' : 'Drag to turn. Scroll to zoom. Click a floor.'}</p>
      </div>
      <Panel selected={selected} balcony={balcony} filter={filter} onSelect={pick} onFilter={setFilter} onBalcony={setBalcony} />
    </main>
  )
}
