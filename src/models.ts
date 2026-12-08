import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, FileLoader } from 'three'
import peopleFile from './models/people.bin?url'
import furnitureFile from './models/furniture.bin?url'

// Reads the small model files made by tools/bake_models.mjs.
const TYPES = { Int16Array, Int8Array, Uint8Array, Uint16Array, Uint32Array }
type Header = { unit: number; frames: number; cast: { name: string; verts: number }[]; parts: { name: string; type: keyof typeof TYPES; at: number; n: number }[] }

function read(file: ArrayBuffer) {
  const size = new DataView(file).getUint32(0, true)
  const header: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size)))
  const get = (name: string) => { const p = header.parts.find((q) => q.name === name)!; return new TYPES[p.type](file, 4 + size + p.at, p.n) }
  return { header, get }
}
// On the website the models are separate files. In the one-file version they are written inside the page
// as text, so we unpack them ourselves: some previews block pages from "downloading" even from themselves.
class ModelLoader extends FileLoader {
  load(url: string, done?: (data: string | ArrayBuffer) => void, progress?: (e: ProgressEvent) => void, fail?: (e: unknown) => void) {
    if (!url.startsWith('data:')) return super.load(url, done, progress, fail)
    const data = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer
    this.manager.itemStart(url.slice(0, 60))
    setTimeout(() => { done?.(data); this.manager.itemEnd(url.slice(0, 60)) })
  }
}
const useFile = (url: string) => useLoader(ModelLoader, url, (l) => { l.setResponseType('arraybuffer') }) as ArrayBuffer
const scaled = (a: ArrayLike<number>, unit: number) => new BufferAttribute(Float32Array.from(a, (v) => v / unit), 3)

export type Furniture = { rooms: BufferGeometry; patio: BufferGeometry }
export function useFurniture(): Furniture {
  const file = useFile(furnitureFile)
  return useMemo(() => {
    const { header, get } = read(file)
    const shape = (name: string) => {
      const g = new BufferGeometry()
      g.setAttribute('position', scaled(get(name + '/pos'), header.unit))
      g.setAttribute('normal', scaled(get(name + '/normal'), 127))
      g.setAttribute('color', new BufferAttribute(get(name + '/color'), 3, true))
      g.setIndex(new BufferAttribute(get(name + '/index'), 1))
      return g
    }
    return { rooms: shape('rooms'), patio: shape('patio') }
  }, [file])
}

// For each person: one shape per step of the walk (like a flipbook), then one standing still.
export function usePeople() {
  const file = useFile(peopleFile)
  return useMemo(() => {
    const { header, get } = read(file)
    return header.cast.map(({ name, verts }) => {
      const pos = get(`d_${name}/pos`), index = new BufferAttribute(get(`d_${name}/index`), 1), color = new BufferAttribute(get(`d_${name}/color`), 3, true)
      return Array.from({ length: header.frames + 1 }, (_, f) => {
        const g = new BufferGeometry()
        g.setAttribute('position', scaled(pos.subarray(f * verts * 3, (f + 1) * verts * 3), header.unit))
        g.setAttribute('color', color)
        g.setIndex(index)
        g.computeVertexNormals()
        return g
      })
    })
  }, [file])
}
