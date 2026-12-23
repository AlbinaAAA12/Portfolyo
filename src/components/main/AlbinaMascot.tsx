import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../types';
import { drawAlbina } from './drawAlbina';
import { AlbinaMotion } from './albinaMotion';
import './albinaMascot.css';

const storageKey = 'albina-mascot-hidden';

function readHidden() {
  try { return sessionStorage.getItem(storageKey) === 'true'; }
  catch { return false; }
}

export default function AlbinaMascot({ locale, playbackEnabled }: { locale: Locale; playbackEnabled: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gripRef = useRef<HTMLButtonElement>(null);
  const [hidden, setHidden] = useState(readHidden);
  const label = hidden
    ? (locale === 'ru' ? 'Показать маскота' : 'Show mascot')
    : (locale === 'ru' ? 'Скрыть маскота' : 'Hide mascot');

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const grip = gripRef.current;
    if (!stage || !canvas || !grip || hidden) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let motion: AlbinaMotion | undefined;
    let width = 0, height = 0, unit = 1, ink = '#202124';
    let frame = 0, last = 0, pointer: number | null = null, inView = true;

    function paint() {
      if (!motion || !ctx || !canvas || !grip || !width || !height) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(canvas.width / width * unit, 0, 0, canvas.height / height * unit, 0, 0);
      ctx.save();
      ctx.translate(motion.x, motion.y);
      ctx.scale(motion.direction, 1);
      drawAlbina(ctx, ink, motion.pose);
      ctx.restore();
      grip.style.transform = `translate(${(motion.x - 32) * unit}px, ${(motion.y - 120) * unit}px) scale(${unit})`;
      if (grip.dataset.state !== motion.state) grip.dataset.state = motion.state;
    }

    function resize() {
      if (!stage || !canvas || !grip) return;
      width = stage.clientWidth;
      height = stage.clientHeight;
      if (!width || !height) return;
      const rect = stage.getBoundingClientRect();
      const scale = Math.max(1, rect.width / width, rect.height / height);
      const density = Math.min(3, Math.max(2, (window.devicePixelRatio || 1) * scale));
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      unit = Math.min(1, width / 64, height / 120);
      ink = getComputedStyle(stage).getPropertyValue('--ink').trim() || '#202124';
      if (motion) motion.resize(width / unit, height / unit);
      else {
        motion = new AlbinaMotion(width / unit, height / unit);
        if (reduced.matches) motion.step(1 / 120, true);
      }
      grip.style.width = '64px';
      grip.style.height = '120px';
      paint();
    }

    function tick(time: number) {
      frame = 0;
      if (!playbackEnabled || document.hidden || !inView || !motion) return;
      const dt = reduced.matches ? 0.15 : last ? Math.min((time - last) / 1000, 0.04) : 0;
      last = time;
      motion.step(dt, reduced.matches);
      paint();
      if (!reduced.matches) frame = requestAnimationFrame(tick);
    }
    function requestDraw() {
      if (!frame && playbackEnabled && !document.hidden && inView) {
        frame = requestAnimationFrame(tick);
      }
    }
    function schedule() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (reduced.matches && motion) {
        motion.step(1 / 120, true);
        if (motion.state !== 'drag') neutralPose();
        paint();
      }
      requestDraw();
    }
    function neutralPose() {
      if (!motion) return;
      Object.assign(motion.pose, {
        phase: 0, walk: 0, blink: 0, gaze: 0, sway: 0, hang: 0,
        land: 0, reach: 0, handX: 24, handY: -43,
      });
    }
    function point(event: PointerEvent) {
      const rect = stage!.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * width / (rect.width || 1) / unit,
        y: (event.clientY - rect.top) * height / (rect.height || 1) / unit,
      };
    }
    function enter(event: PointerEvent) {
      if (event.pointerType === 'touch' || !playbackEnabled || !motion || pointer !== null) return;
      const { x, y } = point(event);
      motion.hover(true, x, y);
      requestDraw();
    }
    function leave(event: PointerEvent) {
      if (event.pointerType === 'touch' || !motion || pointer !== null) return;
      const { x, y } = point(event);
      motion.hover(false, x, y);
      requestDraw();
    }
    function down(event: PointerEvent) {
      if (!playbackEnabled || !motion || pointer !== null || event.button !== 0) return;
      const { x, y } = point(event);
      pointer = event.pointerId;
      grip!.setPointerCapture(pointer);
      motion.grab(x, y);
      requestDraw();
    }
    function move(event: PointerEvent) {
      if (!motion || !playbackEnabled) return;
      const { x, y } = point(event);
      if (pointer === null && event.pointerType !== 'touch') motion.hover(true, x, y);
      else if (pointer === event.pointerId) motion.move(x, y);
      else return;
      requestDraw();
    }
    function release() {
      if (pointer === null || !motion) return;
      const id = pointer;
      pointer = null;
      motion.release();
      motion.hover(false, motion.x, motion.y);
      if (reduced.matches) neutralPose();
      if (grip!.hasPointerCapture(id)) grip!.releasePointerCapture(id);
      if (reduced.matches) paint();
      requestDraw();
    }
    function end(event: PointerEvent) {
      if (pointer === event.pointerId) release();
    }
    function click(event: MouseEvent) {
      if (event.detail === 0 && playbackEnabled && motion) {
        motion.jump();
        requestDraw();
      }
    }
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) release();
      schedule();
    });
    intersection.observe(stage);
    grip.addEventListener('pointerenter', enter);
    grip.addEventListener('pointerleave', leave);
    grip.addEventListener('pointerdown', down);
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    grip.addEventListener('lostpointercapture', end);
    grip.addEventListener('click', click);
    window.addEventListener('blur', release);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', schedule);
    reduced.addEventListener('change', schedule);
    resize();
    schedule();
    return () => {
      release();
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      intersection.disconnect();
      grip.removeEventListener('pointerenter', enter);
      grip.removeEventListener('pointerleave', leave);
      grip.removeEventListener('pointerdown', down);
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
      grip.removeEventListener('lostpointercapture', end);
      grip.removeEventListener('click', click);
      window.removeEventListener('blur', release);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', schedule);
      reduced.removeEventListener('change', schedule);
    };
  }, [hidden, playbackEnabled]);

  return <div className="mascot-stage" ref={stageRef}>
    <canvas ref={canvasRef} aria-hidden="true" hidden={hidden} />
    <button ref={gripRef} type="button" className="mascot-grip" hidden={hidden}
      disabled={!playbackEnabled} aria-label={locale === 'ru' ? 'Подбросить Альбину' : 'Make Albina jump'} />
    <button type="button" className="mascot-visibility" aria-label={label} title={label}
      aria-pressed={hidden} onClick={() => {
        const next = !hidden;
        setHidden(next);
        try { sessionStorage.setItem(storageKey, String(next)); } catch { /* Storage may be unavailable. */ }
      }}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 12.2c2.4-4.3 5.7-6.4 9.5-6.4 4.1 0 7.1 2.2 9.5 6.2-2.5 4.1-5.8 6.2-9.6 6.2-4 0-7.1-2.1-9.4-6z" />
        <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
        {!hidden && <path d="M4 20 20 4" />}
      </svg>
    </button>
  </div>;
}
