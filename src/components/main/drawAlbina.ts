export type AlbinaPose = {
  phase: number; walk: number; blink: number; gaze: number; sway: number;
  hang: number; land: number; reach: number; handX: number; handY: number;
};

type Point = { x: number; y: number };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const point = (x: number, y: number): Point => ({ x, y });
const blend = (a: Point, b: Point, t: number) => point(mix(a.x, b.x, t), mix(a.y, b.y, t));

/** Draw the ink character in coordinates relative to the ground. */
export function drawAlbina(ctx: CanvasRenderingContext2D, ink: string, pose: AlbinaPose): void {
  const { phase, walk, blink, gaze, sway, hang, land, reach, handX, handY } = pose;
  const white = '#fff';
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.65;

  const shape = (d: string, fill = white, width = 1.65) => {
    const p = new Path2D(d);
    ctx.fillStyle = fill;
    ctx.fill(p);
    ctx.lineWidth = width;
    ctx.strokeStyle = ink;
    ctx.stroke(p);
  };
  const line = (d: string, width = 1.3, color = ink) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(d));
  };
  const dot = (x: number, y: number, r: number, color = ink) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };

  const bob = -Math.abs(Math.sin(phase)) * 1.4 * walk;
  const hip = point(-2 * sway + 2 * hang - 14 * land, -58 + 26 * land + bob - 2 * hang);
  const tilt = 0.035 * sway + 0.10 * hang + 0.60 * land;
  const cs = Math.cos(tilt), sn = Math.sin(tilt);
  const bodyPoint = (x: number, y: number): Point => point(
    hip.x + x * cs - (y + 58) * sn,
    hip.y + x * sn + (y + 58) * cs,
  );
  const body = () => { ctx.translate(hip.x, hip.y); ctx.rotate(tilt); ctx.translate(0, 58); };

  // Hair is a single flowing mass, with a few open ribbons of reflected paper.
  ctx.save(); body();
  ctx.translate(-1, -87);
  ctx.rotate(-0.035 * sway + 0.065 * hang + 0.025 * walk * Math.sin(phase));
  ctx.translate(1, 87);
  shape('M -12 -109 C -15 -119 -5 -123 1 -118 C 7 -122 16 -116 16 -108 C 21 -104 17 -98 20 -94 C 24 -89 19 -86 20 -82 C 24 -76 19 -72 20 -67 C 21 -63 19 -60 16 -58 C 18 -63 13 -65 13 -69 C 12 -64 16 -60 11 -55 C 12 -61 8 -62 9 -67 C 7 -61 9 -58 5 -54 C 6 -60 1 -62 2 -68 C -1 -64 1 -60 -4 -56 C -3 -61 -8 -63 -7 -69 C -10 -64 -7 -61 -12 -58 C -10 -64 -16 -68 -13 -74 C -17 -70 -15 -66 -19 -63 C -18 -68 -23 -72 -19 -78 C -23 -76 -24 -79 -23 -82 C -22 -79 -20 -80 -19 -83 C -24 -88 -18 -92 -18 -96 C -23 -100 -18 -105 -15 -107 Z', ink);
  line('M -15 -106 C -12 -109 -10 -110 -8 -113 M -19 -96 C -17 -101 -11 -102 -9 -107 M -17 -86 C -19 -91 -12 -94 -12 -99 M -16 -74 C -18 -80 -12 -83 -13 -89 M -9 -68 C -12 -75 -7 -78 -8 -83 M 16 -91 C 19 -87 15 -84 17 -80 M 13 -76 C 12 -72 16 -70 15 -66', 1.05, white);
  ctx.fillStyle = white;
  ctx.fill(new Path2D('M -20 -99 C -21 -104 -16 -107 -14 -109 C -18 -105 -19 -102 -20 -99 Z M -21 -83 C -23 -87 -19 -90 -18 -92 C -19 -88 -22 -86 -21 -83 Z M -16 -72 C -18 -76 -15 -79 -14 -82 C -14 -77 -17 -76 -16 -72 Z M 18 -86 C 20 -90 18 -93 17 -95 C 21 -91 21 -88 18 -86 Z'));
  ctx.restore();

  // Two independently shaped legs; the knee is a continuous curve through the net.
  const leg = (side: number) => {
    const wave = ((phase + (side < 0 ? Math.PI : 0)) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    let stride: number, lift: number;
    if (wave < Math.PI) { stride = 1 - 2 * wave / Math.PI; lift = 0; }
    else {
      const t = (wave - Math.PI) / Math.PI;
      stride = -Math.cos(Math.PI * t);
      lift = Math.sin(Math.PI * t) * 7;
    }
    const start = bodyPoint(mix(side < 0 ? -9 : 6, side * 1.5, walk), -45);
    const restX = side < 0 ? -12 : 9;
    const baseX = Math.max(-27, Math.min(22, mix(restX, side * 2.5, walk)
      + 14 * stride * walk + side * 12 * land + side * 4 * hang));
    const baseY = -lift * walk - (side < 0 ? 2 : 5) * hang;
    const ankle = point(baseX, baseY - 9);
    const knee = point(mix(start.x, ankle.x, 0.52) + 2 + (side < 0 ? -9 : 12) * land + 8 * lift * walk / 7,
      mix(start.y, ankle.y, 0.52) - 3 * land - 2 * lift * walk / 7);
    const d = `M ${start.x - 4.5} ${start.y - 2} Q ${knee.x - 5.2} ${knee.y - 4} ${knee.x - 3.7} ${knee.y + 2} Q ${ankle.x - 3.3} ${ankle.y - 4} ${ankle.x - 3.5} ${ankle.y + 1} L ${ankle.x + 3.4} ${ankle.y + 1} Q ${ankle.x + 3.6} ${ankle.y - 4} ${knee.x + 3.8} ${knee.y + 2} Q ${knee.x + 5.3} ${knee.y - 3} ${start.x + 4.5} ${start.y - 2} Z`;
    shape(d);
    ctx.save();
    ctx.clip(new Path2D(d));
    ctx.lineWidth = 0.75; ctx.strokeStyle = ink;
    ctx.beginPath();
    for (let k = -100; k <= 100; k += 4.8) {
      ctx.moveTo(k, -70); ctx.lineTo(k + 58, 0);
      ctx.moveTo(k, -70); ctx.lineTo(k - 58, 0);
    }
    ctx.stroke(); ctx.restore();
    line(d, 1.55);

    // High tops: sole bottom sits exactly on the ground, even with its outline.
    ctx.save(); ctx.translate(baseX, baseY);
    if (lift * walk > 0.01 || hang > 0) {
      ctx.translate(0, -9);
      ctx.rotate(0.18 * lift * walk / 7 + side * 0.14 * hang);
      ctx.translate(0, 9);
    }
    shape('M -4 -12 Q -1 -13 3 -12 L 4 -7 Q 6 -5 9 -4 Q 11 -3 11 -1 L -6 -1 Q -7 -4 -5 -7 Z', ink);
    shape('M 2 -5 Q 6 -6 9 -4 Q 11 -3 11 -2 L 2 -2 Q 1 -3 2 -5 Z', white, 1.1);
    shape('M -6 -3 Q 2 -2.3 11 -3 L 11 -0.8 Q 3 -0.8 -6 -0.8 Z', white, 1.15);
    line('M -1 -10 L 3 -9 M -1 -8 L 4 -7 M 0 -6 L 4 -5', 1.05, white);
    dot(-3, -8, 0.85, white);
    ctx.restore();
  };
  leg(-1); leg(1);

  // A rounded elbow gives the raised sleeve room to pass beside the face.
  const sleeve = (shoulder: Point, wrist: Point, side: number, bend: number, brace = 0) => {
    const elbow = point((shoulder.x + wrist.x) / 2 + side * bend, (shoulder.y + wrist.y) / 2 + 1.5);
    const normal = (a: Point, b: Point): Point => {
      const l = Math.max(0.01, Math.hypot(b.x - a.x, b.y - a.y));
      return point(-(b.y - a.y) / l, (b.x - a.x) / l);
    };
    const n1 = normal(shoulder, elbow), n2 = normal(elbow, wrist);
    const nm = point((n1.x + n2.x) / 2, (n1.y + n2.y) / 2);
    const off = (p: Point, n: Point, w: number) => `${p.x + n.x * w} ${p.y + n.y * w}`;
    const mid = (a: Point, b: Point) => blend(a, b, 0.5);
    shape(`M ${off(shoulder, n1, 3.2)} Q ${off(mid(shoulder, elbow), n1, 5)} ${off(elbow, nm, 5.7)} Q ${off(mid(elbow, wrist), n2, 7)} ${off(wrist, n2, 3.8)} L ${off(wrist, n2, -3.8)} Q ${off(mid(elbow, wrist), n2, -6.5)} ${off(elbow, nm, -5.3)} Q ${off(mid(shoulder, elbow), n1, -5)} ${off(shoulder, n1, -3.2)} Z`);
    line(`M ${off(mid(elbow, wrist), n2, 4.4)} Q ${off(blend(elbow, wrist, 0.75), n2, 3)} ${off(wrist, n2, 1.8)} M ${off(mid(elbow, wrist), n2, -4.4)} Q ${off(blend(elbow, wrist, 0.75), n2, -3)} ${off(wrist, n2, -1.8)}`, 1.05);
    const angle = Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x) - Math.PI / 2;
    ctx.save(); ctx.translate(wrist.x, wrist.y); ctx.rotate(angle);
    shape('M -4.4 -4 Q 0 -3 4.4 -4 L 4 1 Q 0 2 -4 1 Z', white, 1.35);
    dot(2.2, -0.8, 0.65);
    ctx.restore();
    const handAngle = mix(angle, -Math.PI / 2, brace);
    ctx.save(); ctx.translate(wrist.x, wrist.y); ctx.rotate(handAngle);
    shape('M -2 1 Q -3 4 -1 6 Q 0 7 0 4 Q 2 7 3 5 L 2 1 Z', white, 1.2);
    ctx.restore();
  };
  const swing = Math.cos(phase) * walk;
  const leftShoulder = bodyPoint(-12, -79), rightShoulder = bodyPoint(11, -79);
  const leftRest = bodyPoint(-20 + 7 * swing, -50 + 4 * swing);
  const rightRest = bodyPoint(20 - 8 * walk + 12 * swing, -50 - 5 * swing);
  const leftWrist = blend(leftRest, bodyPoint(-25, -53), hang);
  const rightUp = blend(rightRest, bodyPoint(25, -101), hang);
  // The forward shoulder carries the weight as the body sinks.
  const rightBrace = blend(rightUp, point(10, -2.5), land);
  const gripDir = Math.atan2(handY - rightShoulder.y, handX - rightShoulder.x);
  const gripWrist = point(handX - 4 * Math.cos(gripDir), handY - 4 * Math.sin(gripDir));
  const rightWrist = blend(rightBrace, gripWrist, reach);
  ctx.save(); body();
  // The shorts have an asymmetric hem and broad, folded legs.
  shape('M -12 -62 Q 0 -65 12 -62 Q 15 -55 20 -43 Q 12 -40 3 -41 L 0 -52 L -4 -40 Q -12 -41 -20 -44 Q -16 -56 -12 -62 Z', ink);
  line('M -11 -60 Q 0 -58 11 -61 M -8 -58 L -13 -45 M -3 -58 Q -3 -53 -6 -47 M 4 -58 L 10 -44 M 8 -58 L 15 -45', 1.05, white);
  // Loose blouse, tucked into the high waist.
  shape('M -6 -86 Q -13 -84 -14 -79 Q -13 -72 -16 -66 Q -17 -63 -12 -61 Q -7 -59 -2 -62 Q 4 -60 10 -62 Q 15 -63 13 -68 Q 12 -73 14 -79 Q 14 -84 6 -86 Z');
  line('M -12 -73 Q -10 -68 -13 -65 M 10 -72 Q 9 -67 12 -65 M -2 -76 Q 0 -69 -2 -63', 1.05);
  dot(0, -71, 0.75); dot(0, -66, 0.75);
  shape('M -4 -90 L -5 -84 L 0 -77 L 5 -85 L 4 -91 Z');
  shape('M -5 -86 L -9 -83 L -5 -76 L -2 -81 L 0 -77 L -2 -84 Z', white, 1.35);
  shape('M 4 -87 L 8 -84 L 9 -78 L 5 -81 L 0 -77 L 3 -84 Z', white, 1.35);
  // Loose front locks cascade over the shoulder and taper at the waist.
  shape('M -12 -103 Q -17 -100 -14 -95 Q -12 -91 -16 -88 Q -20 -84 -17 -79 Q -15 -75 -18 -72 Q -21 -68 -18 -64 Q -18 -68 -15 -69 Q -12 -72 -14 -76 Q -10 -73 -12 -69 Q -14 -65 -11 -63 Q -12 -67 -9 -70 Q -6 -74 -10 -79 Q -12 -82 -9 -86 Q -7 -90 -10 -94 Q -12 -98 -10 -101 Z', ink, 1.35);
  line('M -14 -95 Q -12 -91 -15 -88 M -16 -83 Q -18 -80 -15 -77 M -12 -79 Q -14 -83 -11 -87 M -11 -75 Q -9 -73 -12 -70', 0.9, white);
  line('M -17 -87 Q -19 -84 -17 -82 M -17 -72 Q -19 -69 -18 -67', 0.85, white);

  // Face and hairline turn toward the direction of travel.
  shape('M -11 -108 Q -10 -116 0 -116 Q 12 -116 13 -106 Q 13 -103 14 -101 Q 16 -99 14 -98 Q 14 -92 8 -89 Q 3 -86 -2 -88 Q -9 -90 -11 -98 Q -15 -98 -15 -102 Q -15 -105 -11 -104 Z');
  line('M -13 -102 Q -11 -103 -10 -100', 1.05);
  shape('M -13 -104 Q -15 -112 -10 -117 Q -5 -122 1 -118 Q 7 -121 13 -114 Q 16 -111 14 -107 Q 11 -112 5 -113 Q 1 -115 -2 -111 Q -5 -107 -10 -105 Q -10 -100 -12 -98 Q -13 -101 -13 -104 Z', ink);
  line('M -11 -111 Q -8 -118 -2 -117 M 2 -117 Q 8 -117 11 -113 M -11 -107 Q -6 -109 -4 -113', 1, white);
  // Brows and eyes lift slightly; the eyelids close smoothly on blink.
  line('M -7 -106 Q -4 -107.5 -1.5 -107.5 M 5 -108 Q 8 -109 11 -108.5', 1.45);
  const eye = (x: number, y: number, w: number) => {
    const h = 2.4 * (1 - blink);
    if (h > 0.25) {
      shape(`M ${x - w} ${y + 0.7} Q ${x - 0.5} ${y - h - 1} ${x + w} ${y - 0.9} Q ${x + 0.7} ${y + h} ${x - w} ${y + 0.7} Z`, white, 1.05);
      dot(x + 0.65 + 0.65 * gaze, y - 1.05, Math.min(1.25, h * 0.72));
    } else line(`M ${x - w} ${y} Q ${x} ${y + 1.3} ${x + w} ${y - 0.5}`, 1.2);
  };
  eye(-4.2, -102, 3.1); eye(8.1, -103.4, 3);
  line('M 2 -101 Q 1 -99 3 -99 M 1 -94 Q 5 -92 8 -95', 1.15);
  line('M -7 -98 L -6 -97 M -5 -99 L -4 -98', 0.8);
  // A short curl overlaps the collar.
  shape('M -11 -100 Q -12 -96 -9 -93 Q -7 -90 -10 -87 Q -13 -84 -10 -81 Q -15 -83 -13 -88 Q -17 -91 -15 -95 Q -13 -98 -14 -101 Z', ink);
  line('M -13 -94 Q -14 -91 -12 -89 M -11 -86 Q -13 -84 -12 -83', 0.9, white);
  ctx.restore();
  // Sleeves sit in front of the hair and clothes, including the supporting arm.
  ctx.save();
  ctx.beginPath(); ctx.rect(-200, -250, 400, 250); ctx.clip();
  sleeve(leftShoulder, leftWrist, -1, 3.5 + 2 * Math.max(0, -swing));
  sleeve(rightShoulder, rightWrist, 1, 6 - 3 * Math.max(0, -swing), land * (1 - reach));
  ctx.restore();
  ctx.restore();
}
