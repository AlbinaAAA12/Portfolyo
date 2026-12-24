export type Point = { x: number; y: number }
export type Chain = { root: Point; mid: Point; end: Point; angle: number }
export type AlbinaPose = {
  waist: Point; neck: Point; head: Point; headTilt: number
  nearArm: Chain; farArm: Chain; nearLeg: Chain; farLeg: Chain
  blink: number; gaze: number; gazeY: number; smile: number; surprise: number; focus: number
  hair: number; breath: number; walk: number; lift: number; land: number; turn: number; altitude: number
}

const chain = (root: Point, mid: Point, end: Point, angle = 0): Chain => ({ root, mid, end, angle })
const base = (): AlbinaPose => ({
  waist: { x: 0, y: -72 }, neck: { x: 2, y: -98 }, head: { x: 3, y: -106 }, headTilt: 0,
  nearArm: chain({ x: -8, y: -94 }, { x: -13, y: -73 }, { x: -15, y: -54 }),
  farArm: chain({ x: 11, y: -94 }, { x: 18, y: -81 }, { x: 10.1, y: -69 }, .54),
  nearLeg: chain({ x: -5, y: -58 }, { x: -9.6, y: -32 }, { x: -15, y: -8.8 }),
  farLeg: chain({ x: 7, y: -58 }, { x: 6, y: -32 }, { x: 6, y: -8.8 }),
  blink: 0, gaze: 0, gazeY: 0, smile: .22, surprise: 0, focus: 0,
  hair: 0, breath: 0, walk: 0, lift: 0, land: 0, turn: 1, altitude: 0,
})

// Rest and contact poses in model units. Origin is on the floor, y grows down.
export const poses = {
  idle: base(),
  hover: { ...base(), nearArm: chain({ x: -8, y: -94 }, { x: -15, y: -75 }, { x: -19, y: -56 }, .22), smile: .34, headTilt: -.065 },
  lift: {
    ...base(), waist: { x: 0, y: -71 }, neck: { x: 2, y: -96 }, head: { x: 3, y: -105 }, headTilt: -.09,
    nearArm: chain({ x: -9, y: -95 }, { x: -15, y: -113 }, { x: -14, y: -131 }, 3.05),
    farArm: chain({ x: 11, y: -92 }, { x: 20, y: -75 }, { x: 34, y: -62 }, -.8),
    nearLeg: chain({ x: -5, y: -58 }, { x: -6, y: -33 }, { x: -14, y: -11.94 }, .38),
    farLeg: chain({ x: 7, y: -58 }, { x: 10, y: -33 }, { x: 26, y: -32 }, 1.15),
    lift: 1, gaze: -.72, gazeY: -1, smile: .95,
  },
  contact: {
    ...base(), waist: { x: -2, y: -69 }, neck: { x: 4, y: -94 }, head: { x: 8, y: -103 },
    nearArm: chain({ x: -7, y: -91 }, { x: -26, y: -91 }, { x: -43, y: -86 }, 1.1),
    farArm: chain({ x: 13, y: -88 }, { x: 20, y: -69 }, { x: 20, y: -49 }),
    nearLeg: chain({ x: -7, y: -56 }, { x: -10, y: -31 }, { x: -27, y: -12.42 }, .48),
    farLeg: chain({ x: 4, y: -56 }, { x: 19, y: -34 }, { x: 21, y: -8.8 }),
    focus: .77, smile: .04, gazeY: .9,
  },
  landing: {
    ...base(), waist: { x: -6, y: -42 }, neck: { x: 11, y: -65 }, head: { x: 15, y: -75 }, headTilt: .15,
    nearArm: chain({ x: -.6, y: -65 }, { x: -23, y: -68 }, { x: -40, y: -63 }, 1.12),
    farArm: chain({ x: 16.8, y: -58 }, { x: 12, y: -34 }, { x: 6, y: -8 }),
    nearLeg: chain({ x: -11, y: -34 }, { x: -23, y: -2.65 }, { x: -36, y: -13.02 }, 1.06),
    farLeg: chain({ x: 0, y: -33 }, { x: 23, y: -41 }, { x: 21, y: -8.8 }),
    land: 1, focus: .85, smile: .06,
  },
} satisfies Record<string, AlbinaPose>

export const timings = { speed: 48, impact: .24, hold: .32, recover: .84, gravity: 700 }
