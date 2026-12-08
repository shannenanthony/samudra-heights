import { useEffect, useRef } from 'react'
import type { Group, Mesh } from 'three'
import gsap from 'gsap'
import { floorY } from './data'
import { calm } from './motion'

const LIFT = 5 // how far the floors above rise to reveal the chosen one
const LOW = 0.16 // an open floor keeps this much of its windows, as a low edge

// Moves one floor with GSAP: drops it into place when the page opens,
// then slides it up and down when a floor below is opened or closed.
export function useLift(index: number, openFloor: number | null) {
  const group = useRef<Group>(null)
  const first = useRef(true)
  const above = openFloor !== null && index > openFloor

  useEffect(() => {
    const g = group.current
    if (!g) return
    const y = floorY(index) + (above ? LIFT : 0)
    const intro = first.current && !calm()
    first.current = false
    if (intro) {
      const line = gsap.timeline({ delay: 0.5 + index * 0.1 })
        .fromTo(g.position, { y: y + 7 }, { y, duration: 0.9, ease: 'power3.out' }, 0)
        .fromTo(g.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'power2.out' }, 0)
      return () => { line.progress(1).kill() }
    }
    const tween = gsap.to(g.position, { y, duration: calm() ? 0 : 1.1, ease: 'power3.inOut' })
    return () => { tween.kill() }
  }, [above, index])

  return group
}

// Opens and closes the outside of one floor. Nothing is added or removed, only slid,
// so windows can never pop up on a floor that still has no ceiling.
export function useShell(open: boolean) {
  const shell = useRef<Group>(null) // windows and frames
  const behind = useRef<Group>(null) // rooms glimpsed through closed windows, and the wooden fins
  const inside = useRef<Mesh>(null) // the real furniture

  useEffect(() => {
    const s = shell.current, b = behind.current, f = inside.current
    if (!s || !b || !f) return
    const quick = calm() ? 0 : 1
    if (open) f.visible = true
    const line = gsap.timeline({
      onUpdate: () => { b.visible = b.scale.y > 0.02 },
      onComplete: () => { f.visible = open },
    })
    // Closing waits until the floors above are nearly back down.
    const wait = open ? 0 : 0.75 * quick
    line.to(s.scale, { y: open ? LOW : 1, duration: 0.5 * quick, ease: open ? 'power2.in' : 'power2.out' }, wait)
      .to(b.scale, { y: open ? 0.001 : 1, duration: 0.4 * quick, ease: open ? 'power2.in' : 'power2.out' }, wait + (open ? 0 : 0.15 * quick))
    return () => { line.kill() }
  }, [open])

  return { shell, behind, inside }
}
