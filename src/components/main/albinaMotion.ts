import { poses, timings, type AlbinaPose, type Chain, type Point } from './albinaPoses'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
const damp = (a: number, b: number, dt: number, rate = 11) => mix(a, b, 1 - Math.exp(-rate * dt))
const p = (x: number, y: number): Point => ({ x, y })
const chain = (root: Point, mid: Point, end: Point, angle = 0): Chain => ({ root, mid, end, angle })
const chainMix = (a: Chain, b: Chain, t: number): Chain => ({ root: pointMix(a.root, b.root, t), mid: pointMix(a.mid, b.mid, t), end: pointMix(a.end, b.end, t), angle: mix(a.angle, b.angle, t) })
const pointMix = (a: Point, b: Point, t: number): Point => p(mix(a.x, b.x, t), mix(a.y, b.y, t))
const blend = (a: AlbinaPose, b: AlbinaPose, t: number): AlbinaPose => ({
  waist: pointMix(a.waist, b.waist, t), neck: pointMix(a.neck, b.neck, t), head: pointMix(a.head, b.head, t), headTilt: mix(a.headTilt, b.headTilt, t),
  nearArm: chainMix(a.nearArm, b.nearArm, t), farArm: chainMix(a.farArm, b.farArm, t), nearLeg: chainMix(a.nearLeg, b.nearLeg, t), farLeg: chainMix(a.farLeg, b.farLeg, t),
  blink: mix(a.blink, b.blink, t), gaze: mix(a.gaze, b.gaze, t), gazeY: mix(a.gazeY, b.gazeY, t), smile: mix(a.smile, b.smile, t), surprise: mix(a.surprise, b.surprise, t), focus: mix(a.focus, b.focus, t),
  hair: mix(a.hair, b.hair, t), breath: mix(a.breath, b.breath, t), walk: mix(a.walk, b.walk, t), lift: mix(a.lift, b.lift, t), land: mix(a.land, b.land, t), turn: mix(a.turn, b.turn, t), altitude: mix(a.altitude, b.altitude, t),
})

type State = 'idle' | 'walk' | 'grab' | 'lift' | 'hold' | 'land'
const pi = Math.PI
const arc = (v: number) => Math.sin(pi * clamp(v, 0, 1)) ** 2

// Each foot has a succession of world-space contacts. Only the swinging foot
// may change contacts. The initial and final contacts are the relaxed stance.
function walkingPose(origin: number, x: number, goal: number, count: number): AlbinaPose {
  const size = (goal - origin) / count
  const s = clamp((x - origin) / size, 0, count)
  const weight = smooth(s / .95) * smooth((count - s) / .95)
  const beat = Math.cos(pi * s) * Math.sign(size)
  const bob = (Math.cos(2 * pi * s) - 1) * .75
  function leg(near: boolean) {
    const rest = near ? poses.idle.nearLeg : poses.idle.farLeg
    const first = near === (size > 0) ? 0 : 1
    const k = first + 2 * Math.floor((s - first) / 2)
    const v = clamp(s - k, 0, 1)
    const contact = (step: number) => step < 0 ? origin + rest.end.x :
      step >= count - 2 ? goal + rest.end.x : origin + size * (step + 1.5) + (near ? -2 : 2)
    const ankle = p(mix(contact(k - 2), contact(k), smooth(v)) - x, -8.8 - arc(v) * 7.6)
    const hip = pointMix(rest.root, p(near ? -4 : 5, -57.7 + bob), weight)
    // Two-link knee solution in the walking plane with a soft extension limit.
    const dx = ankle.x - hip.x, dy = ankle.y - hip.y
    const d = Math.max(.01, Math.hypot(dx, dy))
    const h = Math.sqrt(Math.max(.4, 25.55 ** 2 - (d / 2) ** 2)) * Math.sign(size)
    const knee = pointMix(rest.mid, p(hip.x + dx / 2 + h * dy / d, hip.y + dy / 2 - h * dx / d), weight)
    return chain(hip, knee, ankle, .43 * Math.sin(2 * pi * v) * arc(v) * Math.sign(size))
  }
  const swing = (near: boolean) => {
    const side = near ? -1 : 1
    const root = p(2 + side * 8, -94 + bob - side * beat * .8)
    const a = side * (.14 - .45 * beat)
    const mid = p(root.x + 19 * Math.sin(a), root.y + 19 * Math.cos(a))
    const b = a + Math.sign(size) * .27
    return chain(root, mid, p(mid.x + 19 * Math.sin(b), mid.y + 19 * Math.cos(b)), -b)
  }
  const upper = blend(poses.idle, {
    ...poses.idle, waist: p(.95 * beat, -72 + bob), neck: p(2.6, -98 + bob * .77),
    head: p(3.9, -106 + bob * .68), headTilt: -.023 * beat,
    nearArm: swing(true), farArm: swing(false), gaze: .64 * Math.sign(size), smile: .34, walk: 1, turn: Math.sign(size),
  }, weight)
  return { ...upper, nearLeg: leg(true), farLeg: leg(false) }
}

// Interpolate the joint angles around the shoulder rather than drawing a
// straight chord through the head as the wrist moves overhead.
function reach(from: Chain, to: Chain, t: number): Chain {
  const segment = (base: Point, a: Point, b: Point, c: Point, d: Point) => {
    let alpha = Math.atan2(a.x - b.x, b.y - a.y)
    if (alpha < -pi / 2) alpha += 2 * pi
    let beta = Math.atan2(c.x - d.x, d.y - c.y)
    if (beta < -pi / 2) beta += 2 * pi
    const r = mix(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(d.x - c.x, d.y - c.y), t)
    const angle = mix(alpha, beta, t)
    return p(base.x - r * Math.sin(angle), base.y + r * Math.cos(angle))
  }
  const root = pointMix(from.root, to.root, t)
  const mid = segment(root, from.root, from.mid, to.root, to.mid)
  return chain(root, mid, segment(mid, from.mid, from.end, to.mid, to.end), mix(from.angle, to.angle, t))
}

export class AlbinaMotion {
  x = 20.25
  y: number
  direction = 1
  state: State = 'idle'
  pose: AlbinaPose = poses.idle
  private width: number
  private height: number
  private pointer = p(0, 0)
  private over = false
  private reduced = false
  private current = poses.idle
  private startPose = poses.idle
  private clock = 0
  private speed = 0
  private origin = 0
  private goal = 0
  private steps = 0
  private drag = p(0, 0)
  private start = p(0, 0)
  private raised = 0
  private extension = 0
  private vx = 0
  private vy = 0
  private swing = 0
  private swingRate = 0
  private joy = 0
  private lag = 0
  private airTime = 0
  private elapsed = 0
  private impact = 0
  private blinkIn = 1.65
  private automatic = false

  constructor(width: number, height: number) {
    this.width = width
    this.height = this.y = height
    this.x = this.bound(this.x)
  }

  private bound(x: number, margin = 20.25) {
    const m = Math.min(margin, this.width / 2)
    return clamp(x, m, this.width - m)
  }

  resize(width: number, height: number) {
    this.width = width
    this.y = clamp(this.y + height - this.height, Math.min(140, height), height)
    this.height = height
    this.x = this.bound(this.x)
    if (this.state === 'walk') this.beginWalk()
  }

  hover(over: boolean, x: number, y: number) {
    this.pointer = p(x, y)
    if (!over && this.over && this.state === 'idle' && !this.reduced) this.beginWalk()
    this.over = over
  }

  private beginWalk() {
    this.origin = this.x
    this.goal = this.bound(this.x > this.width / 2 ? 0 : this.width)
    const distance = Math.abs(this.goal - this.origin)
    if (distance < 12) { this.state = 'idle'; return }
    this.steps = 2 * Math.max(1, Math.round(distance / 46))
    this.state = 'walk'
    this.speed = 0
    this.startPose = this.current
  }

  grab(x: number, y: number) {
    this.over = true
    this.automatic = false
    this.startPose = this.current
    this.start = this.pointer = p(x, y)
    this.drag = p(this.x, this.height - this.y)
    this.raised = this.extension = this.joy = this.speed = 0
    this.vx = this.vy = this.swing = this.swingRate = 0
    this.state = 'grab'
  }

  move(x: number, y: number) { this.pointer = p(x, y) }

  release() {
    if (!this.held()) return
    this.over = this.automatic = false
    this.startPose = this.current
    this.elapsed = 0
    this.impact = smooth((this.height - this.y) / 6) * smooth(this.extension / .8)
    this.airTime = Math.sqrt(2 * Math.max(0, this.height - this.y) / timings.gravity)
    this.vx = clamp(.24 * this.vx, -32, 32)
    this.vy = 0
    this.state = 'land'
  }

  private held() { return this.state === 'grab' || this.state === 'lift' || this.state === 'hold' }

  jump() {
    if (this.reduced || this.held()) return
    this.grab(this.x, this.y)
    this.automatic = true
    this.move(this.x, this.y - 98)
  }

  step(dt: number, reduced: boolean) {
    if (!Number.isFinite(dt) || dt <= 0) return
    this.reduced = reduced
    if (reduced) {
      if (this.held()) {
        this.x = this.bound(this.drag.x + this.pointer.x - this.start.x)
        this.y = this.height - clamp(this.start.y - this.pointer.y, 0, Math.max(0, this.height - 141))
        this.state = this.y < this.height ? 'hold' : 'grab'
      } else {
        this.y = this.height
        this.state = 'idle'
      }
      this.pose = this.current = this.state === 'hold' ? { ...poses.lift, altitude: this.height - this.y } : poses.idle
      return
    }
    for (let left = Math.min(dt, .15); left > 1e-8; left -= 1 / 120) this.advance(Math.min(left, 1 / 120))
  }

  private walking(dt: number) {
    const dist = Math.abs(this.goal - this.x)
    this.speed = Math.min(timings.speed, this.speed + dt * 137, Math.sqrt(256 * dist))
    this.x += Math.sign(this.goal - this.x) * Math.min(this.speed * dt, dist)
    const stride = walkingPose(this.origin, this.x, this.goal, this.steps)
    const intro = smooth(Math.abs(this.x - this.origin) / 10)
    this.current = { ...blend(this.startPose, stride, intro), nearLeg: stride.nearLeg, farLeg: stride.farLeg }
    if (dist < .001) { this.x = this.goal; this.state = 'idle'; this.speed = 0 }
  }

  private idle(dt: number) {
    this.current = blend(this.current, this.over ? poses.hover : poses.idle, 1 - Math.exp(-dt * 9))
  }

  private grabArm(dt: number) {
    const liftDistance = this.start.y - this.pointer.y
    const pull = smooth(liftDistance / 69)
    this.raised += clamp((pull - this.raised) * 13, -2.35, 2.35) * dt
    this.extension = damp(this.extension, this.raised, dt, 14)
    return reach(this.startPose.nearArm, poses.lift.nearArm, this.raised)
  }

  private lift(dt: number) {
    const rise = this.start.y - this.pointer.y
    const arm = this.grabArm(dt)
    const t = this.extension
    const off = smooth((t - .55) / .45)
    const clearance = Math.max(0, this.height - 141)
    const altitude = mix(this.drag.y, clamp(rise - 52, 0, clearance), off)
    const prev = this.x
    // The grab may start anywhere on the figure. Guide the overhead hand
    // to the pointer once the elbow has unfolded.
    const handX = this.pointer.x - poses.lift.nearArm.end.x
    const want = this.bound(mix(this.drag.x + this.pointer.x - this.start.x, handX, off), 20.25 + 25.75 * smooth(this.raised * 3))
    this.x += clamp((want - this.x) * 18, -160, 160) * dt
    this.y = damp(this.y, this.height - altitude, dt, 18)
    const v = (this.x - prev) / dt
    // Damped pendulum driven by acceleration of the hand. The wrist stays pinned.
    this.swingRate += dt * (-29 * this.swing - 4.2 * this.swingRate + 1.7 * Math.sin(this.clock * 3)) - .008 * (v - this.vx)
    this.swing = clamp(this.swing + this.swingRate * dt, -.19, .19)
    this.vx = v
    this.state = t < .55 ? 'grab' : off < .995 || Math.abs(this.height - this.y - altitude) > .4 ? 'lift' : 'hold'
    this.joy = damp(this.joy, this.state === 'hold' ? 1 : 0, dt, 4)
    const target = blend(this.startPose, poses.lift, smooth(t))
    target.nearArm = arm
    target.surprise = smooth(t * 3.5) * (1 - this.joy)
    target.smile = mix(this.startPose.smile * (1 - smooth(t * 4)), .98, this.joy)
    target.gaze = mix(this.startPose.gaze, -.8, smooth(t * 3))
    target.gazeY = mix(this.startPose.gazeY, -1, smooth(t * 3))
    this.hold(target,off)
    if (this.automatic && this.joy > .45) this.release()
  }

  private hold(target: AlbinaPose, off: number) {
    const sway = this.swing * off
    const pivot = target.nearArm.end
    const deflect = (pt: Point, amount = 1) => p(pt.x + (pt.y - pivot.y) * sway * amount, pt.y - (pt.x - pivot.x) * sway * amount)
    const limb = (c: Chain, lag: number) => chain(deflect(c.root), deflect(c.mid, 1.04), deflect(c.end, lag), c.angle - sway)
    target.nearArm = limb(target.nearArm, 1)
    target.farArm = limb(target.farArm, 1.18)
    target.nearLeg = limb(target.nearLeg, 1.08)
    target.farLeg = limb(target.farLeg, 1.23)
    target.farLeg.end.y += off * Math.sin(this.clock * 3.1) * 1.45
    target.farArm.end.y += off * Math.sin(this.clock * 3.1 - .6) * 1.4
    target.head = deflect(target.head)
    target.headTilt -= sway
    target.waist = deflect(target.waist)
    target.neck = deflect(target.neck)
    this.current = target
  }

  private landing(dt: number) {
    this.elapsed += dt
    if (this.elapsed < this.airTime) {
      this.x = this.bound(this.x + this.vx * dt)
      this.y = Math.min(this.height, this.y + (this.vy + timings.gravity * dt / 2) * dt)
      this.vy += timings.gravity * dt
    } else {
      this.y = this.height
      this.vy = this.vx = 0
    }
    const t = this.elapsed - this.airTime
    const { impact, hold, recover } = timings
    const soften = smooth(t / impact)
    const rise = clamp((t - impact - hold) / recover, 0, 1)
    const prep = smooth(this.elapsed / Math.max(.29, this.airTime))
    const feet = smooth(this.elapsed / Math.max(.13, this.airTime))
    const ready = blend(this.startPose, poses.contact, prep)
    ready.nearArm = reach(poses.contact.nearArm, this.startPose.nearArm, 1 - prep)
    ready.nearLeg = chainMix(this.startPose.nearLeg, poses.contact.nearLeg, feet)
    ready.farLeg = chainMix(this.startPose.farLeg, poses.contact.farLeg, feet)
    const crouch = blend(ready, poses.landing, soften)
    const up = blend(crouch, poses.idle, smooth(rise))
    // Push through the leading foot, step the trailing leg under the hips,
    // then bring the front foot in. Never slide both soles during recovery.
    const back = clamp(rise / .65, 0, 1)
    const front = clamp((rise - .49) / .51, 0, 1)
    up.nearLeg.end = pointMix(crouch.nearLeg.end, poses.idle.nearLeg.end, smooth(back))
    up.nearLeg.end.y -= arc(back) * 5
    up.nearLeg.angle = mix(crouch.nearLeg.angle, 0, smooth(back))
    up.farLeg.end = pointMix(crouch.farLeg.end, poses.idle.farLeg.end, smooth(front))
    up.farLeg.end.y -= arc(front) * 4
    up.farLeg.mid.x += 3 * arc(front)
    const settle = smooth(this.elapsed / .48)
    const lower = blend(this.startPose, poses.idle, settle)
    lower.nearArm = reach(poses.idle.nearArm, this.startPose.nearArm, 1 - settle)
    this.current = blend(lower, up, this.impact)
    const rear = this.current.nearLeg
    if (t >= 0 && rear.angle > 0) {
      // Roll over the rubber toe instead of letting the sole penetrate the floor.
      rear.end.y = Math.min(rear.end.y, -8.8 * Math.cos(rear.angle) - 9.99 * Math.sin(rear.angle))
    }
    if (rise >= 1 || (this.impact === 0 && settle === 1)) {
      this.state = 'idle'
      this.current = poses.idle
      this.y = this.height
    }
  }

  private advance(dt: number) {
    this.clock += dt
    if (this.held()) this.lift(dt)
    else if (this.state === 'land') this.landing(dt)
    else if (this.state === 'walk') this.walking(dt)
    else this.idle(dt)

    const c = this.current
    const time = this.clock
    const idle = 1 - Math.max(c.lift, c.walk, c.land)
    const breath = Math.sin(time * 1.78) * .49
    const shift = Math.sin(time * .94) * idle * 1.05
    const look = this.over && this.state === 'idle'
    const gaze = look ? clamp((this.pointer.x - this.x) / 45, -1, 1) : c.gaze + .18 * Math.tanh(4 * Math.sin(time * 1.1))
    const gazeY = look ? clamp((this.pointer.y - this.y + 105) / 62, -1, 1) : c.gazeY + .07 * Math.cos(time * 1.42)
    this.blinkIn -= dt
    if (this.blinkIn < -.17) this.blinkIn = 2.95 + .78 * Math.cos(time * .56)
    const velocity = this.state === 'walk' ? this.speed * Math.sign(this.goal - this.origin) : this.vx
    this.lag = damp(this.lag, clamp(-velocity / 86 + .24 * c.walk * Math.sin(time * 6.4) + 2.2 * this.swing * c.lift, -1, 1), dt, 5)
    this.pose = {
      ...c, breath, hair: this.lag, altitude: this.height - this.y,
      blink: arc(-this.blinkIn / .17), gaze: damp(this.pose.gaze, gaze, dt, 13), gazeY: damp(this.pose.gazeY, gazeY, dt, 13),
      smile: clamp(c.smile + .054 * Math.sin(time * 2.14), 0, 1),
      waist: p(c.waist.x + shift, c.waist.y + breath * .32),
      neck: p(c.neck.x + .55 * shift, c.neck.y + breath * .74),
      head: p(c.head.x + .48 * shift, c.head.y + breath * .86),
      headTilt: c.headTilt + Math.sin(time * 1.23) * .029,
    }
  }
}
