import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../types';
import type { AlbinaScene } from './albinaScene';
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
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let motion: AlbinaMotion | undefined;
    let scene: AlbinaScene | undefined;
    let active = true;
    let width = 0, height = 0, unit = 1;
    let frame = 0, last = 0, pointer: number | null = null, inView = true;
    let nearFigure = false;

    function paint() {
      if (!motion || !scene || !canvas || !grip || !width || !height) return;
      scene.render(motion.pose, motion.x, motion.y, motion.direction, unit, width, height);
      const gripLeft = Math.max(-4, motion.x - 27);
      grip.style.transform = `translate(${gripLeft * unit}px, ${(motion.y - 120) * unit}px) scale(${unit})`;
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
      canvas.width = Math.round((width + 48) * density);
      canvas.height = Math.round(height * density);
      const rectScale = rect.width / (width || 1);
      unit = Math.min(width / 90, Math.max(1, (height - 64 / rectScale) / 120), height / 132);
      if (motion) motion.resize(width / unit, height / unit);
      else {
        motion = new AlbinaMotion(width / unit, height / unit);
        if (reduced.matches) motion.step(1 / 120, true);
      }
      grip.style.width = '54px';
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
        paint();
      }
      requestDraw();
    }
    function point(event: PointerEvent) {
      const rect = stage!.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * width / (rect.width || 1) / unit,
        y: (event.clientY - rect.top) * height / (rect.height || 1) / unit,
      };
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
      if (pointer === null && event.pointerType === 'mouse') updateProximity(event, x, y);
      else if (pointer === event.pointerId) motion.move(x, y);
      else return;
      requestDraw();
    }
    function updateProximity(event: PointerEvent, x: number, y: number) {
      if (!motion || pointer !== null || !playbackEnabled || hidden || document.hidden || !inView ||
          document.querySelector('dialog[open], [role="dialog"]') ||
          event.pointerType !== 'mouse' || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      const left = Math.max(-4, motion.x - 27), top = motion.y - 120;
      const margin = nearFigure ? 18 : 12;
      const next = x >= left - margin && x <= left + 54 + margin &&
        y >= top - margin && y <= top + 120 + margin;
      if (next === nearFigure) return;
      nearFigure = next;
      motion.hover(next, x, y);
      requestDraw();
    }
    function pointerOut(event: PointerEvent) {
      if (event.relatedTarget !== null || !nearFigure || !motion || pointer !== null) return;
      nearFigure = false;
      motion.hover(false, motion.x, motion.y);
      requestDraw();
    }
    function clearBlockedHover() {
      if (!document.querySelector('dialog[open], [role="dialog"]') || !nearFigure || !motion) return;
      nearFigure = false;
      motion.hover(false, motion.x, motion.y);
      requestDraw();
    }
    function release() {
      if (pointer === null || !motion) return;
      const id = pointer;
      pointer = null;
      motion.release();
      motion.hover(false, motion.x, motion.y);
      nearFigure = false;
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
    const sceneViewport = stage.closest('.scene-viewport');
    const sceneScaleObserver = sceneViewport ? new MutationObserver(resize) : undefined;
    sceneScaleObserver?.observe(sceneViewport!, { attributes: true, attributeFilter: ['style'] });
    const modalObserver = new MutationObserver(clearBlockedHover);
    modalObserver.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'role', 'aria-modal'],
    });
    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) release();
      schedule();
    });
    intersection.observe(stage);
    grip.addEventListener('pointerdown', down);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    grip.addEventListener('lostpointercapture', end);
    grip.addEventListener('click', click);
    window.addEventListener('blur', release);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerout', pointerOut);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', schedule);
    reduced.addEventListener('change', schedule);
    resize();
    void import('./albinaScene').then(async ({ createAlbinaScene }) => {
      if (!active) return;
      try {
        const source = new Image();
        source.src = new URL('./albina.png', import.meta.url).href;
        await source.decode();
        if (!active) return;
        scene = createAlbinaScene(canvas);
        paint();
        schedule();
      } catch {
        // Keep the profile UI usable on browsers without WebGL.
        canvas.style.display = 'none';
        grip.style.display = 'none';
      }
    }).catch(() => {
      if (!active) return;
      canvas.style.display = 'none';
      grip.style.display = 'none';
    });
    schedule();
    return () => {
      active = false;
      release();
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      sceneScaleObserver?.disconnect();
      modalObserver.disconnect();
      intersection.disconnect();
      grip.removeEventListener('pointerdown', down);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
      grip.removeEventListener('lostpointercapture', end);
      grip.removeEventListener('click', click);
      window.removeEventListener('blur', release);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerout', pointerOut);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', schedule);
      reduced.removeEventListener('change', schedule);
      scene?.dispose();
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
