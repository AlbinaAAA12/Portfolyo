import type { AlbinaPose } from './drawAlbina'

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const approach = (n: number, target: number, rate: number, dt: number) =>
  target + (n - target) * Math.exp(-rate * dt)

/** Coordinates are canvas pixels, with the feet at (x, y). */
export class AlbinaMotion {
  x = 90
  y: number
  direction = 1
  state: 'idle' | 'walk' | 'drag' | 'flight' | 'land' = 'idle'
  pose: AlbinaPose = {
    phase: 0, walk: 0, blink: 0, gaze: 0, sway: 0, hang: 0,
    land: 0, reach: 0, handX: 24, handY: -43,
  }

  private width: number
  private height: number
  private over = false
  private pointerX = 0
  private pointerY = 0
  private vx = 0
  private vy = 0
  private pause = 1.15
  private landTime = 0
  private clock = 0
  private blinkIn = 2.7
  private blinkTime = -1
  private dragAge = 0
  private grabPointerX = 0
  private grabPointerY = 0
  private grabOffsetX = 0
  private grabOffsetY = 0
  private lastReduced = false

  constructor(width: number, height: number) {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.x = this.boundX(90)
    this.y = this.height
  }

  private boundX(x: number) {
    const inset = Math.min(34, this.width / 2)
    return clamp(x, inset, this.width - inset)
  }

  private boundY(y: number) {
    return clamp(y, Math.min(130, this.height), this.height)
  }

  resize(width: number, height: number) {
    const oldHeight = this.height
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.x = this.boundX(this.x)
    this.y = this.boundY(this.y + this.height - oldHeight)
  }

  hover(over: boolean, x: number, y: number) {
    this.over = over
    this.pointerX = x
    this.pointerY = y
    if (over && this.state === 'walk') this.state = 'idle'
  }

  grab(x: number, y: number) {
    this.pointerX = x
    this.pointerY = y
    this.over = true
    this.state = 'drag'
    this.dragAge = 0
    this.grabPointerX = x
    this.grabPointerY = y
    this.grabOffsetX = this.x - x
    this.grabOffsetY = this.y - y
    this.vy = 0
  }

  move(x: number, y: number) {
    this.pointerX = x
    this.pointerY = y
  }

  release() {
    if (this.state !== 'drag') return
    this.over = false
    if (this.lastReduced) {
      this.y = this.height
      this.vx = this.vy = 0
      this.state = 'idle'
      this.pause = 1.2
      return
    }
    this.state = 'flight'
    this.vx = clamp(this.vx, -85, 85)
    this.vy = this.y >= this.height - 0.5 ? -310 : clamp(this.vy * 0.45, -160, -70)
  }

  jump() {
    if (this.state === 'drag' || this.state === 'flight') return
    if (this.lastReduced) {
      this.pause = 1.2
      return
    }
    this.state = 'flight'
    this.vx = this.direction * 28
    this.vy = -330
    this.y = Math.min(this.y, this.height)
  }

  step(dt: number, reduced: boolean) {
    if (!Number.isFinite(dt) || dt <= 0) return
    this.lastReduced = reduced
    // Small integration steps keep contact and gesture response stable across refresh rates.
    let remaining = Math.min(dt, 0.15)
    while (remaining > 0) {
      const slice = Math.min(remaining, 1 / 120)
      this.advance(slice, reduced)
      remaining -= slice
    }
  }

  private advance(dt: number, reduced: boolean) {
    this.clock += dt
    const p = this.pose
    let walk = 0, hang = 0, land = 0, reach = 0, sway = 0
    let handX = 24, handY = -43

    if (this.state === 'drag') {
      this.dragAge += dt
      const lift = reduced ? 1 : clamp(this.dragAge / 0.08, 0, 1)
      // Follow the grip with a little trailing motion, bounded independently of pointer speed.
      const travel = Math.hypot(this.pointerX - this.grabPointerX, this.pointerY - this.grabPointerY)
      const t = clamp(travel / 36, 0, 1)
      const blend = t * t * (3 - 2 * t)
      const offsetX = this.grabOffsetX * (1 - blend) - this.direction * 23 * blend
      const offsetY = this.grabOffsetY * (1 - blend) + 124 * blend
      const targetX = this.boundX(this.pointerX + offsetX)
      const targetY = this.boundY(this.pointerY + offsetY)
      const oldX = this.x, oldY = this.y
      let nextX = approach(this.x, targetX, 22, dt)
      let nextY = approach(this.y, targetY, 22, dt)
      const lagX = nextX - targetX, lagY = nextY - targetY
      const lagScale = Math.min(1, 4 / (Math.hypot(lagX, lagY) || 1))
      nextX = targetX + lagX * lagScale
      nextY = targetY + lagY * lagScale
      // Project the shoulder into the wrist's reachable circle when canvas edges intervene.
      const shoulderX = nextX + this.direction * 12
      const shoulderY = nextY - 78
      const rx = shoulderX - this.pointerX, ry = shoulderY - this.pointerY
      const distance = Math.hypot(rx, ry)
      if (distance > 46) {
        nextX += rx * (46 / distance - 1) * blend
        nextY += ry * (46 / distance - 1) * blend
      }
      this.x = this.boundX(nextX)
      this.y = this.boundY(nextY)
      this.vx = clamp((this.x - oldX) / dt, -85, 85)
      this.vy = clamp((this.y - oldY) / dt, -160, 160)
      const hx = (this.pointerX - this.x) * this.direction
      const hy = this.pointerY - this.y
      // Limit the wrist to a reachable arc around the shoulder.
      const ax = hx - 12, ay = hy + 78
      const scale = Math.min(1, 49 / (Math.hypot(ax, ay) || 1))
      handX = 12 + ax * scale
      handY = Math.max(-125, -78 + ay * scale)
      if (handY < -90) handX = clamp(handX, 10, 29)
      reach = lift
      hang = lift * clamp((this.height - this.y + 12) / 35, 0, 1)
      sway = clamp(-this.vx * this.direction / 170, -1, 1)
    } else if (this.state === 'flight') {
      if (reduced) {
        this.y = this.height
        this.vx = this.vy = 0
        this.state = 'idle'
        this.pause = 1.2
      } else {
        const nextX = this.x + this.vx * dt
        this.x = this.boundX(nextX)
        if (this.x !== nextX) this.vx = 0
        this.vx *= Math.exp(-1.5 * dt)
        this.vy += 850 * dt
        this.y += this.vy * dt
        if (this.y < Math.min(120, this.height)) {
          this.y = Math.min(120, this.height)
          this.vy = Math.max(0, this.vy)
        }
        hang = clamp((this.height - this.y) / 35, 0, 0.75)
        sway = clamp(-this.vx * this.direction / 120, -1, 1)
        if (this.y >= this.height && this.vy >= 0) {
          this.y = this.height
          this.state = 'land'
          this.landTime = 0
          this.vx = this.vy = 0
        }
      }
    } else if (this.state === 'land') {
      this.landTime += dt
      const t = this.landTime
      land = t < 0.09 ? Math.sin(t / 0.09 * Math.PI / 2) :
        Math.pow(Math.max(0, 1 - (t - 0.09) / 0.28), 2)
      if (t >= 0.37 || reduced) {
        this.state = 'idle'
        this.pause = 1.1
        land = 0
      }
    } else if (!reduced && !this.over) {
      if (this.pause > 0) {
        this.pause -= dt
        this.state = 'idle'
      } else {
        this.state = 'walk'
        const oldX = this.x
        this.x = this.boundX(this.x + this.direction * 50 * dt)
        p.phase = (p.phase + Math.abs(this.x - oldX) * Math.PI * 2 / 56) % (Math.PI * 2)
        walk = 1
        if (this.x === this.boundX(this.direction > 0 ? this.width : 0)) {
          this.direction *= -1
          this.state = 'idle'
          this.pause = 1.15
        }
      }
    } else {
      this.state = 'idle'
      if (reduced) this.pause = 1.15
    }

    if (this.over && this.state !== 'drag' && this.state !== 'flight' && this.state !== 'land') {
      reach = reduced ? 0 : 0.22
      handX = 32
      handY = -57
    }
    if (this.state === 'idle' && !reduced && !this.over) {
      sway = 0.12 * Math.sin(this.clock * 2.2)
    }
    const gaze = this.over || this.state === 'drag'
      ? clamp((this.pointerX - this.x) * this.direction / 55, -1, 1) : 0
    if (reduced) {
      this.blinkTime = -1
      this.blinkIn = 2.7
    } else {
      this.blinkIn -= dt
      if (this.blinkIn <= 0 && this.blinkTime < 0) {
        this.blinkTime = 0
        this.blinkIn = 3.1 + 0.7 * Math.sin(this.clock * 1.7)
      }
      if (this.blinkTime >= 0) {
        this.blinkTime += dt
        if (this.blinkTime >= 0.19) this.blinkTime = -1
      }
    }
    p.blink = this.blinkTime < 0 ? 0 : Math.sin(Math.PI * this.blinkTime / 0.19)
    if (reduced && this.state !== 'drag') {
      p.walk = p.hang = p.land = p.reach = p.sway = p.gaze = p.blink = 0
      p.handX = 24
      p.handY = -43
      return
    }
    p.walk = approach(p.walk, walk, 10, dt)
    p.hang = approach(p.hang, hang, 12, dt)
    p.land = land
    p.reach = this.state === 'drag' ? reach : approach(p.reach, reach, 12, dt)
    p.gaze = approach(p.gaze, gaze, 8, dt)
    p.sway = approach(p.sway, sway, 9, dt)
    p.handX = this.state === 'drag' ? handX : approach(p.handX, handX, 15, dt)
    p.handY = this.state === 'drag' ? handY : approach(p.handY, handY, 15, dt)
  }
}
