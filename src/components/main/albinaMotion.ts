import type { AlbinaPose } from './drawAlbina'
import { gait, poses, timings, type BodyPose } from './albinaPoses'

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const blendBody = (a: BodyPose, b: BodyPose, t: number): BodyPose => ({
  hipX: mix(a.hipX, b.hipX, t), hipY: mix(a.hipY, b.hipY, t), tilt: mix(a.tilt, b.tilt, t),
  elbow: [mix(a.elbow[0], b.elbow[0], t), mix(a.elbow[1], b.elbow[1], t)],
  wrist: [mix(a.wrist[0], b.wrist[0], t), mix(a.wrist[1], b.wrist[1], t)],
  left: [mix(a.left[0], b.left[0], t), mix(a.left[1], b.left[1], t), mix(a.left[2], b.left[2], t)],
  right: [mix(a.right[0], b.right[0], t), mix(a.right[1], b.right[1], t), mix(a.right[2], b.right[2], t)],
})

function gaitAt(phase: number): BodyPose {
  const frame = ((phase / (Math.PI * 2) * gait.length) % gait.length + gait.length) % gait.length
  const i = Math.floor(frame), f = frame - i
  const a = gait[i], b = gait[(i + 1) % gait.length]
  const body = blendBody(a, b, ease(f))
  for (const side of ['left', 'right'] as const) {
    const planted = a[side][1] === b[side][1] && a[side][2] === 0 && b[side][2] === 0
    const t = planted ? f : ease(f)
    body[side] = [mix(a[side][0], b[side][0], t), mix(a[side][1], b[side][1], t), mix(a[side][2], b[side][2], t)]
  }
  return body
}

export class AlbinaMotion {
  x = 23
  y: number
  direction = 1
  state: 'idle' | 'hover' | 'walk' | 'turn' | 'drag' | 'flight' | 'land' = 'idle'
  pose: AlbinaPose = {
    phase: 0, walk: 0, blink: 0, gaze: 0, sway: 0, hang: 0,
    land: 0, reach: 0, handX: -15, handY: -49, turn: 1, body: { ...poses.idle },
  }

  private width: number
  private height: number
  private over = false
  private engaged = false
  private edgeWait = false
  private pointerX = 0
  private pointerY = 0
  private vx = 0
  private vy = 0
  private walkSpeed = 0
  private phase = 0
  private flightTime = 0
  private landTime = 0
  private blinkIn = 2.7
  private blinkTime = -1
  private currentBody: BodyPose = { ...poses.idle }
  private grabPointerX = 0
  private grabPointerY = 0
  private grabX = 0
  private grabY = 0
  private dragAge = 0
  private lastReduced = false
  private turnTime = 0
  private releaseLift = 0
  private flightStart: BodyPose = { ...poses.idle }
  private grabBody: BodyPose = { ...poses.idle }
  private jumping = false
  private walkStartTime = 1
  private armLift = 0

  constructor(width: number, height: number) {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.x = 23
    this.y = this.height
    this.pose.body = { ...poses.idle }
  }

  private minX() { return Math.min(23, this.width / 2) }
  private maxX() { return Math.max(this.minX(), this.width - this.minX()) }
  private boundX(x: number) { return clamp(x, this.minX(), this.maxX()) }
  private minY() { return Math.min(131, this.height) }
  private boundY(y: number) { return clamp(y, this.minY(), this.height) }

  resize(width: number, height: number) {
    const oldHeight = this.height
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.x = this.boundX(this.x)
    if (this.state !== 'drag') this.y = this.boundY(this.y + this.height - oldHeight)
    else this.y = this.boundY(this.y)
  }

  hover(over: boolean, x: number, y: number) {
    this.pointerX = x
    this.pointerY = y
    const wasOver = this.over
    this.over = over
    if (over) {
      this.engaged = true
      if (this.state === 'walk' || this.state === 'idle' || this.state === 'turn') {
        this.state = 'hover'
        this.walkSpeed = 0
      }
    } else if (wasOver && this.state === 'hover') {
      if (this.edgeWait) {
        this.direction *= -1
        this.edgeWait = false
        this.turnTime = timings.turn
        this.state = 'turn'
      } else {
        this.state = 'walk'
        this.walkStartTime = 0
      }
    }
  }

  grab(x: number, y: number) {
    this.pointerX = x
    this.pointerY = y
    this.over = true
    this.engaged = true
    this.state = 'drag'
    this.walkSpeed = 0
    this.grabPointerX = x
    this.grabPointerY = y
    this.grabX = this.x
    this.grabY = this.y
    this.grabBody = { ...this.currentBody }
    this.dragAge = 0
    this.armLift = 0
    this.vx = this.vy = 0
    this.turnTime = 0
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
      this.currentBody = blendBody(this.currentBody, poses.recover, 0.15)
      return
    }
    this.state = 'flight'
    this.flightTime = 0
    this.releaseLift = this.height - this.y
    this.flightStart = { ...this.currentBody }
    this.jumping = false
    this.vx = clamp(this.vx * 0.22, -24, 24)
    const lift = Math.max(0, this.height - this.y)
    this.vy = clamp(this.vy, -Math.sqrt(2 * 420 * Math.max(lift, 9)), -90)
  }

  jump() {
    if (this.state === 'drag' || this.state === 'flight') return
    if (this.lastReduced) return
    this.state = 'flight'
    this.flightTime = 0
    this.releaseLift = 0
    this.flightStart = { ...this.currentBody }
    this.jumping = true
    this.vx = this.direction * 12
    this.vy = -timings.jumpSpeed * 0.55
  }

  step(dt: number, reduced: boolean) {
    if (!Number.isFinite(dt) || dt <= 0) return
    this.lastReduced = reduced
    let remaining = Math.min(dt, 0.15)
    while (remaining > 0) {
      const part = Math.min(remaining, 1 / 120)
      this.advance(part, reduced)
      remaining -= part
    }
  }

  private advance(dt: number, reduced: boolean) {
    if (reduced && this.state === 'walk') {
      this.state = 'idle'
      this.walkSpeed = 0
    }
    if (reduced && this.state === 'turn') {
      this.state = 'hover'
      this.turnTime = 0
    }
    let walk = 0, hang = 0, land = 0, reach = 0
    let targetBody: BodyPose = this.currentBody
    if (this.state === 'drag') {
      this.dragAge += dt
      const scale = 120 / 1160
      const dx = this.pointerX - this.grabPointerX
      const dy = this.pointerY - this.grabPointerY
      const edgeLift = ease(-dy / 16)
      const desiredArmLift = ease(-dy / 45)
      this.armLift += clamp(desiredArmLift - this.armLift, -4 * dt, 3 * dt)
      const lift = this.armLift
      const desiredX = this.boundX(this.grabX + dx)
      const desiredY = this.boundY(this.grabY + dy * 0.65)
      const oldX = this.x, oldY = this.y
      const inner = this.direction > 0
        ? mix(this.minX(), Math.min(this.maxX(), 51), edgeLift)
        : mix(this.maxX(), Math.max(this.minX(), this.maxX() - 28), edgeLift)
      const safeX = this.direction > 0 ? Math.max(desiredX, inner) : Math.min(desiredX, inner)
      this.x += clamp(safeX - this.x, -170 * dt, 170 * dt)
      this.y += clamp(desiredY - this.y, -190 * dt, 190 * dt)
      this.x = this.boundX(this.x)
      this.y = this.boundY(this.y)
      this.vx = clamp((this.x - oldX) / dt, -130, 130)
      this.vy = clamp((this.y - oldY) / dt, -190, 190)
      const shoulder = this.shoulder(this.currentBody)
      const rawX = 870 + (this.pointerX - this.x) / (scale * this.direction)
      const rawY = 1207 + (this.pointerY - this.y) / scale
      let armPose: BodyPose
      if (lift < 0.34) armPose = blendBody(poses.hover, poses.sweep, lift / 0.34)
      else if (lift < 0.7) armPose = blendBody(poses.sweep, poses.extend, (lift - 0.34) / 0.36)
      else armPose = blendBody(poses.extend, poses.reach, (lift - 0.7) / 0.3)
      const authoredWrist = armPose.wrist
      const wrist = this.constrainWrist(
        mix(rawX, authoredWrist[0], lift * 0.8),
        mix(rawY, authoredWrist[1], lift * 0.8),
        shoulder,
      )
      const poised = blendBody(this.grabBody, armPose, 0.28)
      const suspended = blendBody(poised, poses.suspended, lift * 0.8)
      const dynamicPose = { ...suspended, wrist, elbow: this.elbowFor(wrist, shoulder, this.grabBody.elbow) }
      const edgeReserve = this.direction > 0
        ? clamp((this.x - this.minX()) / 28, 0, 1)
        : clamp((this.maxX() - this.x) / 28, 0, 1)
      const sideGesture = Math.min(Math.abs(dx) / 36, 1) * Math.max(edgeReserve, 0.5)
      const gesture = ease(Math.max(lift * (0.65 + edgeReserve * 0.35), sideGesture))
      targetBody = blendBody(this.grabBody, dynamicPose, gesture)
      reach = clamp(this.dragAge / 0.09, 0, 1)
      hang = clamp((this.height - this.y) / 18, 0, 1)
    } else if (this.state === 'flight') {
      this.flightTime += dt
      if (reduced) {
        this.y = this.height
        this.vx = this.vy = 0
        this.state = 'land'
        this.landTime = 0
      } else {
        this.x = this.boundX(this.x + this.vx * dt)
        this.vx *= Math.exp(-2.4 * dt)
        this.vy += timings.gravity * 0.42 * dt
        this.y += this.vy * dt
        if (this.y < this.minY()) { this.y = this.minY(); this.vy = Math.max(0, this.vy) }
        if (!this.jumping && this.releaseLift > 10) {
          if (this.flightTime < 0.08) targetBody = blendBody(this.flightStart, poses.release, ease(this.flightTime / 0.08))
          else if (this.flightTime < 0.18) targetBody = blendBody(poses.release, poses.extend, ease((this.flightTime - 0.08) / 0.1))
          else if (this.flightTime < 0.3) targetBody = blendBody(poses.extend, poses.sweep, ease((this.flightTime - 0.18) / 0.12))
          else if (this.flightTime < 0.42) targetBody = blendBody(poses.sweep, poses.falling, ease((this.flightTime - 0.3) / 0.12))
          else targetBody = poses.falling
        } else if (this.jumping && this.flightTime < 0.12) {
          targetBody = blendBody(this.flightStart, poses.takeoff, ease(this.flightTime / 0.12))
        } else if (this.jumping && this.flightTime < 0.26) {
          targetBody = blendBody(poses.takeoff, poses.falling, ease((this.flightTime - 0.12) / 0.14))
        } else {
          targetBody = this.jumping || this.releaseLift > 10 ? poses.falling : blendBody(this.flightStart, poses.falling, ease(this.flightTime / 0.12))
        }
        hang = clamp((this.height - this.y) / 18, 0, 1)
        if (this.vy > 0 && this.y < this.height && this.height - this.y < 28) {
          targetBody = blendBody(targetBody, poses.contact, ease((28 - (this.height - this.y)) / 28))
        }
        if (this.y >= this.height && this.vy >= 0 && this.flightTime > 0.1) {
          this.y = this.height
          this.state = 'land'
          this.landTime = 0
          this.vx = this.vy = 0
          targetBody = poses.contact
        }
      }
    } else if (this.state === 'land') {
      this.landTime += dt
      if (this.landTime < timings.impact) {
        targetBody = blendBody(poses.contact, poses.compress, ease(this.landTime / timings.impact))
        land = ease(this.landTime / timings.impact)
      } else if (this.landTime < timings.impact + timings.hold) {
        targetBody = poses.compress
        land = 1
      } else if (this.landTime < timings.impact + timings.hold + timings.recover) {
        const recovery = this.landTime - timings.impact - timings.hold
        const split = timings.recover * 0.7
        targetBody = recovery < split
          ? blendBody(poses.compress, poses.recover, ease(recovery / split))
          : blendBody(poses.recover, poses.idle, ease((recovery - split) / (timings.recover - split)))
        land = 1 - ease(recovery / timings.recover)
      } else {
        targetBody = poses.idle
        this.state = 'walk'
        this.walkSpeed = 0
        this.edgeWait = false
        this.walkStartTime = 0
      }
    } else if (this.state === 'turn') {
      this.turnTime = Math.max(0, this.turnTime - dt)
      const t = 1 - this.turnTime / timings.turn
      targetBody = t < 0.5 ? blendBody(poses.hover, poses.turn, ease(t * 2)) : blendBody(poses.turn, poses.idle, ease((t - 0.5) * 2))
      if (this.turnTime <= 0) {
        this.state = 'walk'
        this.walkStartTime = 0
      }
    } else if (this.state === 'walk') {
      this.walkStartTime += dt
      const edge = this.direction > 0 ? this.maxX() : this.minX()
      const distance = Math.abs(edge - this.x)
      const desired = Math.min(timings.speed * 0.9, Math.sqrt(2 * 70 * distance))
      this.walkSpeed += clamp(desired - this.walkSpeed, -70 * dt, 70 * dt)
      const travel = Math.min(distance, this.walkSpeed * dt)
      this.x = this.boundX(this.x + this.direction * travel)
      this.phase = (this.phase + travel * Math.PI * 2 / timings.stride) % (Math.PI * 2)
      this.pose.phase = this.phase
      walk = this.walkSpeed / (timings.speed * 0.9)
      targetBody = gaitAt(this.phase)
      if (this.walkStartTime < 0.16) targetBody = blendBody(this.currentBody, targetBody, ease(this.walkStartTime / 0.16))
      if (distance - travel <= 0.1) {
        this.x = edge
        this.walkSpeed = 0
        this.edgeWait = true
        this.state = 'idle'
        targetBody = poses.idle
      }
    } else if (this.state === 'hover') {
      targetBody = poses.hover
      reach = 0.24
    } else {
      targetBody = poses.idle
      if (this.engaged && !this.edgeWait && !reduced) this.state = 'hover'
    }

    if (this.state === 'drag') {
      this.currentBody = targetBody
    } else if (this.state === 'flight' || this.state === 'land' || this.state === 'walk') {
      this.currentBody = targetBody
    } else {
      this.currentBody = blendBody(this.currentBody, targetBody, 1 - Math.exp(-dt * 10))
    }
    this.pose.body = this.currentBody
    this.pose.phase = this.phase
    this.pose.walk = mix(this.pose.walk, walk, 1 - Math.exp(-dt * 12))
    this.pose.hang = mix(this.pose.hang, hang, 1 - Math.exp(-dt * 14))
    this.pose.land = land
    this.pose.reach = mix(this.pose.reach, reach, 1 - Math.exp(-dt * 14))
    this.pose.turn = this.state === 'turn' ? 1 - this.turnTime / timings.turn : 1
    this.pose.gaze = this.over ? clamp((this.pointerX - this.x) / 45, -1, 1) : 0
    this.pose.sway = mix(this.pose.sway, clamp(-this.vx / 130, -1, 1), 1 - Math.exp(-dt * 9))
    if (reduced && this.state !== 'drag') {
      this.pose.walk = this.pose.hang = this.pose.land = this.pose.reach = this.pose.sway = this.pose.gaze = 0
      this.pose.body = { ...poses.idle }
      this.currentBody = this.pose.body
    }
    this.updateBlink(dt, reduced)
  }

  private shoulder(body: BodyPose): [number, number] {
    const c = Math.cos(body.tilt), s = Math.sin(body.tilt)
    return [870 + body.hipX - 80 * c + 208 * s, 510 + body.hipY - 80 * s - 208 * c]
  }

  private constrainWrist(x: number, y: number, shoulder: [number, number]): [number, number] {
    const high = y < shoulder[1] + 30
    const minX = shoulder[0] - 330
    const maxX = shoulder[0] - (high ? 160 : 18)
    x = clamp(x, minX, maxX)
    y = clamp(y, shoulder[1] - 180, shoulder[1] + 280)
    if (high) {
      const dx = x - shoulder[0]
      const vertical = Math.sqrt(Math.max(0, 418 * 418 - dx * dx))
      y = clamp(y, shoulder[1] - vertical, shoulder[1] + vertical)
      return [x, y]
    }
    let dx = x - shoulder[0], dy = y - shoulder[1]
    const d = Math.hypot(dx, dy)
    if (d > 418) { x = shoulder[0] + dx * 418 / d; y = shoulder[1] + dy * 418 / d }
    return [x, y]
  }

  private elbowFor(wrist: [number, number], shoulder: [number, number], previous: [number, number]): [number, number] {
    const dx = wrist[0] - shoulder[0], dy = wrist[1] - shoulder[1]
    const d = Math.max(1, Math.min(425, Math.hypot(dx, dy)))
    const upper = 207, lower = 219
    const along = clamp((upper * upper - lower * lower + d * d) / (2 * d), 0, upper)
    const height = Math.sqrt(Math.max(0, upper * upper - along * along))
    const ux = dx / d, uy = dy / d
    const a: [number, number] = [shoulder[0] + ux * along - uy * height, shoulder[1] + uy * along + ux * height]
    const b: [number, number] = [shoulder[0] + ux * along + uy * height, shoulder[1] + uy * along - ux * height]
    const high = wrist[1] < shoulder[1] + 30
    const validA = !high || a[0] <= shoulder[0] - 120
    const validB = !high || b[0] <= shoulder[0] - 120
    const candidate = validA && validB
      ? (Math.hypot(a[0] - previous[0], a[1] - previous[1]) < Math.hypot(b[0] - previous[0], b[1] - previous[1]) ? a : b)
      : validA ? a : validB ? b
        : (a[0] < b[0] ? a : b)
    return [clamp(candidate[0], shoulder[0] - 215, shoulder[0] - (high ? 120 : -25)), candidate[1]]
  }

  private updateBlink(dt: number, reduced: boolean) {
    if (reduced) { this.pose.blink = 0; return }
    this.blinkIn -= dt
    if (this.blinkIn <= 0 && this.blinkTime < 0) { this.blinkTime = 0; this.blinkIn = 3.2 }
    if (this.blinkTime >= 0) {
      this.blinkTime += dt
      if (this.blinkTime >= 0.19) this.blinkTime = -1
    }
    this.pose.blink = this.blinkTime < 0 ? 0 : Math.sin(Math.PI * this.blinkTime / 0.19)
  }
}
