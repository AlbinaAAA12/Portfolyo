/** Source-image coordinates. Hip values are offsets from the waist at (870, 510). */
export type BodyPose = {
  hipX: number
  hipY: number
  tilt: number
  elbow: [number, number]
  wrist: [number, number]
  left: [number, number, number]
  right: [number, number, number]
}

export const poses = {
  idle: {
    hipX: 0, hipY: 0, tilt: 0,
    elbow: [747, 505], wrist: [716, 722],
    left: [721, 1122, 0], right: [896, 1121, 0],
  },
  hover: {
    hipX: -4, hipY: 4, tilt: 0.015,
    elbow: [712, 497], wrist: [700, 715],
    left: [721, 1122, 0], right: [896, 1121, 0],
  },
  turn: {
    hipX: -3, hipY: 8, tilt: -0.02,
    elbow: [729, 512], wrist: [718, 730],
    left: [727, 1122, 0.04], right: [891, 1121, -0.04],
  },
  reach: {
    hipX: 0, hipY: 0, tilt: -0.025,
    elbow: [593, 226], wrist: [615, 8],
    left: [721, 1122, 0], right: [896, 1121, 0],
  },
  suspended: {
    hipX: 0, hipY: 8, tilt: -0.035,
    elbow: [599, 218], wrist: [615, 0],
    left: [758, 1085, 0.26], right: [943, 1050, 0.42],
  },
  release: {
    hipX: -12, hipY: 4, tilt: -0.06,
    elbow: [562, 275], wrist: [469, 77],
    left: [748, 1026, 0.38], right: [936, 982, 0.58],
  },
  falling: {
    hipX: -3, hipY: 12, tilt: 0.06,
    elbow: [706, 494], wrist: [709, 713],
    left: [734, 1080, 0.2], right: [925, 1085, 0.28],
  },
  contact: {
    hipX: -30, hipY: 64, tilt: 0.14,
    elbow: [765, 562], wrist: [884, 746],
    left: [715, 1122, 0], right: [986, 1121, 0],
  },
  compress: {
    hipX: -50, hipY: 118, tilt: 0.19,
    elbow: [836, 608], wrist: [965, 785],
    left: [715, 1122, 0], right: [986, 1121, 0],
  },
  recover: {
    hipX: -30, hipY: 80, tilt: 0.14,
    elbow: [741, 574], wrist: [890, 735],
    left: [715, 1122, 0], right: [986, 1121, 0],
  },
  extend: {
    hipX: 18, hipY: 6, tilt: 0.035,
    elbow: [639, 362], wrist: [451, 389],
    left: [735, 1040, 0.32], right: [945, 1015, 0.46],
  },
  sweep: {
    hipX: 5, hipY: 10, tilt: 0.05,
    elbow: [638, 430], wrist: [500, 600],
    left: [728, 1052, 0.22], right: [938, 1055, 0.27],
  },
  takeoff: {
    hipX: -8, hipY: 44, tilt: -0.06,
    elbow: [735, 489], wrist: [701, 704],
    left: [721, 1122, 0], right: [896, 1121, 0],
  },
} satisfies Record<string, BodyPose>

// One cycle. Stance ankles move back by 67.667 source pixels per key.
export const gait: BodyPose[] = [
  // Contact
  {
    hipX: -6, hipY: 15, tilt: 0.035,
    elbow: [712, 506], wrist: [780, 714],
    left: [717.33, 1122, 0], right: [1011, 1121, 0],
  },
  // Recoil
  {
    hipX: -3, hipY: 24, tilt: 0.045,
    elbow: [720, 515], wrist: [756, 731],
    left: [716, 1090, 0.38], right: [943.33, 1121, 0],
  },
  // Passing
  {
    hipX: 1, hipY: 4, tilt: 0.03,
    elbow: [729, 499], wrist: [719, 718],
    left: [842, 1069, 0.03], right: [875.67, 1121, 0],
  },
  // High
  {
    hipX: 5, hipY: 0, tilt: 0.015,
    elbow: [693, 479], wrist: [690, 698],
    left: [944, 1093, -0.2], right: [808, 1121, 0],
  },
  // Opposite contact
  {
    hipX: 7, hipY: 15, tilt: 0.025,
    elbow: [664, 469], wrist: [679, 688],
    left: [988, 1122, 0], right: [740.33, 1121, 0],
  },
  // Opposite recoil
  {
    hipX: 3, hipY: 24, tilt: 0.04,
    elbow: [679, 490], wrist: [699, 708],
    left: [920.33, 1122, 0], right: [740, 1089, 0.38],
  },
  // Opposite passing
  {
    hipX: -1, hipY: 4, tilt: 0.03,
    elbow: [713, 494], wrist: [751, 710],
    left: [852.67, 1122, 0], right: [867, 1068, 0.03],
  },
  // Opposite high
  {
    hipX: -5, hipY: 0, tilt: 0.015,
    elbow: [756, 505], wrist: [767, 724],
    left: [785, 1122, 0], right: [968, 1092, -0.2],
  },
]

export const timings = {
  stride: 56, speed: 50, lift: 0.14, impact: 0.13, hold: 0.38,
  recover: 0.28, settle: 0.16, turn: 0.8, gravity: 1100, jumpSpeed: 260,
}
