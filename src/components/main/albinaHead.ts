import type { AlbinaPose } from './drawAlbina';
import type { BodyPose } from './albinaPoses';

// All paths and joints use coordinates in the original illustration.
const paths = {
  body: 'M 850 47 Q 861 44 874 51 Q 889 44 904 54 Q 927 62 944 83 Q 958 100 967 121 Q 974 138 972 149 Q 982 160 979 174 Q 988 187 981 201 Q 987 216 978 236 L 998 280 Q 1012 305 1024 332 L 1048 384 Q 1048 403 1041 423 Q 1055 439 1066 451 Q 1076 468 1071 486 L 1060 516 Q 1049 540 1023 546 L 1012 555 Q 1004 558 999 551 L 988 530 Q 979 512 967 500 Q 955 487 940 488 Q 913 494 894 508 Q 859 533 837 552 L 800 570 Q 795 553 793 538 Q 796 510 795 489 Q 788 460 777 435 Q 766 404 756 379 Q 747 390 735 402 Q 725 410 723 398 Q 720 384 728 370 Q 718 357 723 341 Q 724 329 734 316 Q 735 299 745 282 Q 748 265 755 249 Q 746 231 752 216 Q 760 201 771 189 Q 760 184 767 164 Q 771 145 786 127 Q 787 111 802 93 Q 817 65 837 53 Z',
  upper: 'M 777 306 Q 794 301 807 323 L 810 365 Q 811 408 803 457 L 796 497 Q 791 515 784 526 L 700 523 Q 709 498 724 470 Q 737 439 745 402 Q 751 363 759 342 Q 767 321 777 306 Z',
  lower: 'M 708 493 Q 730 492 754 500 Q 777 502 797 493 Q 799 528 800 561 Q 800 593 791 614 Q 782 625 765 628 L 760 632 Q 757 664 751 689 L 740 688 L 700 685 L 689 682 L 681 680 Q 686 653 691 629 Q 681 617 677 592 Q 688 559 700 523 Z',
  hand: 'M 700 681 L 741 685 Q 739 705 732 718 L 735 733 Q 738 741 733 745 Q 733 752 729 753 Q 727 758 723 756 Q 720 760 716 756 L 705 743 Q 699 730 699 713 Q 697 699 700 681 Z',
  pocket: 'M 943 485 Q 960 482 971 500 Q 987 522 999 551 L 1005 570 L 988 571 Q 979 543 963 523 L 939 502 Z',
  looseHair: 'M 739 297 Q 728 312 726 326 Q 719 334 720 346 Q 716 356 724 367 Q 719 353 724 345 Q 723 335 731 326 Q 731 315 739 297 Z M 729 360 Q 719 371 720 383 Q 718 396 725 404 Q 721 392 725 384 Q 723 374 732 365 Z',
} as const;
const clips = new Map<string, Path2D>();
function clipped(ctx: CanvasRenderingContext2D, img: HTMLImageElement, name: keyof typeof paths) {
  let clip = clips.get(name);
  if (!clip) { clip = new Path2D(paths[name]); clips.set(name, clip); }
  ctx.save();
  ctx.clip(clip);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}
const shoulder = { x: 790, y: 302 };
const elbow = { x: 747, y: 505 };
const wrist = { x: 716, y: 722 };
const waist = { x: 870, y: 510 };
const rotate = (x: number, y: number, a: number) => ({
  x: x * Math.cos(a) - y * Math.sin(a),
  y: x * Math.sin(a) + y * Math.cos(a),
});

function eyes(ctx: CanvasRenderingContext2D, img: HTMLImageElement, pose: AlbinaPose) {
  // Tint only the original irises, preserving their highlights and shading.
  for (const [x, y, rx, ry] of [[874, 166, 4.7, 4.4], [925, 153, 4.5, 4.2]]) {
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#a7642d'; ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
    ctx.restore();
  }
  if (pose.blink < 0.02) return;
  // Cover the eyes with nearby cheek texture, then compress the original lid.
  for (const [x, y, w, h] of [[877, 169, 13, 8], [927, 156, 12, 8]]) {
    const b = Math.min(1, pose.blink);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.57, h * 0.64, -0.23, 0, Math.PI * 2); ctx.clip();
    ctx.globalAlpha = b;
    ctx.drawImage(img, x - w / 2, y + 8, w, h, x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4);
    ctx.globalAlpha = b;
    ctx.drawImage(img, x - w / 2, y - h / 2 - 1, w, 3, x - w / 2, y - 1, w, 1.7);
    ctx.restore();
  }
}

export function drawAlbinaUpper(ctx: CanvasRenderingContext2D, img: HTMLImageElement, pose: AlbinaPose, body: BodyPose) {
  if (!img.complete || !img.naturalWidth) return;

  const transformBody = (p: { x: number; y: number }) => {
    const r = rotate(p.x - waist.x, p.y - waist.y, body.tilt);
    return { x: waist.x + body.hipX + r.x, y: waist.y + body.hipY + r.y };
  };
  const s = transformBody(shoulder);
  const e = { x: body.elbow[0], y: body.elbow[1] };
  const w = { x: body.wrist[0], y: body.wrist[1] };

  // Join the tilted shirt hem to the waistband, which follows the hips.
  if (Math.abs(body.tilt) > 0.001) {
    const hem = [[800, 570], [837, 552], [894, 508], [940, 488], [967, 500]]
      .map(([x, y]) => transformBody({ x, y }));
    const edge = [...hem, { x: 994 + body.hipX, y: 565 + body.hipY },
      { x: 1000 + body.hipX, y: 594 + body.hipY },
      { x: 896 + body.hipX, y: 623 + body.hipY },
      { x: 801 + body.hipX, y: 602 + body.hipY }];
    const xs = edge.map(p => p.x), ys = edge.map(p => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    ctx.save(); ctx.beginPath(); ctx.moveTo(edge[0].x, edge[0].y);
    for (const p of edge.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.closePath(); ctx.clip();
    ctx.globalAlpha = Math.min(1, Math.abs(body.tilt) * 15);
    ctx.drawImage(img, 820, 600, 120, 70, x, y, Math.max(...xs) - x, Math.max(...ys) - y);
    ctx.restore();
  }

  // Map each sleeve segment along its authored joint axis. The transverse
  // dimension stays unchanged, preserving the width of the fabric.
  const segment = (
    from: { x: number; y: number }, to: { x: number; y: number },
    destFrom: { x: number; y: number }, destTo: { x: number; y: number },
  ) => {
    const dx = to.x - from.x, dy = to.y - from.y;
    const tx = destTo.x - destFrom.x, ty = destTo.y - destFrom.y;
    ctx.translate(destFrom.x, destFrom.y);
    ctx.rotate(Math.atan2(ty, tx));
    ctx.scale(Math.hypot(tx, ty) / Math.max(1, Math.hypot(dx, dy)), 1);
    ctx.rotate(-Math.atan2(dy, dx));
    ctx.translate(-from.x, -from.y);
  };

  ctx.save();
  segment(shoulder, elbow, s, e);
  clipped(ctx, img, 'upper');
  // Replace hair underneath the original shoulder when the sleeve lifts.
  const upperAngle = Math.atan2(e.y - s.y, e.x - s.x) -
    Math.atan2(elbow.y - shoulder.y, elbow.x - shoulder.x);
  const fabric = Math.max(0, Math.min(1, (Math.abs(upperAngle) - 0.025) / 0.12));
  if (fabric > 0) {
    ctx.save(); ctx.clip(new Path2D(paths.upper)); ctx.globalAlpha = fabric;
    ctx.drawImage(img, 920, 320, 45, 110, 700, 303, 112, 223);
    ctx.restore();
  }
  ctx.restore();

  if (Math.hypot(e.x - elbow.x, e.y - elbow.y) > 0.1) {
    ctx.save(); ctx.beginPath(); ctx.arc(e.x, e.y, 23, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(img, 920, 400, 45, 45, e.x - 23, e.y - 23, 46, 46);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(waist.x + body.hipX, waist.y + body.hipY);
  ctx.rotate(body.tilt);
  ctx.translate(-waist.x, -waist.y);
  clipped(ctx, img, 'pocket');
  clipped(ctx, img, 'body');
  clipped(ctx, img, 'looseHair');
  eyes(ctx, img, pose);
  ctx.restore();
  // The free forearm and hand stay in front of the torso and pocket.
  ctx.save();
  segment(elbow, wrist, e, w);
  clipped(ctx, img, 'lower');
  clipped(ctx, img, 'hand');
  ctx.restore();
}
