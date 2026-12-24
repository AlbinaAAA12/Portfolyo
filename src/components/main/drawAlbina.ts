import textureUrl from './albina.png';
import { drawAlbinaUpper } from './albinaHead';
import { poses, type BodyPose } from './albinaPoses';

export type AlbinaPose = {
  phase: number; walk: number; blink: number; gaze: number; sway: number;
  hang: number; land: number; reach: number; handX: number; handY: number; turn?: number; body?: BodyPose;
};

export const albinaTexture = new Image();
albinaTexture.src = textureUrl;

type P = { x: number; y: number };
type Leg = { hip: P; knee: P; ankle: P; thigh: Path2D; shin: Path2D; shoe: Path2D; shorts: Path2D; side: number };
const p = (x: number, y: number): P => ({ x, y });
const distance = (a: P, b: P) => Math.hypot(b.x - a.x, b.y - a.y);
const angle = (a: P, b: P) => Math.atan2(b.y - a.y, b.x - a.x);
const clamp = (x: number) => Math.max(0, Math.min(1, x));

// Contours are in the original illustration's pixel coordinates. The overlapping
// sections around each knee and ankle cover the joint as the pieces rotate.
const legs: Leg[] = [
  {
    hip: p(823, 650), knee: p(770, 875), ankle: p(721, 1122), side: -1,
    thigh: new Path2D('M 780 718 L 863 734 C 847 783 820 842 797 877 Q 790 897 777 902 Q 762 904 756 887 Q 755 877 760 868 Q 773 797 780 718 Z'),
    shin: new Path2D('M 760 864 Q 764 850 781 850 Q 798 852 803 867 Q 800 890 783 936 Q 755 1025 739 1125 Q 736 1141 724 1141 L 701 1130 Q 713 1033 723 974 Q 737 910 760 864 Z'),
    shoe: new Path2D('M 704 1127 Q 707 1115 719 1111 Q 734 1107 742 1118 Q 751 1131 750 1154 L 750 1184 Q 741 1199 712 1205 Q 672 1213 650 1204 L 649 1188 Q 652 1178 663 1171 Q 681 1154 692 1138 Z'),
    shorts: new Path2D('M 808 518 Q 854 505 911 499 L 916 594 L 901 640 L 890 755 Q 832 754 760 725 L 783 631 Z'),
  },
  {
    hip: p(944, 650), knee: p(925, 875), ankle: p(896, 1121), side: 1,
    thigh: new Path2D('M 902 725 L 988 726 Q 974 793 958 861 Q 955 883 947 897 Q 933 907 915 901 Q 902 897 898 877 Q 892 821 902 725 Z'),
    shin: new Path2D('M 899 870 Q 898 850 919 849 Q 944 845 958 862 Q 962 886 949 923 Q 923 1005 912 1128 Q 907 1142 895 1141 L 873 1130 Q 876 1044 880 985 Q 886 923 899 870 Z'),
    shoe: new Path2D('M 875 1125 Q 874 1115 885 1110 Q 900 1105 913 1115 Q 924 1130 937 1144 Q 953 1159 970 1172 Q 982 1182 982 1193 L 979 1204 Q 954 1210 926 1206 Q 887 1201 862 1187 L 861 1176 Q 865 1147 875 1125 Z'),
    shorts: new Path2D('M 907 500 L 962 485 Q 983 514 992 546 L 1036 713 Q 977 744 889 754 L 900 639 L 909 590 Z'),
  },
];

function patch(ctx: CanvasRenderingContext2D, contour: Path2D) {
  ctx.save(); ctx.clip(contour); ctx.drawImage(albinaTexture, 0, 0); ctx.restore();
}

function jointPatch(ctx: CanvasRenderingContext2D, contour: Path2D, source: P, target: P, rotation: number) {
  ctx.save(); ctx.translate(target.x, target.y); ctx.rotate(rotation);
  ctx.translate(-source.x, -source.y); patch(ctx, contour); ctx.restore();
}

const waist = new Path2D('M 808 518 Q 862 503 911 499 L 962 485 Q 983 514 992 546 L 1032 696 Q 974 710 916 705 L 911 746 L 890 752 L 882 707 Q 817 713 767 697 L 783 631 Z');
const hems = [
  new Path2D('M 789 657 L 908 657 L 890 755 Q 832 754 760 725 Z'),
  new Path2D('M 902 657 L 1019 657 L 1036 713 Q 977 744 889 754 Z'),
];

/** Extend the original canvas shoes up the ankle before placing the toe and sole. */
function highTop(ctx: CanvasRenderingContext2D, ankle: P, side: number) {
  const { x, y } = ankle;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#292629';
  ctx.fill(new Path2D('M -18 -37 Q -8 -44 4 -41 Q 15 -40 19 -34 L 23 11 Q 3 19 -22 10 Z'));
  ctx.fillStyle = '#3d3739';
  ctx.fill(new Path2D('M -17 -34 L -8 -38 L -11 8 L -21 10 Z M 5 -38 L 15 -35 L 20 8 L 10 10 Z'));
  ctx.strokeStyle = '#d1c8b8'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M -18 -35 Q 0 -43 18 -34 M -16 -31 L -19 6'));
  ctx.strokeStyle = '#e9dfcb'; ctx.lineWidth = 2.6;
  const shift = side < 0 ? -3 : 3;
  for (const ly of [-29, -17]) {
    ctx.beginPath();
    ctx.moveTo(-10 + shift, ly); ctx.lineTo(10 + shift, ly + 8);
    ctx.moveTo(10 + shift, ly); ctx.lineTo(-10 + shift, ly + 8); ctx.stroke();
  }
  ctx.restore();
}

function shoePatch(ctx: CanvasRenderingContext2D, leg: Leg, target: P, roll: number, walk: number) {
  const turn = walk <= 0.08 ? 0 : walk >= 0.65 ? 1 : (() => {
    const t = (walk - 0.08) / (0.65 - 0.08);
    return t * t * (3 - 2 * t);
  })();
  const source = leg.side < 0 && turn > 0.28 ? legs[1] : leg;
  ctx.save(); ctx.translate(target.x, target.y); ctx.rotate(roll);
  highTop(ctx, p(0, 0), source.side);
  ctx.translate(-source.ankle.x, -source.ankle.y); patch(ctx, source.shoe); ctx.restore();
}

/** Two rigid image segments, joined at the knee, with the shoe planted separately. */
export function drawAlbina(ctx: CanvasRenderingContext2D, _ink: string, pose: AlbinaPose): void {
  if (!albinaTexture.complete || !albinaTexture.naturalWidth) return;
  const body = pose.body ?? poses.idle;
  const walk = clamp(pose.walk);
  const scale = 120 / 1160;
  const targets = [body.left, body.right].map(([x, y, roll]) => ({ ankle: p(x, y), roll }));
  const joints = legs.map((leg, i) => {
    const ankle = targets[i].ankle;
    const hip = p(leg.hip.x + (864 + leg.side * 18 - leg.hip.x) * walk + body.hipX, leg.hip.y + body.hipY);
    // Preserve the photographed knee at neutral and when the whole limb translates.
    const dx = hip.x - leg.hip.x, dy = hip.y - leg.hip.y;
    if (Math.abs(ankle.x - leg.ankle.x - dx) < 0.01 && Math.abs(ankle.y - leg.ankle.y - dy) < 0.01) {
      return { hip, knee: p(leg.knee.x + dx, leg.knee.y + dy), ankle };
    }
    const upper = distance(leg.hip, leg.knee), lower = distance(leg.knee, leg.ankle);
    const rawDistance = Math.max(0.001, distance(hip, ankle));
    const d = Math.min(rawDistance, upper + lower - 8);
    const along = Math.max(-upper, Math.min(upper, (upper * upper - lower * lower + d * d) / (2 * d)));
    const height = Math.sqrt(Math.max(0, upper * upper - along * along));
    const ux = (ankle.x - hip.x) / rawDistance, uy = (ankle.y - hip.y) / rawDistance;
    const solved = p(hip.x + ux * along + uy * height, hip.y + uy * along - ux * height);
    const ankleShift = p(ankle.x - leg.ankle.x, ankle.y - leg.ankle.y);
    const photographed = p(leg.knee.x + dx * 0.62 + ankleShift.x * 0.38,
      leg.knee.y + dy * 0.62 + ankleShift.y * 0.38);
    const motion = Math.min(1, Math.hypot(dx, dy, ankleShift.x, ankleShift.y) / 46);
    const blend = motion * motion * (3 - 2 * motion);
    const knee = p(photographed.x + (solved.x - photographed.x) * blend,
      photographed.y + (solved.y - photographed.y) * blend);
    return { hip, knee, ankle };
  });

  ctx.save(); ctx.scale(scale, scale); ctx.translate(-870, -1207);
  // Source contours are drawn back to front. At rest their transforms are exact.
  for (const i of [0, 1]) {
    const leg = legs[i], j = joints[i];
    if (distance(j.hip, leg.hip) < 0.0001 && distance(j.knee, leg.knee) < 0.0001 && distance(j.ankle, leg.ankle) < 0.0001 && Math.abs(targets[i].roll) < 0.0001) {
      patch(ctx, leg.shin); patch(ctx, leg.thigh); shoePatch(ctx, leg, j.ankle, 0, 0);
    } else {
      const thighRotation = angle(j.hip, j.knee) - angle(leg.hip, leg.knee);
      const shinRotation = angle(j.knee, j.ankle) - angle(leg.knee, leg.ankle);
      const jointCover = new Path2D();
      jointCover.ellipse(leg.knee.x, leg.knee.y, 13, 16, 0, 0, Math.PI * 2);
      jointPatch(ctx, jointCover, leg.knee, j.knee, thighRotation);
      jointPatch(ctx, leg.shin, leg.knee, j.knee, shinRotation);
      jointPatch(ctx, leg.thigh, leg.hip, j.hip, thighRotation);
      shoePatch(ctx, leg, j.ankle, targets[i].roll, walk);
    }
  }
  const neutral = joints.every((j, i) => distance(j.hip, legs[i].hip) < 0.0001 && distance(j.knee, legs[i].knee) < 0.0001);
  if (neutral) {
    ctx.save(); ctx.translate(body.hipX, body.hipY);
    for (const leg of legs) patch(ctx, leg.shorts);
    ctx.restore();
  } else {
    // Let only the hems follow the thighs. The waistband and crotch stay joined.
    for (const i of [0, 1]) {
      const leg = legs[i], j = joints[i];
      const rotation = (angle(j.hip, j.knee) - angle(leg.hip, leg.knee)) * 0.30;
      const pivot = p(leg.hip.x, 686);
      const shift = (j.knee.x - leg.knee.x - (j.hip.x - leg.hip.x)) * 0.045;
      jointPatch(ctx, hems[i], pivot, p(pivot.x + body.hipX + shift, pivot.y + body.hipY), rotation);
    }
    ctx.save(); ctx.translate(body.hipX, body.hipY); patch(ctx, waist); ctx.restore();
  }
  drawAlbinaUpper(ctx, albinaTexture, pose, body);
  ctx.restore();
}
