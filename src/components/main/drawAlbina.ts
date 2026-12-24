import * as THREE from 'three'
import type { AlbinaPose, Chain, Point } from './albinaPoses'

const { sin, cos, PI, atan2 } = Math
const mix = (a: number, b: number, f: number) => a + (b - a) * f
const at = (a: Point, b: Point, t: number) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) })
const tilt = (a: Point, b: Point) => atan2(a.x - b.x, b.y - a.y)
const material = (color: string, flatShading = true) => new THREE.MeshStandardMaterial({ color, flatShading, side: THREE.DoubleSide, roughness: .88 })
function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material) {
  const part = new THREE.Mesh(geometry, mat)
  parent.add(part)
  return part
}

// Cross sections run along each limb, with a continuous seam across the bend.
// Lengths are expressed in the same model coordinates as the joint trajectories.
type Ring = [center: Point, z: number, radius: number, depth: number, angle?: number]
function surface(parent: THREE.Group, mat: THREE.Material, rows: number, folds = 0, sides = 24) {
  const geometry = new THREE.BufferGeometry()
  const positions = new THREE.BufferAttribute(new Float32Array(3 * rows * (sides + 1)), 3)
  positions.setUsage(THREE.DynamicDrawUsage)
  const indices: number[] = [], uv: number[] = [], tint: number[] = []
  for (let j = 0; j < rows; ++j) for (let i = 0; i <= sides; ++i) {
    const k = j * (sides + 1) + i
    uv.push(i / sides, j / (rows - 1))
    const t = j / (rows - 1)
    const a = i / sides * PI * 2
    const facet = folds ? .09 * cos(a * 7 + t) + .048 * sin(a * 11 + j * 2.7) : 0
    const occlusion = rows === 11 ? .42 * (1 - Math.min(1, t * 2)) : .18 * (1-t)
    const light = .94 - occlusion + facet + .08 * sin(a)
    tint.push(light,light,light)
    if (i < sides && j < rows - 1) indices.push(k, k+sides+1, k+1, k+1, k+sides+1, k+sides+2)
  }
  mat = mat.clone()
  mat.vertexColors = true
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint,3))
  geometry.setIndex(indices)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  mesh(parent, geometry, mat).frustumCulled = false
  return (rings: Ring[], flutter = 0) => {
    let n = 0
    for (let j = 0; j < rows; j++) {
      const [center, z, radius, depth, angle = 0] = rings[j]
      const t = j / (rows - 1)
      for (let i = 0; i <= sides; ++i) {
        const a = i * 2 * PI / sides
        const wave = cos(a * 7 + t * (flutter + .43)) + .44 * sin(a * 4 - t)
        const r = 1 + folds * (wave * (.4 + .6 * t) + .42 * cos(13 * a + j * 2.3))
        const x = r * radius * cos(a)
        positions.setXYZ(n++, center.x + x * cos(angle), center.y + x * sin(angle), z + r * depth * sin(a))
      }
    }
    positions.needsUpdate = true
    if (!(mat instanceof THREE.MeshStandardMaterial && mat.flatShading)) geometry.computeVertexNormals()
  }
}

function stockings() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#946e60'
  ctx.fillRect(0, 0, c.width, c.height)
  for (const step of [12.8, 64]) {
    ctx.strokeStyle = step === 12.8 ? '#4a3330' : '#382b29'
    ctx.lineWidth = step === 12.8 ? 2.8 : 3.6
    ctx.beginPath()
    for (let x = -256; x < 512; x += step) {
      ctx.moveTo(x, 0); ctx.lineTo(x + 256, 512)
      ctx.moveTo(x, 0); ctx.lineTo(x - 256, 512)
    }
    ctx.stroke()
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const mat = material('#fff8f4', false)
  mat.map = map
  return mat
}

function oval(parent: THREE.Group, mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  const m = mesh(parent, new THREE.SphereGeometry(1, 16, 12), mat)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  return m
}

function shoe(parent: THREE.Group) {
  const g = new THREE.Group()
  parent.add(g)
  const black = material('#292426'), rubber = material('#faf4e9'), piping = material('#423734')
  // Horizontal slices form the high canvas ankle, curved vamp, toe and sole.
  surface(g, black, 7)([
    [{x:0,y:-1.5},0, .1,.1], [{x:0,y:-1.5},0,3.05,2.7], [{x:.2,y:.6},0,3.35,2.9],
    [{x:.6,y:2.6},0,3.9,3], [{x:1.75,y:4.2},0,5.25,3], [{x:2.6,y:5.4},0,6.1,3], [{x:2.7,y:7.25},0,6.18,3.12],
  ])
  oval(g, rubber, 7.6, 6.42, 0, 2.3, 1.24, 2.48)
  const sole = (y: number, h: number, mat: THREE.Material) => {
    const s = mesh(g, new THREE.CylinderGeometry(1, 1, h, 32), mat)
    s.position.set(3.08, y, 0)
    s.scale.set(6.91, 1, 3.25)
  }
  sole(7.85, 1.9, rubber)
  sole(7.85, .26, piping)
  for (let i = 0; i < 5; i++) {
    const x = 1.55 + i * .73, y = .2 + i * 1.05
    oval(g, rubber, x - .86, y + .37, 2.77, .31, .31, .24)
    const lace = oval(g, rubber, x, y, 2.85, 1.45, .16, .19)
    lace.rotation.z = -.37
  }
  return g
}

function hand(parent: THREE.Group, skin: THREE.Material, near: boolean) {
  const g = new THREE.Group()
  parent.add(g)
  oval(g, skin, 0, 1.67, 0, 1.93, 2.6, 1.12)
  const digits = Array.from({length: 5}, () => surface(g, skin, 5, 0, 8))
  return (c: Chain, z: number, pose: AlbinaPose) => {
    const spread = near ? 0 : pose.land
    const curl = near ? pose.lift : 0
    g.position.set(c.end.x, c.end.y, z)
    g.rotation.z = c.angle
    g.scale.x = near ? 1 : -1
    for (let i = 0; i < digits.length; i++) {
      const thumb = i === 4
      const x = thumb ? 1.4 : (i - 1.5) * .92
      const y = thumb ? 1.4 : 3.18
      const len = [3.05, 3.92, 4.36, 4, 3.37][i]
      const fan = thumb ? 1.38 : x * .26
      const dx = mix(fan, thumb ? 4.2 : x * 2.55, spread)
      const finger = (t: number, r: number): Ring => [
        {x: x + dx * t + .28 * t * t, y: y + len * t * (1 - .92 * curl * t)},
        (.5 + curl * 2) * sin(t * PI * .87) + t * spread, r, r,
      ]
      digits[i]([finger(0,.58), finger(.3,.55), finger(.65,.46), finger(.94,.38), finger(1,.12)])
    }
  }
}

function leg(parent: THREE.Group, tights: THREE.Material, brown: THREE.Material, near: boolean) {
  const limb = surface(parent, tights, 11)
  const shorts = surface(parent, brown, 6, .07)
  const sneaker = shoe(parent)
  return (c: Chain, pose: AlbinaPose) => {
    const {root, mid, end} = c
    const z = near ? 3.3 : -3.2
    const a = tilt(root, mid), b = tilt(mid, end)
    const thigh = (t: number, r: number): Ring => [at(root, mid, t), z, r, r, a]
    const shin = (t: number, r: number): Ring => [at(mid, end, t), z, r, r, b]
    limb([thigh(0,4.55), thigh(.22,4.54), thigh(.49,3.95), thigh(.77,3.05), thigh(.93,2.65),
      [mid,z,2.69,2.61,(a+b)*.5], shin(.12,2.5), shin(.29,2.95), shin(.46,2.85), shin(.8,1.96), shin(1.09,1.7)])
    const hip = at(pose.waist, root, .52)
    const width = near ? 7.68 : 7.49
    const hem = at(root, mid, .32)
    hem.x += pose.hair * .49
    shorts([
      [at(pose.waist,root,.1), z*.52, 5.7,4.2], [hip,z*.72,7.5,5.95,a*.26],
      [root,z,7.72,6.6,a*.68], [at(root,hem,.74),z,width+.25,6.7,a*.64],
      [hem,z,width+.5,6.85,a*.67], [at(root,hem,.94),z,4.1,4.1,a*.67],
    ], pose.hair)
    sneaker.position.set(end.x, end.y, z)
    sneaker.rotation.z = c.angle
    sneaker.rotation.y = (near ? -1.96 : -.58) * (1 - Math.max(pose.walk, pose.land, pose.lift)) + (near ? -1.14 * pose.land - .9 * pose.lift : -.15 * pose.lift) - PI * (1 - pose.turn) / 2
  }
}

function sleeve(parent: THREE.Group, cloth: THREE.Material, skin: THREE.Material, near: boolean) {
  const arm = surface(parent, cloth, 12, .063)
  const cuff = surface(parent, material('#eee4de'), 4)
  const fingers = hand(parent, skin, near)
  return (c: Chain, pose: AlbinaPose) => {
    const {root, mid, end} = c
    const a = tilt(root,mid), b = tilt(mid,end)
    const elbow = a + atan2(sin(b-a), cos(b-a)) / 2
    const z = near ? 4.9 : -3.2 + 14.5 * pose.land
    const wristZ = near ? 11.6 : z
    const upper = (t: number, r: number): Ring => [at(root,mid,t),z,r,r*.79,a]
    const lower = (t: number, r: number): Ring => [at(mid,end,t),mix(z,wristZ,t),r,r*.78,b]
    const lag = pose.hair * .49 + pose.breath * .3
    arm([upper(-.23,.35), upper(-.16,3), upper(-.04,4.7), upper(.29,5.1),
      upper(.66,4.85), [mid,z,4.69,3.8,elbow], lower(.18,5.3), lower(.42,5.98+lag),
      lower(.6,5.9), lower(.72,4.86), lower(.79,3.44), lower(.83,2.4)],lag)
    cuff([lower(.75,3.32), lower(.77,3.53), lower(1.02,3.17), lower(1.02,1.08)])
    fingers(c,wristZ,pose)
  }
}

function contact(parent: THREE.Group) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const grad = ctx.createRadialGradient(32,32,0,32,32,32)
  grad.addColorStop(0,'rgba(49,33,23,.32)')
  grad.addColorStop(1,'rgba(49,33,23,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0,0,64,64)
  const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent:true, depthWrite:false })
  const shadow = mesh(parent, new THREE.PlaneGeometry(34, 4), mat)
  return (ankle: Point, altitude: number) => {
    shadow.position.set(ankle.x + 2, altitude - .15, -20)
    mat.opacity = .85 / (1 + Math.max(0, altitude - ankle.y - 9) * .1)
  }
}

export function createAlbinaBody(parent: THREE.Group) {
  const cloth = material('#f4eae6'), skin = material('#efb99e', false)
  const brown = material('#573e38'), tights = stockings()
  const hips = surface(parent, brown, 5, .04)
  const belt = surface(parent, material('#422e29'), 3)
  const torso = surface(parent, cloth, 8, .048)
  const neck = surface(parent, skin, 4)
  const shoulder = oval(parent, cloth, 0,0,0,10.43,5.51,4.8)
  const buttons = Array.from({ length: 4 }, () => oval(parent, material('#fff8ef'), 0,0,0,.42,.46,.39))
  const collar = [-1,1].map(() => mesh(parent, new THREE.ConeGeometry(2.94,6.55,4), material('#fff6ef')))
  const leftArm = sleeve(parent,cloth,skin,true), rightArm = sleeve(parent,cloth,skin,false)
  const leftLeg = leg(parent,tights,brown,true), rightLeg = leg(parent,tights,brown,false)
  const kneecap = [0,1].map(() => oval(parent, tights, 0,0,0, 2.56,2.6,2.37))
  const nearShadow = contact(parent), farShadow = contact(parent)
  return { update(pose: AlbinaPose) {
    const {waist:w, neck:n, head:h} = pose
    const pelvis = at(pose.nearLeg.root, pose.farLeg.root, .5)
    const angle = tilt(n,w)
    const shirt = (t: number, r: number, d: number): Ring => [at(n,w,t),0,r,d,angle*(1-t)]
    const band = (t: number, r: number): Ring => [at(w,pelvis,t),0,r,r*.79]
    hips([band(-.08,8.04),band(.2,9.69),band(.5,11.35),band(.94,11.7),band(1.24,8)])
    belt([band(-.06,9.5),band(.05,9.93),band(.15,10.06)])
    torso([shirt(-.04,3.43,3.4),shirt(.1,9.01,4.75),shirt(.24,10.7,5.48),
      shirt(.48,10.94,6.15),shirt(.72,9.48,5.75),shirt(.88,10.18,5.95),
      shirt(.98,9.36,5.54),shirt(1.08,8.52,4.94)], pose.hair)
    const trapezius = at(n,w,.16)
    shoulder.position.set(trapezius.x, trapezius.y, .5)
    shoulder.rotation.z = angle
    neck([[h,4.2,3.5,2.5],[at(h,n,.6),4.3,3.42,3.36],[n,4.3,3.54,3.37],[at(n,w,.26),4.4,.34,2,angle]])
    buttons.forEach((m,i) => {
      const pt = at(n,w,.38 + i * .17)
      m.position.set(pt.x + 1, pt.y, 6.26)
    })
    collar.forEach((m,i) => {
      const s = 2*i - 1
      m.position.set(n.x + s*3.82, n.y+2.55,6.33)
      m.scale.z = .29
      m.rotation.z = angle - s*.35
    })
    leftArm(pose.nearArm, pose)
    rightArm(pose.farArm, pose)
    kneecap[0].position.set(pose.nearLeg.mid.x,pose.nearLeg.mid.y,3.25)
    kneecap[1].position.set(pose.farLeg.mid.x,pose.farLeg.mid.y,-3.25)
    leftLeg(pose.nearLeg, pose)
    rightLeg(pose.farLeg, pose)
    nearShadow(pose.nearLeg.end,pose.altitude)
    farShadow(pose.farLeg.end,pose.altitude)
  } }
}
