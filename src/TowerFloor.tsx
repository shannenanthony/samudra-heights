import { memo } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { floorY, matches, type Filter, type Floor } from './data'
import { bathShape, bush, doorShape, edgeShape, finShape, frameShape, glassShape, noise, oakShape, railMetal, railShape, roomLooks, slabShape, tvShape, wallShape } from './geometry'
import type { Mats } from './materials'
import type { Furniture } from './models'
import { calm } from './motion'
import { useLift, useShell } from './useFloor'

type Props = { floor: Floor; openFloor: number | null; hover: boolean; filter: Filter; mats: Mats; furniture: Furniture; onHover: (index: number | null) => void; onSelect: (index: number) => void }

function TowerFloor({ floor, openFloor, hover, filter, mats, furniture, onHover, onSelect }: Props) {
  const open = openFloor === floor.index
  const group = useLift(floor.index, openFloor)
  const { shell, behind, inside } = useShell(open)
  const lit = filter !== 'all' && floor.flats.some((flat) => matches(flat, filter))
  const look = roomLooks[Math.floor(noise(floor.index + 2) * 4)]

  const over = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (e.pointerType === 'mouse') onHover(floor.index) }
  // e.delta is how far the mouse moved, so dragging to rotate never counts as a click.
  const click = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta < 5) onSelect(floor.index) }

  return (
    <group ref={group} position={[0, floorY(floor.index), 0]} scale={calm() ? 1 : 0.001} onPointerOver={over} onPointerOut={() => onHover(null)} onClick={click}>
      <mesh geometry={slabShape} material={mats.plaster} castShadow receiveShadow />
      <mesh geometry={oakShape} material={mats.oak} receiveShadow />
      <mesh geometry={wallShape} material={mats.wall} castShadow={open} receiveShadow />
      <mesh geometry={railShape} material={mats.rail} />
      <mesh geometry={railMetal} material={mats.frame} castShadow />
      <mesh geometry={furniture.patio} material={mats.furniture} castShadow raycast={() => null} />
      <mesh geometry={edgeShape} material={mats.edge} visible={hover && !open} raycast={() => null} />
      {[-1.22, 1.22].map((x, i) => noise(floor.index * 5 + i) < 0.65 && (
        <mesh key={x} geometry={bush} material={mats.leaves} position={[x, 0.02, 2.95]} scale={0.5} castShadow />
      ))}

      <mesh ref={inside} visible={false} geometry={furniture.rooms} material={mats.furniture} castShadow receiveShadow raycast={() => null}>
        <mesh raycast={() => null} geometry={doorShape} material={mats.wood} castShadow />
        <mesh raycast={() => null} geometry={bathShape} material={mats.bath} receiveShadow />
        <mesh raycast={() => null} geometry={tvShape} material={mats.carDark} castShadow />
      </mesh>
      <group ref={behind} position-y={0.06}>
        {look.rooms.map((shape, i) => <mesh key={i} geometry={shape} material={mats.rooms[floor.index * 2 + i]} />)}
        <mesh geometry={look.curtains} material={mats.curtain} />
        <mesh geometry={finShape} material={mats.wood} castShadow receiveShadow />
      </group>
      <group ref={shell} position-y={0.05}>
        <mesh geometry={glassShape} material={lit ? mats.glassLit : filter !== 'all' ? mats.glassFaded : mats.glass} />
        <mesh geometry={frameShape} material={mats.frame} castShadow />
      </group>
    </group>
  )
}
export default memo(TowerFloor)
