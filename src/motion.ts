// True when the visitor's device asks for less animation.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Two shared numbers. Everything that moves reads "clock"; everything that glows reads "dusk".
export const clock = { value: 0 } // seconds since the page opened
export const dusk = { value: 0 } // 0 = day, 1 = sunset

// Walk a given distance along a closed path of points. Returns where you are and which way you face.
export type Path = { pts: [number, number][]; at: number[]; length: number }
export function makePath(pts: [number, number][]): Path {
  const at = [0]
  pts.forEach(([x, z], i) => { const [nx, nz] = pts[(i + 1) % pts.length]; at.push(at[i] + Math.hypot(nx - x, nz - z)) })
  return { pts, at, length: at[at.length - 1] }
}
export function along(path: Path, distance: number) {
  const d = ((distance % path.length) + path.length) % path.length
  let i = 0
  while (path.at[i + 1] < d) i++
  const [x, z] = path.pts[i], [nx, nz] = path.pts[(i + 1) % path.pts.length]
  const span = path.at[i + 1] - path.at[i], t = (d - path.at[i]) / span
  return { x: x + (nx - x) * t, z: z + (nz - z) * t, dx: (nx - x) / span, dz: (nz - z) / span }
}
