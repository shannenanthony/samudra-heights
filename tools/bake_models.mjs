// Shrinks free CC0 models (see CREDITS.md) into two small files the viewer can load fast.
//   node tools/bake_models.mjs <people folder> <furniture folder>
// People: each step of the walk is saved as a "flipbook" of poses, so the page needs no skeletons.
// Furniture: everything in one floor is merged into a single shape with colours painted on.
import fs from 'fs'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as T from 'three'
import { MeshoptSimplifier } from 'meshoptimizer'
globalThis.self = globalThis
const [, , PEOPLE, FURNITURE] = process.argv
await MeshoptSimplifier.ready

// Keep only the points in use, or leftover copies stop the simplifier from working.
function slim(index, points, keep, error) {
  const u = [...new Set(index)], at = new Map(u.map((v, i) => [v, i]))
  const [out] = MeshoptSimplifier.simplify(new Uint32Array(index.map((i) => at.get(i))), new Float32Array(u.flatMap((v) => [points[v * 3], points[v * 3 + 1], points[v * 3 + 2]])), 3, Math.floor(index.length * keep / 3) * 3, error)
  return [...out].map((i) => u[i])
}
const load = async (file) => { const b = fs.readFileSync(file); return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '') }
const rgb = (c) => [c.r, c.g, c.b].map((v) => Math.round(Math.min(1, v) * 255)) // linear colours

// File layout: 4 bytes = header size, then a JSON header, then the raw numbers.
function write(file, header, arrays) {
  let at = 0
  header.parts = arrays.map(([name, a]) => { const p = { name, type: a.constructor.name, at, n: a.length }; at += Math.ceil(a.byteLength / 4) * 4; return p })
  let json = JSON.stringify(header); while ((json.length + 4) % 4) json += ' '
  const out = Buffer.alloc(4 + json.length + at)
  out.writeUInt32LE(json.length, 0); out.write(json, 4)
  arrays.forEach(([, a], i) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(out, 4 + json.length + header.parts[i].at))
  fs.writeFileSync(file, out); console.log(file, out.length)
}

/* ---------- people ---------- */
const FRAMES = 20, HEIGHT = 0.43
const CAST = ['d_Female_Casual', 'd_Female_Formal', 'd_Male_Casual_Hoodie', 'd_Male_Casual_2', 'd_Male_Suit']
const PAINT = { Skin: '#a9714b', Skin_Darker: '#95613f', Hair: '#1d1512', Hair_Brown: '#1d1512', Hair_Blond: '#2a1d16', Eyebrows: '#1d1512', White: '#e9e4da', LightBrown: '#b59b74', Red_Dark: '#8c3b34', Purple: '#3d5a73', LightBlue: '#33414d', Grey: '#3c4650', Orange: '#c9683f', Red: '#a8483c', LimeGreen: '#d7a84f', Gold: '#d7a84f', Suit: '#2c3440' }
const arrays = [], cast = []
for (const name of CAST) {
  const g = await load(`${PEOPLE}/${name}.glb`)
  const skins = []; g.scene.traverse((o) => { if (o.isSkinnedMesh) skins.push(o) })
  const mixer = new T.AnimationMixer(g.scene)
  const pose = (clipName, t) => {
    mixer.stopAllAction(); const clip = g.animations.find((a) => a.name === clipName)
    mixer.clipAction(clip).reset().play(); mixer.setTime(t * clip.duration); g.scene.updateMatrixWorld(true)
    skins.forEach((s) => s.skeleton.update())
    const out = []
    const v = new T.Vector3()
    for (const s of skins) for (let i = 0; i < s.geometry.attributes.position.count; i++) { s.getVertexPosition(i, v); v.applyMatrix4(s.matrixWorld); out.push(v.x, v.y, v.z) }
    return out
  }
  const rest = pose('Walk', 0)
  // weld matching points of the same colour, then simplify
  const key = new Map(), remap = [], col = []; let base = 0, index = []
  for (const s of skins) {
    const c = new T.Color(PAINT[s.material.name] ?? s.material.color)
    for (let i = 0; i < s.geometry.attributes.position.count; i++) {
      const k = s.material.name + [0, 1, 2].map((j) => rest[(base + i) * 3 + j].toFixed(3)).join()
      if (!key.has(k)) { key.set(k, base + i); col[base + i] = rgb(c) }
      remap[base + i] = key.get(k)
    }
    for (const i of s.geometry.index.array) index.push(remap[base + i])
    base += s.geometry.attributes.position.count
  }
  index = slim(index, rest, 0.17, 0.5)
  const used = [...new Set(index)], at = new Map(used.map((u, i) => [u, i]))
  const poses = [...Array.from({ length: FRAMES }, (_, f) => pose('Walk', f / FRAMES)), pose('Idle_Neutral', 0.2)]
  const bb = (p) => { let lo = 1e9, hi = -1e9; for (const u of used) { lo = Math.min(lo, p[u * 3 + 1]); hi = Math.max(hi, p[u * 3 + 1]) } return [lo, hi] }
  const [lo, hi] = bb(poses[FRAMES]), k = HEIGHT / (hi - lo)
  const pos = new Int16Array(poses.length * used.length * 3)
  poses.forEach((p, f) => used.forEach((u, i) => { for (let j = 0; j < 3; j++) pos[(f * used.length + i) * 3 + j] = Math.round((p[u * 3 + j] - (j === 1 ? lo : 0)) * k * 30000) }))
  cast.push({ name: name.slice(2), verts: used.length }); console.log(name, used.length, index.length / 3, 'walk', g.animations.find((a) => a.name === 'Walk').duration)
  arrays.push([name + '/pos', pos], [name + '/index', new Uint16Array([...index].map((i) => at.get(i)))], [name + '/color', new Uint8Array(used.flatMap((u) => col[u]))])
}
write('src/models/people.bin', { frames: FRAMES, cast, unit: 30000 }, arrays)

/* ---------- furniture ---------- */
const COLORS = { DarkRed: '#647f78', Red: '#86a098', White: '#f1ede5', Grey: '#b4b8b4', Wood: '#a8784c', Wood_Dark: '#5d4230', LightOrange: '#e4d8c4', Cushin: '#c48d60', Metal: '#8a8f90', LightMetal: '#c9cccb', Black: '#22272a', Couch_Beige: '#d9cdb9', Couch_BeigeDark: '#c4b59c', Wood_Light: '#b98d60', Brown: '#7a5a40', Couch_Blue: '#a9c3c4', Kitchen: '#e9e4d9', KitchenTop: '#57524c', DarkMetal: '#4a4f51', Glass: '#bcd3d6' }
const S = 0.135
// name, x, z, turn in degrees, scale. Written for the left home; the right one is mirrored.
const both = [
  ['Carpet_2', -2.45, 1.2, 0, 0.26], ['Couch_Large1', -2.98, 1.2, 90], ['Table_RoundSmall', -2.45, 1.2, 0, 0.11], ['Drawer_1', -1.8, 1.45, -90], ['Houseplant_1', -3.08, 1.93, 0, 0.3], ['Couch_Small1', -2.5, 0.72, 0, 0.12],
  ['Table_RoundLarge', -2.5, 0.12, 0], ['Chair_2', -2.64, -0.06, 0], ['Chair_2', -2.36, -0.06, 0], ['Chair_2', -2.64, 0.3, 180], ['Chair_2', -2.36, 0.3, 180], ['Houseplant_3', -3.1, 0.1, 0, 0.4],
  ['Kitchen_2Drawers', -1.5, -0.25, 0], ['Kitchen_Sink', -1.362, -0.25, 0], ['Kitchen_2Drawers', -1.224, -0.25, 0], ['Kitchen_Oven', -1.086, -0.25, 0], ['Kitchen_2Drawers', -0.948, -0.25, 0], ['Kitchen_Fridge', -0.75, -0.24, 0],
  ['Bed_King', -2.92, -1.5, 90], ['NightStand_1', -3.12, -1.22, 90, 0.11], ['NightStand_1', -3.12, -1.78, 90, 0.11], ['Drawer_3', -1.99, -1.4, -90, 0.12], ['Carpet_Round', -2.4, -1.5, 0, 0.16],
  ['Bathroom_Toilet', -3.08, -0.6, 90, 0.1], ['Bathroom_Sink', -2.85, -0.42, 180, 0.11], ['Bathroom_Shower1', -2.53, -0.52, -90, 0.1],
  ['Bed_Single', -0.87, -1.5, -90], ['NightStand_1', -0.66, -1.26, -90, 0.11], ['Drawer_1', -1.81, -1.5, 90, 0.12], ['Carpet_1', -1.35, -1.5, 90, 0.16],
  ['Bathroom_Bathtub', -0.69, -0.63, 0, 0.11], ['Bathroom_Toilet', -0.88, -0.46, 180, 0.1], ['Bathroom_Sink', -1.06, -0.42, 180, 0.11],
]
const leftOnly = [['Bed_Single', -0.9, 1.6, -90], ['NightStand_1', -0.68, 1.32, -90, 0.11], ['Drawer_1', -1.2, 0.97, 0, 0.12], ['Houseplant_3', -0.7, 1.98, 0, 0.35]]
const rightOnly = [['Table_RoundSmall2', 1.1, 1.3, 0, 0.16], ['Chair_2', 1.1, 1.08, 0], ['Chair_2', 1.1, 1.53, 180], ['Shelf_Large', 0.66, 1.4, 90, 0.09], ['Houseplant_1', 0.75, 1.95, 0, 0.3]]
const patio = [-1, 1].flatMap((m) => [['Chair_2', m * 3.0, 2.95, m * -120], ['Chair_2', m * 2.6, 2.6, m * 30], ['Table_RoundSmall', m * 2.84, 2.72, 0, 0.075]])
const flip = both.map(([n, x, z, t, s]) => [n, -x, z, -t, s])
const cache = {}
async function place(list, y) {
  const P = [], N = [], C = [], I = []; let base = 0; const unknown = new Set()
  for (const [n, x, z, turn, s = S] of list) {
    cache[n] ??= await load(`${FURNITURE}/${n}.glb`)
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), turn * Math.PI / 180), new T.Vector3(s, s, s))
    cache[n].scene.updateMatrixWorld(true)
    cache[n].scene.traverse((o) => {
      if (!o.isMesh) return
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(m)
      if (!COLORS[o.material.name]) unknown.add(o.material.name)
      const c = rgb(new T.Color(COLORS[o.material.name] ?? o.material.color))
      // weld points that share a place and direction, then drop tiny details nobody can see
      const pa = g.attributes.position.array, na = g.attributes.normal.array, seen = new Map()
      const welded = Array.from(g.index.array, (i) => { const k = [0, 1, 2].map((j) => pa[i * 3 + j].toFixed(4) + '/' + na[i * 3 + j].toFixed(1)).join(); if (!seen.has(k)) seen.set(k, i); return seen.get(k) })
      const old = /Houseplant|Table/.test(n) ? welded : slim(welded, pa, 0.35, 0.04)
      const used = [...new Set(old)], at = new Map(used.map((u, i) => [u, i]))
      for (const u of used) { for (let j = 0; j < 3; j++) { P.push(Math.round(g.attributes.position.array[u * 3 + j] * 8000)); N.push(Math.round(g.attributes.normal.array[u * 3 + j] * 127)) } C.push(...c) }
      for (const i of old) I.push(base + at.get(i)); base += used.length
    })
  }
  console.log('verts', base, 'tris', I.length / 3, 'own colours', [...unknown])
  return [['pos', new Int16Array(P)], ['normal', new Int8Array(N)], ['color', new Uint8Array(C)], ['index', new Uint32Array(I)]]
}
const tag = (t, a) => a.map(([n, x]) => [t + '/' + n, x])
write('src/models/furniture.bin', { unit: 8000 }, [...tag('rooms', await place([...both, ...leftOnly, ...flip, ...rightOnly], 0.082)), ...tag('patio', await place(patio, 0.065))])
