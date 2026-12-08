import { useEffect, useRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { PerspectiveCamera, Vector3 } from 'three'
import type { OrbitControls as Controls } from 'three-stdlib'
import gsap from 'gsap'
import { floorY } from './data'
import { calm } from './motion'

// Where each balcony is, and which way it looks. Flat 0 faces the sea, flat 1 the garden.
const BALCONY = [
  { x: -2.1, look: [-0.9, -0.14, 0.75] },
  { x: 2.1, look: [0.5, -0.22, 0.9] },
]

// Moves the camera smoothly between three views: whole tower, one open floor, or a balcony.
export default function CameraRig({ selected, balcony }: { selected: number | null; balcony: number | null }) {
  const controls = useRef<Controls>(null)
  const first = useRef(true)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const narrow = size.width / size.height < 1
  const inside = selected !== null && balcony !== null

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const reach = narrow ? 1.35 : 1
    const spot = new Vector3(), target = new Vector3()
    let fov = 34
    if (inside) {
      const b = BALCONY[balcony!]
      spot.set(b.x, floorY(selected!) + 0.5, 2.55)
      // The target sits just in front of the eye, so dragging means "look around".
      target.copy(spot).add(new Vector3(...b.look).normalize().multiplyScalar(0.05))
      fov = 62
    } else if (selected !== null) {
      const y = floorY(selected) + 0.4
      spot.set(6 * reach, y + 6.4 * reach, 11.5 * reach)
      target.set(0, y, 0)
    } else {
      spot.set(17 * reach, 8.5, 25 * reach)
      target.set(0, 6, 0)
    }
    const time = calm() ? 0 : first.current ? 3.2 : inside ? 2.4 : 1.6
    first.current = false
    c.enabled = false
    c.minDistance = 0
    c.maxPolarAngle = Math.PI
    const refresh = () => { camera.lookAt(c.target); camera.updateProjectionMatrix() }
    const line = gsap.timeline({
      onUpdate: refresh,
      onComplete: () => {
        c.minDistance = inside ? 0 : 6
        c.maxPolarAngle = inside ? 2 : 1.52
        c.enableZoom = !inside
        c.rotateSpeed = inside ? -0.35 : 1
        c.enabled = true
        c.update()
      },
    })
      .to(camera.position, { x: spot.x, y: spot.y, z: spot.z, duration: time, ease: 'power3.inOut' }, 0)
      .to(c.target, { x: target.x, y: target.y, z: target.z, duration: time, ease: 'power3.inOut' }, 0)
      .to(camera, { fov, duration: time, ease: 'power2.inOut' }, 0)
    return () => { line.kill() }
  }, [selected, balcony, inside, narrow, camera])

  return <OrbitControls ref={controls as never} makeDefault enablePan={false} maxDistance={48} autoRotate={selected === null && !calm()} autoRotateSpeed={0.4} />
}
