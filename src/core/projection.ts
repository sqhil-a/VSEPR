// Projected directions on the worksheet, in clockwise degrees from the right.
// List bonded sites first and lone pairs last, just like the 3D coordinate data.
// Arcs refer to the particular bonds annotated in this projection.
type Direction = [number, ('front' | 'back')?]
type Arc = [start: number, end: number, labelX: number, labelY: number, index?: number]
type Sketch = { sites: Direction[]; arcs: Arc[] }
const top: Direction = [-90],
  bottom: Direction = [90],
  right: Direction = [0]
const behind: Direction = [204, 'back'],
  toward: Direction = [156, 'front']
const square: Direction[] = [behind, [336, 'back'], [24, 'front'], toward]
const base5: Direction[] = [top, bottom, right, behind, toward]
const base6: Direction[] = [top, bottom, ...square]
const lower: Arc = [30, 150, 0, 32]
const across: Arc = [-90, 90, 43, -19]
const upper: Arc = [-90, 0, 40, -22]
const side: [number, number, number, number] = [156, 204, -56, 0]
export const drawings: Record<string, Sketch> = {
  '2-0': { sites: [[180], right], arcs: [[180, 360, 29, -24]] },
  '3-0': { sites: [top, [30], [150]], arcs: [[-90, 30, 42, -12]] },
  '3-1': { sites: [[30], [150], top], arcs: [lower] },
  '4-0': { sites: [top, [195, 'back'], [135, 'front'], [20]], arcs: [[-90, 20, 41, -15]] },
  '4-1': { sites: [[195, 'back'], [135, 'front'], [25], top], arcs: [[25, 135, 10, 34]] },
  '4-2': { sites: [[30], [150], [235, 'back'], [290, 'front']], arcs: [lower] },
  '5-0': { sites: base5, arcs: [upper, [...side, 1]] },
  '5-1': {
    sites: [top, bottom, behind, toward, right],
    arcs: [
      [204, 270, -38, -32],
      [...side, 1],
    ],
  },
  '5-2': { sites: base5, arcs: [upper] },
  '5-3': { sites: base5, arcs: [across] },
  '6-0': { sites: base6, arcs: [[-90, -24, 31, -33]] },
  '6-1': { sites: [top, ...square, bottom], arcs: [[-90, -24, 31, -33], side] },
  '6-2': { sites: [...square, top, bottom], arcs: [side] },
  '6-3': {
    sites: [top, bottom, [24, 'front'], behind, toward, [336, 'back']],
    arcs: [[24, 90, 31, 33]],
  },
  '6-4': { sites: base6, arcs: [[-90, 90, 34, -33]] },
}
export const point = (degrees: number, r: number) => {
  const a = (degrees * Math.PI) / 180
  return [r * Math.cos(a), r * Math.sin(a)]
}
