import { useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import { FLOOR_COUNT } from './data'
import { noise } from './geometry'
import { clock, dusk } from './motion'
import {
  CustomBlending, DoubleSide, LinearSRGBColorSpace, Material, MathUtils, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  OneFactor, OneMinusSrcAlphaFactor, RepeatWrapping, SRGBColorSpace, Texture, Vector2,
} from 'three'
import plaster from './tex/plaster.jpg'
import wood from './tex/wood.jpg'
import oak from './tex/oak.jpg'
import grass from './tex/grass.jpg'
import paving from './tex/paving.jpg'
import asphalt from './tex/asphalt.jpg'
import water from './tex/water.jpg'
import facade from './tex/facade.jpg'
import facadeLit from './tex/facade-lit.jpg'
import leaves from './tex/leaves.webp'
import frond from './tex/frond.webp'
import facade2 from './tex/facade2.jpg'
import facade2Lit from './tex/facade2-lit.jpg'
import clouds from './tex/clouds.jpg'
import tile from './tex/tile.jpg'
import rooms from './tex/rooms.jpg'

const FILES = { plaster, wood, oak, grass, paving, asphalt, water, facade, facadeLit, leaves, frond, facade2, facade2Lit, clouds, tile, rooms }
// How many times each picture repeats per unit (1 unit = 4 metres)
const REPEAT: Record<string, number> = { plaster: 0.8, wood: 2, oak: 2, grass: 0.3, paving: 1.2, asphalt: 0.5, water: 0.07, facade: 0.34, facadeLit: 0.34, facade2: 0.34, facade2Lit: 0.34, clouds: 1, tile: 1.6 }

// Glass that lets you see in but keeps bright reflections on top.
const glass = (color: string, opacity: number, emissive = '#000000') => new MeshPhysicalMaterial({
  color, opacity, emissive, transparent: true, depthWrite: false, roughness: 0.04, metalness: 0, ior: 2.1, envMapIntensity: 1.25,
  blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
})

// Adds a few lines of our own to one of Three.js's ready-made materials.
// Those lines run on the graphics card and read "clock" and "dusk".
function tweak(m: Material, vertex: string, glow = '') {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock
    shader.uniforms.dusk = dusk
    shader.vertexShader = 'uniform float clock; varying vec3 spot;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}\nspot = (modelMatrix * vec4(transformed, 1.0)).xyz;`)
    if (glow) shader.fragmentShader = 'uniform float clock; uniform float dusk; varying vec3 spot;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`)
  }
  m.customProgramCacheKey = () => vertex + glow
  return m
}

// Leaves lean a little, higher ones more, each plant at its own moment.
const SWAY = `
  vec3 root = vec3(0.0);
  #ifdef USE_INSTANCING
    root = instanceMatrix[3].xyz;
  #endif
  float lean = sin(clock * 1.2 + root.x * 0.7 + root.z * 0.5 + position.x * 1.5) * max(position.y, 0.0) * 0.018;
  transformed.x += lean; transformed.z += lean * 0.6;`

// Wings go up and down more towards the tips.
const FLAP = `
  #ifdef USE_INSTANCING
    float beat = float(gl_InstanceID);
    transformed.y += abs(position.x) * sin(clock * (5.0 + mod(beat, 3.0)) + beat * 2.1) * 0.55;
  #endif`

// The wavering net of light on the bottom of a pool: three sets of wobbly lines, crossed.
const RIPPLES = `
  vec2 q = spot.xz * 2.1 + spot.y; float t = clock * 1.1;
  float a = abs(sin(q.x * 3.0 + sin(q.y * 2.6 + t) * 1.3 + t * 0.6));
  float b = abs(sin(q.y * 3.4 + sin(q.x * 2.8 - t * 0.8) * 1.4));
  float c = abs(sin((q.x + q.y) * 2.2 + sin(q.x * 1.7 - q.y * 2.1 + t) * 1.5));
  float net = pow(1.0 - min(a, min(b, c)), 7.0);
  totalEmissiveRadiance += vec3(0.75, 1.0, 0.95) * net * mix(0.2, 0.15, dusk) + vec3(0.02, 0.42, 0.5) * dusk * 0.8;`

function make(t: Record<keyof typeof FILES, Texture>) {
  for (const [name, tex] of Object.entries(t)) {
    tex.colorSpace = name === 'water' || name === 'clouds' ? LinearSRGBColorSpace : SRGBColorSpace
    tex.anisotropy = 8
    if (REPEAT[name]) { tex.wrapS = tex.wrapT = RepeatWrapping; tex.repeat.setScalar(REPEAT[name]) }
  }
  const poolWaves = t.water.clone()
  poolWaves.repeat.setScalar(0.28)
  const std = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ roughness: 0.85, ...o })
  const poolWater = glass('#0e5560', 0.3)
  poolWater.normalMap = poolWaves
  poolWater.normalScale.set(0.16, 0.16)
  poolWater.ior = 1.6
  return {
    clouds: t.clouds,
    plaster: std({ map: t.plaster, bumpMap: t.plaster, bumpScale: 0.4 }),
    wood: std({ map: t.wood, color: '#ddd3ca', bumpMap: t.wood, bumpScale: 1, roughness: 0.6 }),
    oak: std({ map: t.oak, roughness: 0.45 }),
    wall: std({ color: '#f4efe6' }),
    bath: std({ color: '#b9c6c6', roughness: 0.3 }),
    furniture: std({ vertexColors: true, roughness: 0.7 }),
    curtain: std({ color: '#efe7d8', emissive: '#ffb765', emissiveIntensity: 0 }),
    // Two per floor, so lights can come on a few at a time.
    rooms: Array.from({ length: FLOOR_COUNT * 2 }, () => std({ map: t.rooms, emissiveMap: t.rooms, emissive: '#ffc98a', emissiveIntensity: 0 })),
    frame: std({ color: '#33393b', roughness: 0.4, metalness: 0.7 }),
    edge: new MeshBasicMaterial({ color: '#8ff0d8' }),
    glass: glass('#0c1c1f', 0.3), glassLit: glass('#17514a', 0.5, '#0a3a33'), glassFaded: glass('#7d8586', 0.6),
    rail: glass('#31484a', 0.16),
    grass: std({ map: t.grass, color: '#dcd3c4', bumpMap: t.grass, bumpScale: 2, roughness: 1 }),
    paving: std({ map: t.paving, bumpMap: t.paving, bumpScale: 0.8, roughness: 0.75 }),
    road: std({ map: t.asphalt, roughness: 0.95 }),
    ground: std({ map: t.asphalt, color: '#c9c4bb', roughness: 1 }),
    city: [
      std({ map: t.facade, emissiveMap: t.facadeLit, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true }),
      std({ map: t.facade2, emissiveMap: t.facade2Lit, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true, roughness: 0.6 }),
    ],
    caps: std({ map: t.plaster, color: '#c9c1b4' }),
    leaves: tweak(std({ map: t.leaves, color: '#d6cfc0', alphaTest: 0.5, side: DoubleSide, roughness: 0.9 }), SWAY),
    frond: tweak(std({ map: t.frond, alphaTest: 0.45, side: DoubleSide, roughness: 0.8 }), SWAY),
    trunk: std({ map: t.wood, color: '#8f7a68', roughness: 1 }),
    sea: std({ color: '#2a6473', normalMap: t.water, normalScale: new Vector2(0.16, 0.16), roughness: 0.22, metalness: 0.1 }),
    poolTile: tweak(std({ map: t.tile, color: '#d6f1f1', roughness: 0.4 }), '', RIPPLES),
    poolWater,
    sand: std({ map: t.plaster, color: '#d8c19a', roughness: 1 }),
    lobby: std({ color: '#d8cbb6', emissive: '#ffb765', emissiveIntensity: 0.1 }),
    car: std({ roughness: 0.25, metalness: 0.4 }), carDark: std({ color: '#15191b', roughness: 0.2, metalness: 0.3 }),
    headlight: std({ color: '#f4f2ea', emissive: '#fff0cf', emissiveIntensity: 0 }), taillight: std({ color: '#8c1c1c', emissive: '#ff2a1c', emissiveIntensity: 0 }),
    person: std({ vertexColors: true, roughness: 0.85 }), paint: std({ color: '#ecebe4' }),
    cloth: std({ color: '#f3ead9', side: DoubleSide, emissive: '#ffdcae', emissiveIntensity: 0 }),
    bird: tweak(std({ color: '#f4f5f4', side: DoubleSide, emissive: '#8f989c', emissiveIntensity: 0.35 }), FLAP),
  }
}
export type Mats = ReturnType<typeof make>

// Lights come on as the sun goes down. Called every frame with the current "dusk".
export function setLights(mats: Mats, d: number) {
  mats.rooms.forEach((m, i) => {
    const when = 0.15 + noise(i * 3 + 1) * 0.7, dim = noise(i + 70)
    m.emissiveIntensity = dim < 0.22 ? 0 : MathUtils.smoothstep(d, when, when + 0.1) * (0.9 + dim * 1.5)
  })
  mats.curtain.emissiveIntensity = 0.2 * d
  mats.city.forEach((m) => { m.emissiveIntensity = 1.1 * d })
  mats.lobby.emissiveIntensity = 0.1 + 1.1 * d
  mats.cloth.emissiveIntensity = 0.12 * d
  mats.headlight.emissiveIntensity = 3 * d
  mats.taillight.emissiveIntensity = 2 * d
}

export function useMaterials(): Mats {
  const textures = useTexture(FILES)
  return useMemo(() => make(textures), [textures])
}
