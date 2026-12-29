import { useEffect, useRef } from 'react';
import type { Locale } from '../../types';
import { asset } from '../../lib/assets';
import { playUiSound } from '../../lib/uiSounds';
import { createAlbinaMotion } from './albinaMotion';
import './albinaMascot.css';

type Props = { locale: Locale; playbackEnabled: boolean };
type Pose = [number, number, number, number, number, number, number?];

const cells: Pose[] = [
  [0,350,0,594,176,585],[350,641,0,594,492,584],[641,945,0,594,803,584],[945,1254,0,594,1110,581],
  [0,350,627,1225,177,1213],[350,641,627,1225,492,1213],[641,945,627,1225,803,1214],[945,1254,627,1225,1111,1211],
  [0,330,0,600,178,583],[330,641,0,600,492,584],[641,945,0,600,804,584],[945,1254,0,600,1116,585],
  [0,330,627,1228,175,1214],[330,641,627,1228,489,1214],[641,945,627,1228,803,1214],[945,1254,627,1228,1117,1214],
  [0,355,0,543,185,538,1.14],[365,721,0,543,543,532,1.17],[733,1090,0,543,905,528,1.17],[1090,1448,0,543,1256,538,1.17],
  [0,350,555,1086,168,1050,1.17],[355,723,555,1086,534,1054,1.06],[727,1085,555,1086,893,1050,1.16],[1090,1448,555,1086,1245,1050,1.17],
  [0,440,0,887,240,855,.675],[440,885,0,887,668,855,.675],[885,1320,0,887,1088,855,.675],[1320,1774,0,887,1522,855,.675],
  [0,440,0,887,245,856,.675],[440,877,0,887,659,856,.675],[877,1280,0,887,1068,856,.675],[1280,1774,0,887,1494,856,.675],[0,754,0,1372,378,1350,.425],
  [0,543,0,1024,301,1007,.572],[543,1000,0,1024,761,1007,.572],[1000,1536,0,1024,1219,1007,.572],
];
const atlas = (id: number) => id >= 33 ? 6 : id >= 28 ? 4 : Math.floor(id / 8);

export default function AlbinaMascot({ locale, playbackEnabled }: Props) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const scene = sceneRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!scene || !canvas || !ctx) return;

    const images = new Map<number, HTMLImageElement>();
    [4, 0, 1, 2, 3, 6].forEach((key) => {
      const image = new Image();
      image.fetchPriority = key === 4 ? 'high' : 'low';
      image.src = asset(`albina/poses-${key}.webp`);
      images.set(key, image);
    });

    let width = 0;
    let height = 0;
    let unit = 1;
    let dpr = 1;
    let floor = 0;
    let inset = 24;
    let homeX = 0;
    let limit = 30;
    let motion = createAlbinaMotion(1, limit, 0);
    let raf = 0;
    let previous = 0;
    let disposed = false;
    let framesReady = false;
    let hovering = false;
    let hoverTimer: number | null = null;
    let liftSoundPlayed = false;
    let liftSoundAllowed = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    const cancelHover = () => {
      if (hoverTimer !== null) window.clearTimeout(hoverTimer);
      hoverTimer = null;
    };

    const paintPose = (id: number) => {
      const pose = cells[id];
      const image = images.get(atlas(id));
      if (!pose || !image?.complete || !image.naturalWidth) return;
      const [left, right, top, bottom, mid, sole, z = 1] = pose;
      const sx = id >= 33 ? z * 1.065 : z;
      ctx.drawImage(image, left, top, right - left, bottom - top,
        (left - mid) * sx, (top - sole) * z + 460, (right - left) * sx, (bottom - top) * z);
    };

    const draw = () => {
      if (!width || !height || disposed || !images.get(4)?.complete || !images.get(4)?.naturalWidth) return;
      const j = motion.j;
      const high = motion.high;
      const angle = motion.angle;
      ctx.setTransform(unit * dpr, 0, 0, unit * dpr, 0, 0);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width / unit, height / unit);
      ctx.save();
      ctx.translate(motion.x, floor - high - 460);
      ctx.rotate(angle);
      ctx.scale(motion.facing, 1);
      if (j >= 33 && motion.soft < 1) {
        paintPose(31);
        ctx.globalAlpha = motion.soft;
      }
      paintPose(j);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.translate(motion.x, floor + 3);
      ctx.scale(1, .067);
      const rad = 164 + high * .16;
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
      grad.addColorStop(0, `rgba(87,58,43,${.18 - .11 * high / Math.max(limit, 30)})`);
      grad.addColorStop(1, 'rgba(87,58,43,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-rad, -rad, 2 * rad, 2 * rad);
      ctx.restore();
    };

    const schedule = () => {
      if (raf || disposed || !framesReady || !playbackEnabled || reduced.matches) return;
      raf = requestAnimationFrame(tick);
    };
    const tick = (now: number) => {
      raf = 0;
      motion.advance(previous ? Math.min(.075, (now - previous) / 1000) : 0);
      if (!liftSoundPlayed && liftSoundAllowed && (motion.state === 'held' || motion.state === 'fall') && motion.h > 2) {
        liftSoundPlayed = true;
        playUiSound('swipe_03');
      }
      if (liftSoundAllowed && liftSoundPlayed && motion.state === 'land') {
        liftSoundAllowed = false;
        playUiSound('mascot_land');
      }
      previous = now;
      draw();
      if (motion.active) schedule();
      else previous = 0;
    };
    const resize = () => {
      cancelHover();
      hovering = false;
      const rect = scene.getBoundingClientRect();
      const card = scene.closest<HTMLElement>('.profile-card');
      const portrait = card?.querySelector<HTMLElement>('.portrait');
      width = rect.width;
      height = rect.height;
      if (!width || !height) return;
      inset = card && portrait ? portrait.getBoundingClientRect().left - card.getBoundingClientRect().left : 24;
      unit = (height - inset - 64) / (562.275 + 1.35);
      if (!Number.isFinite(unit) || unit <= 0) return;
      dpr = Math.max(1, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      floor = (height - inset) / unit - 1.35;
      homeX = inset / unit + 110.025;
      limit = Math.max(30, Math.min(348, floor - 635));
      motion = createAlbinaMotion(width / unit, limit, homeX);
      previous = 0;
      draw();
    };
    const coordinates = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return [(event.clientX - rect.left) / unit, (event.clientY - rect.top) / unit] as const;
    };
    const near = (x: number, y: number) => {
      if (!framesReady || Math.abs(x - motion.x) > 220 || y < floor - motion.h - 650 || y > floor - motion.h) return false;
      const px = Math.max(0, Math.min(canvas.width - 9, Math.round(x * unit * dpr) - 4));
      const py = Math.max(0, Math.min(canvas.height - 9, Math.round(y * unit * dpr) - 4));
      const pixels = ctx.getImageData(px, py, 9, 9).data;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] && pixels[i + 2] < 234) return true;
      return false;
    };
    const down = (event: PointerEvent) => {
      if (!event.isTrusted || !playbackEnabled || reduced.matches || !framesReady || event.button !== 0 || motion.pointer !== null) return;
      const [x, y] = coordinates(event);
      if (!near(x, y)) return;
      cancelHover();
      playUiSound('button');
      canvas.setPointerCapture(event.pointerId);
      hovering = false;
      motion.take(x, y, event.pointerId, event.pointerType === 'touch');
      liftSoundPlayed = motion.h > 2;
      liftSoundAllowed = true;
      canvas.style.cursor = 'grabbing';
      schedule();
    };
    const move = (event: PointerEvent) => {
      if (!playbackEnabled || reduced.matches || !framesReady) return;
      const [x, y] = coordinates(event);
      if (motion.pointer !== null) {
        if (motion.pointer === event.pointerId) { motion.move(x, y); schedule(); }
      } else if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
        if (near(x, y)) {
          if (!hovering && event.isTrusted) {
            cancelHover();
            hoverTimer = window.setTimeout(() => {
              hoverTimer = null;
              if (hovering && !disposed && playbackEnabled && !reduced.matches) playUiSound('mascot_hover');
            }, 70);
          }
          hovering = true; motion.notice(); canvas.style.cursor = 'grab'; schedule();
        }
        else {
          canvas.style.cursor = 'default';
          if (hovering) {
            cancelHover();
            hovering = false;
            motion.miss();
            if (motion.active) schedule();
          }
        }
      }
    };
    const up = (event: PointerEvent) => {
      if (motion.pointer !== event.pointerId) return;
      const [x, y] = coordinates(event);
      motion.move(x, y);
      motion.letGo();
      canvas.style.cursor = 'default';
      schedule();
    };
    const lost = (event: PointerEvent) => {
      if (motion.pointer === event.pointerId) { liftSoundAllowed = false; motion.letGo(); canvas.style.cursor = 'default'; schedule(); }
    };
    const leave = (event: PointerEvent) => { if (event.pointerType !== 'touch') { cancelHover(); hovering = false; motion.leave(); schedule(); } };
    const blur = () => {
      const pointer = motion.pointer;
      if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
      cancelHover();
      motion.reset();
      canvas.style.cursor = 'default';
      previous = 0;
      draw();
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.target !== canvas || !playbackEnabled || reduced.matches || !framesReady) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        cancelHover();
        const pointer = motion.pointer;
        if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
        motion.reset();
        hovering = false;
        canvas.style.cursor = 'default';
        previous = 0;
        draw();
      }
      else if ((event.key === 'Enter' || event.code === 'Space') && !event.repeat && motion.pointer === null) { event.preventDefault(); liftSoundPlayed = false; liftSoundAllowed = event.isTrusted; motion.example(); schedule(); }
    };
    const motionChange = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      const pointer = motion.pointer;
      if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
      cancelHover();
      motion.reset();
      canvas.style.cursor = 'default';
      previous = 0;
      draw();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(scene);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', lost);
    canvas.addEventListener('lostpointercapture', lost);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('keydown', keydown);
    window.addEventListener('blur', blur);
    reduced.addEventListener('change', motionChange);
    const priority = images.get(4)!;
    priority.decode().then(() => {
      if (!disposed) draw();
      return Promise.all([...images.entries()].filter(([key]) => key !== 4).map(([, image]) => image.decode()));
    }).then(() => {
      if (!disposed && priority.naturalWidth) { framesReady = true; draw(); }
    }).catch(() => undefined);
    const viewport = scene.closest<HTMLElement>('.scene-viewport');
    const styleObserver = viewport ? new MutationObserver(resize) : null;
    if (viewport && styleObserver) styleObserver.observe(viewport, { attributes: true, attributeFilter: ['style'] });
    window.addEventListener('resize', resize);
    return () => {
      disposed = true;
      cancelHover();
      observer.disconnect();
      styleObserver?.disconnect();
      if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', lost);
      canvas.removeEventListener('lostpointercapture', lost);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('keydown', keydown);
      window.removeEventListener('blur', blur);
      window.removeEventListener('resize', resize);
      reduced.removeEventListener('change', motionChange);
    };
  }, [playbackEnabled]);

  return <div className="albina-mascot-scene" ref={sceneRef}>
    <canvas className="albina-mascot" ref={canvasRef} tabIndex={0} role="button" aria-label={locale === 'ru' ? 'Альбина. Нажмите Enter или пробел для примера движения.' : 'Albina. Press Enter or Space for a motion demo.'} />
  </div>;
}
