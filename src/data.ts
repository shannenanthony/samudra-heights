// All the sample sales data lives here. Change this file to change the building.
export type Status = 'available' | 'reserved' | 'sold'
export type Flat = { id: string; type: '2 BHK' | '3 BHK'; area: number; facing: string; price: string; status: Status }
export type Floor = { index: number; number: number; flats: Flat[] }

export const FLOOR_COUNT = 14
export const FLOOR_HEIGHT = 0.8
export const BASE_HEIGHT = 1.1 // the lobby under the first floor

// One letter per flat, from floor 1 up. a = available, r = reserved, s = sold
const PATTERN = ['ss', 'sr', 'as', 'sa', 'ra', 'ss', 'aa', 'sr', 'as', 'ra', 'aa', 'sa', 'ar', 'aa']
const STATUS: Record<string, Status> = { a: 'available', r: 'reserved', s: 'sold' }

const price = (base: number, floor: number) => `₹${(base + floor * 0.03).toFixed(2)} Cr`

export const FLOORS: Floor[] = PATTERN.map((code, index) => {
  const number = index + 1
  return {
    index,
    number,
    flats: [
      { id: `${number}01`, type: '3 BHK', area: 1180, facing: 'West, sea view', price: price(3.1, number), status: STATUS[code[0]] },
      { id: `${number}02`, type: '2 BHK', area: 860, facing: 'East, garden view', price: price(2.2, number), status: STATUS[code[1]] },
    ],
  }
})

export type Filter = 'all' | 'available' | '2 BHK' | '3 BHK'

export const matches = (flat: Flat, filter: Filter) =>
  filter === 'all' || (flat.status === 'available' && (filter === 'available' || flat.type === filter))

export const floorY = (index: number) => BASE_HEIGHT + index * FLOOR_HEIGHT
