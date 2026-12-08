import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BackSide, Color, DirectionalLight, Fog, HemisphereLight, MathUtils, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderTarget } from 'three'
import gsap from 'gsap'
import { setLights, type Mats } from './materials'
import { calm, clock, dusk } from './motion'

// Every colour and position that differs between day and sunset: [day, sunset].
const C = (a: string, b: string) => [new Color(a), new Color(b)] as const
const COLORS = { zenith: C('#3a70b0', '#34598f'), middle: C('#80aed6', '#a9a3b4'), horizon: C('#cedfe6', '#ffc48a'), below: C('#aaa89c', '#8a705c'), sunColor: C('#fff0cd', '#ffb45e'), cloudLight: C('#fffcf6', '#ffd2a4'), cloudDark: C('#aab6c4', '#a3808a') }
const SUN = [new Vector3(12, 22, 14).normalize(), new Vector3(-20, 2, 8).normalize()] as const // where you see it
const LAMP = [new Vector3(14, 22, 16), new Vector3(-24, 10, 9.6)] as const // where the light comes from
const LIGHT = C('#fff1dc', '#ffb274'), HAZE = C('#cddde4', '#f3b981')

const vertexShader = `
  varying vec3 ray;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    ray = world.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * world;
    gl_Position.z = gl_Position.w; // always behind everything else
  }`
const fragmentShader = `
  uniform vec3 zenith, middle, horizon, below, sunColor, cloudLight, cloudDark, sun;
  uniform sampler2D clouds; uniform float clock;
  varying vec3 ray;
  void main() {
    vec3 d = normalize(ray); float up = max(d.y, 0.0);
    vec3 c = mix(horizon, middle, smoothstep(0.0, 0.22, up));
    c = mix(c, zenith, smoothstep(0.15, 0.85, up));
    float toSun = max(dot(d, sun), 0.0);
    c += sunColor * (pow(toSun, 8.0) * 0.14 + pow(toSun, 60.0) * 0.22);
    // clouds, drifting with the clock
    vec2 p = d.xz * 0.1 / (up + 0.13) + vec2(clock * 0.0016, clock * 0.0007);
    float puff = textureLod(clouds, p, 0.0).r * 0.7 + textureLod(clouds, p * 2.7 + 0.3 - clock * 0.0005, 0.0).r * 0.3;
    float thick = smoothstep(0.53, 0.72, puff) * smoothstep(0.015, 0.14, up);
    float shade = textureLod(clouds, p + sun.xz * 0.012, 0.0).r - textureLod(clouds, p, 0.0).r;
    c = mix(c, mix(cloudDark, cloudLight, clamp(0.7 - shade * 3.0 + pow(toSun, 4.0) * 0.3, 0.0, 1.0)), thick * 0.85);
    c += sunColor * smoothstep(0.9991, 0.9996, toSun) * 4.0;
    c = mix(c, below, clamp(-d.y / 0.08, 0.0, 1.0));
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2))) * 43758.5) - 0.5) / 255.0; // hides colour bands
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

// The sky, the sun and the reflections. Pressing the button slides "dusk" between 0 and 1 over three seconds
// and everything here follows it.
export default function Sky({ night, mats, phone }: { night: boolean; mats: Mats; phone: boolean }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene)
  const lamp = useRef<DirectionalLight>(null), fill = useRef<HemisphereLight>(null), fog = useRef<Fog>(null)

  const { material, sphere, backdrop, maker } = useMemo(() => {
    const uniforms: Record<string, { value: unknown }> = { clouds: { value: mats.clouds }, clock, sun: { value: new Vector3() } }
    for (const key of Object.keys(COLORS)) uniforms[key] = { value: new Color() }
    const material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: BackSide, depthWrite: false, fog: false })
    const sphere = new SphereGeometry(400, 48, 32)
    // A second scene holding only the sky, photographed to make reflections.
    const backdrop = new Scene()
    const ball = new Mesh(sphere, material)
    ball.frustumCulled = false
    backdrop.add(ball)
    return { material, sphere, backdrop, maker: new PMREMGenerator(gl) }
  }, [gl, mats])

  useEffect(() => {
    const tween = gsap.to(dusk, { value: night ? 1 : 0, duration: calm() ? 0.01 : 3, ease: 'sine.inOut' })
    return () => { tween.kill() }
  }, [night])

  const photo = useRef<{ at: number; target: WebGLRenderTarget | null }>({ at: -1, target: null })

  useFrame((_, dt) => {
    if (!calm()) clock.value += Math.min(dt, 0.1)
    const d = dusk.value, u = material.uniforms, p = photo.current
    if (p.at !== d || !p.target) {
      for (const [key, [a, b]] of Object.entries(COLORS)) (u[key].value as Color).lerpColors(a, b, d)
      ;(u.sun.value as Vector3).lerpVectors(SUN[0], SUN[1], d).normalize()
      lamp.current!.position.lerpVectors(LAMP[0], LAMP[1], d)
      lamp.current!.color.lerpColors(LIGHT[0], LIGHT[1], d)
      lamp.current!.intensity = MathUtils.lerp(2.5, 2.1, d)
      fill.current!.intensity = 0.75 * d
      fog.current!.color.lerpColors(HAZE[0], HAZE[1], d)
      fog.current!.far = MathUtils.lerp(200, 180, d)
      scene.environmentIntensity = MathUtils.lerp(0.8, 0.85, d)
      setLights(mats, d)
      // New reflections every few steps, so they change smoothly without slowing the page.
      if (!p.target || d === 0 || d === 1 || Math.abs(d - p.at) > (phone ? 0.2 : 0.06)) {
        const fresh = maker.fromScene(backdrop, 0, 0.1, 1000)
        scene.environment = fresh.texture
        p.target?.dispose()
        p.target = fresh
        p.at = d
      }
    }
  })

  return (
    <>
      <mesh geometry={sphere} material={material} frustumCulled={false} raycast={() => null} renderOrder={-1} />
      <fog ref={fog} attach="fog" args={['#cddde4', 45, 200]} />
      <hemisphereLight ref={fill} args={['#ffe0c2', '#7a6552', 0]} />
      <directionalLight ref={lamp} castShadow position={[14, 22, 16]} shadow-mapSize={phone ? [1024, 1024] : [3072, 3072]} shadow-bias={-0.0003} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-19, 19, 19, -19, 1, 75]} />
      </directionalLight>
    </>
  )
}
