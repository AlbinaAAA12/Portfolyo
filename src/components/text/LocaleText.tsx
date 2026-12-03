import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { animate, AnimatePresence, motion, useIsPresent, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import type { Locale } from '../../types';
import './LocaleText.css';

type LocaleTextProps = {
  text: string;
  locale: Locale;
  className?: string;
};

type Glyph = {
  key: string;
  value: string;
  x: number;
  y: number;
  index: number;
  startX: number;
  fontSize: number;
  delay: number;
  phase: 'present' | 'entering' | 'exiting';
  epoch: number;
};

type Position = { key: string; value: string; x: number; y: number; index: number; fontSize: number };

function splitGraphemes(value: string) {
  const Segmenter = (Intl as unknown as { Segmenter?: new (locale?: string, options?: { granularity: 'grapheme' }) => { segment: (text: string) => Iterable<{ segment: string }> } }).Segmenter;
  if (Segmenter) return Array.from(new Segmenter(undefined, { granularity: 'grapheme' }).segment(value), (part) => part.segment);
  return Array.from(value);
}

function keyedGraphemes(value: string) {
  const counts = new Map<string, number>();
  return splitGraphemes(value).map((part) => {
    const occurrence = counts.get(part) ?? 0;
    counts.set(part, occurrence + 1);
    return { key: `${part}\u0000${occurrence}`, value: part };
  });
}

function measurePositions(element: HTMLElement, text: string): Position[] {
  const textNode = element.firstChild;
  if (!(textNode instanceof Text)) return [];
  const scaleX = element.offsetWidth ? element.getBoundingClientRect().width / element.offsetWidth : 1;
  const scaleY = element.offsetHeight ? element.getBoundingClientRect().height / element.offsetHeight : 1;
  const bounds = element.getBoundingClientRect();
  const fontSize = Number.parseFloat(getComputedStyle(element).fontSize) || 16;
  let offset = 0;
  return keyedGraphemes(text).map(({ key, value }, index) => {
    const range = document.createRange();
    range.setStart(textNode, offset);
    offset += value.length;
    range.setEnd(textNode, offset);
    const rect = range.getBoundingClientRect();
    return {
      key,
      value,
      x: (rect.left - bounds.left) / (scaleX || 1),
      y: (rect.top - bounds.top) / (scaleY || 1),
      index,
      fontSize,
    };
  });
}

const GlyphView = memo(function GlyphView({ glyphKey, value, x, y, startX, fontSize, delay, phase, epoch, onAnimationComplete }: {
  glyphKey: string;
  value: string;
  x: number;
  y: number;
  startX: number;
  fontSize: number;
  delay: number;
  phase: Glyph['phase'];
  epoch: number;
  onAnimationComplete: (key: string, epoch: number, phase: Glyph['phase']) => void;
}) {
  const exiting = phase === 'exiting';
  const entering = phase === 'entering';
  const gx = useMotionValue(entering ? startX : x);
  const gy = useMotionValue(entering ? y + fontSize * 0.3 : y);
  const scale = useMotionValue(entering ? 0.68 : 1);
  const fade = useMotionValue(entering ? 0 : 1);
  const filter = useTransform(fade, (value) => `blur(${(1 - value) * fontSize * 0.35}px)`);
  const callbackRef = useRef(onAnimationComplete);
  const appliedPhase = useRef<Glyph['phase'] | null>(null);
  const appliedEpoch = useRef<number | null>(null);
  callbackRef.current = onAnimationComplete;

  const targetX = exiting ? x + fontSize * 0.2 : x;
  const targetY = exiting ? y - fontSize * 0.25 : y;
  const coordinateDelay = useRef(phase === 'present' ? 0 : delay);
  coordinateDelay.current = phase === 'present' ? 0 : delay;

  useEffect(() => {
    const positionDelay = coordinateDelay.current;
    const xControl = animate(gx, targetX, { type: 'spring', stiffness: 300, damping: 22, mass: 0.65, delay: positionDelay });
    const yControl = animate(gy, targetY, { type: 'spring', stiffness: 300, damping: 22, mass: 0.65, delay: positionDelay });
    return () => { xControl.stop(); yControl.stop(); };
  }, [gx, gy, targetX, targetY]);

  useEffect(() => {
    if (appliedPhase.current === phase && appliedEpoch.current === epoch) return;
    appliedPhase.current = phase;
    appliedEpoch.current = epoch;

    if (phase === 'present') {
      // The fade and scale can finish on separate clocks; settle exactly at the final pose.
      fade.set(1);
      scale.set(1);
      return;
    }

    let active = true;
    const targetFade = phase === 'entering' ? 1 : 0;
    const targetScale = phase === 'entering' ? 1 : 0.68;
    const fadeControl = animate(fade, targetFade, {
      duration: phase === 'entering' ? 0.3 : 0.22,
      delay,
      ease: [0.22, 1, 0.36, 1],
    });
    const scaleControl = animate(scale, targetScale, {
      type: 'spring', stiffness: 300, damping: 22, mass: 0.65, delay,
    });
    void fadeControl.then(() => {
      if (active) callbackRef.current(glyphKey, epoch, phase);
    });
    return () => {
      active = false;
      fadeControl.stop();
      scaleControl.stop();
      appliedPhase.current = null;
      appliedEpoch.current = null;
    };
  }, [phase, epoch, delay, fade, scale, glyphKey]);

  return <motion.span
    className="locale-text__glyph"
    data-glyph-phase={phase}
    aria-hidden="true"
    style={{ x: gx, y: gy, scale, opacity: fade, filter }}>
    {value.trim() ? value : '\u00a0'}
  </motion.span>;
});

/** Inline text that morphs changed labels per grapheme while preserving natural text sizing. */
export function LocaleText({ text, locale, className }: LocaleTextProps) {
  const flowRef = useRef<HTMLSpanElement>(null);
  const initialized = useRef(false);
  const epoch = useRef(0);
  const currentKeys = useRef(new Set<string>());
  const previous = useRef<{ text: string; locale: Locale } | null>(null);
  const prefersReduced = useReducedMotion();
  const [mediaReduced, setMediaReduced] = useState(false);
  const [glyphs, setGlyphs] = useState<Glyph[]>([]);
  const [ready, setReady] = useState(false);
  const reducedMotion = !!prefersReduced || mediaReduced;

  useLayoutEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMediaReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useLayoutEffect(() => {
    const flow = flowRef.current;
    if (!flow) return;
    const prev = previous.current;
    const textAndLocaleChanged = !!prev && prev.text !== text && prev.locale !== locale;
    let firstMeasure = true;
    let active = true;
    let resizeFrame = 0;
    const measure = () => {
      if (!active || !flowRef.current) return;
      const positions = measurePositions(flowRef.current, text);
      const nextKeys = new Set(positions.map((position) => position.key));
      const nextEpoch = ++epoch.current;
      const animateChange = initialized.current && firstMeasure && textAndLocaleChanged && !reducedMotion;
      setGlyphs((previous) => {
        const old = new Map(previous.map((glyph) => [glyph.key, glyph]));
        const unmatchedOld = previous.filter((glyph) => glyph.phase !== 'exiting' && !nextKeys.has(glyph.key) && !/^\s+$/u.test(glyph.value));
        const unmatchedNew = positions.filter((position) => !old.has(position.key) && !/^\s+$/u.test(position.value));
        const pairedStartX = new Map<string, number>();
        if (animateChange && unmatchedOld.length && unmatchedNew.length) {
          const pairCount = Math.min(unmatchedOld.length, unmatchedNew.length);
          if (unmatchedOld.length <= unmatchedNew.length) {
            for (let oldIndex = 0; oldIndex < pairCount; oldIndex += 1) {
              const newIndex = pairCount === 1
                ? Math.round((unmatchedNew.length - 1) / 2)
                : Math.round(oldIndex * (unmatchedNew.length - 1) / (pairCount - 1));
              pairedStartX.set(unmatchedNew[newIndex].key, unmatchedOld[oldIndex].x);
            }
          } else {
            for (let newIndex = 0; newIndex < pairCount; newIndex += 1) {
              const oldIndex = pairCount === 1
                ? Math.round((unmatchedOld.length - 1) / 2)
                : Math.round(newIndex * (unmatchedOld.length - 1) / (pairCount - 1));
              pairedStartX.set(unmatchedNew[newIndex].key, unmatchedOld[oldIndex].x);
            }
          }
        }
        const next: Glyph[] = positions.map((position) => {
          const prior = old.get(position.key);
          old.delete(position.key);
          const isSpace = /^\s+$/u.test(position.value);
          const phase = prior?.phase === 'entering'
            ? 'entering'
            : prior?.phase === 'exiting' && animateChange
              ? 'entering'
              : !animateChange || prior || isSpace
                ? 'present'
                : 'entering';
          return {
            ...position,
            phase,
            startX: prior?.phase === 'entering'
              ? prior.startX
              : prior?.phase === 'exiting'
                ? prior.x
                : pairedStartX.get(position.key) ?? position.x,
            delay: phase === 'entering'
              ? prior?.phase === 'entering'
                ? prior.delay
                : 0.04 + Math.min(position.index * 0.012, 0.12)
              : 0,
            epoch: prior?.phase === phase
              ? prior.epoch
              : nextEpoch,
          };
        });
        for (const prior of old.values()) {
          if (prior.phase === 'exiting') next.push(prior);
          else if (animateChange && !/^\s+$/u.test(prior.value)) {
            next.push({ ...prior, phase: 'exiting', delay: Math.min(prior.index * 0.012, 0.12), epoch: nextEpoch });
          }
        }
        return next;
      });
      currentKeys.current = nextKeys;
      initialized.current = true;
      previous.current = { text, locale };
      firstMeasure = false;
      setReady(true);
    };
    const scheduleMeasure = () => {
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        measure();
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(flow);
    const layoutContainer = flow.parentElement?.parentElement ?? flow.parentElement;
    if (layoutContainer && layoutContainer !== flow) observer.observe(layoutContainer);
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    void document.fonts?.ready.then(() => { if (active) measure(); });
    return () => {
      active = false;
      observer.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
    };
  }, [text, locale, reducedMotion]);

  useLayoutEffect(() => {
    if (!reducedMotion) return;
    setGlyphs((previous) => previous.filter((glyph) => currentKeys.current.has(glyph.key)).map((glyph) => ({ ...glyph, phase: 'present' })));
  }, [reducedMotion]);

  const handleAnimationComplete = (key: string, completedEpoch: number, phase: Glyph['phase']) => {
    setGlyphs((previous) => {
      const current = previous.find((glyph) => glyph.key === key);
      if (!current || current.phase !== phase || current.epoch !== completedEpoch) return previous;
      if (phase === 'entering') {
        return currentKeys.current.has(key)
          ? previous.map((glyph) => glyph.key === key ? { ...glyph, phase: 'present' } : glyph)
          : previous;
      }
      if (phase === 'exiting' && !currentKeys.current.has(key)) return previous.filter((glyph) => glyph.key !== key);
      return previous;
    });
  };
  const handleAnimationCompleteCallback = useCallback(handleAnimationComplete, []);

  return <span className={`locale-text${className ? ` ${className}` : ''}`} lang={locale} data-locale-text data-ready={ready || undefined} data-reduced-motion={reducedMotion || undefined}>
    <span ref={flowRef} className="locale-text__flow">{text}</span>
    {ready && !reducedMotion && <span className="locale-text__visual" aria-hidden="true">
      {glyphs.map((glyph) => <GlyphView
        key={glyph.key}
        glyphKey={glyph.key}
        value={glyph.value}
        x={glyph.x}
        y={glyph.y}
        startX={glyph.startX}
        fontSize={glyph.fontSize}
        delay={glyph.delay}
        phase={glyph.phase}
        epoch={glyph.epoch}
        onAnimationComplete={handleAnimationCompleteCallback}
      />)}
    </span>}
  </span>;
}

type LocaleBlockProps = {
  locale: Locale;
  children: ReactNode;
  className?: string;
};

function LocaleBlockContent({ children, reducedMotion }: { children: ReactNode; reducedMotion: boolean }) {
  const isPresent = useIsPresent();
  return <motion.span
    className="locale-block__content"
    initial={{ opacity: 0, filter: 'blur(6px)' }}
    animate={{ opacity: 1, filter: 'blur(0px)' }}
    exit={reducedMotion ? { opacity: 0, filter: 'blur(0px)', transition: { duration: 0 } } : { opacity: 0, filter: 'blur(6px)', transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } }}
    transition={reducedMotion ? { duration: 0 } : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
    aria-hidden={!isPresent || undefined}
    inert={!isPresent}
    data-exiting={!isPresent || undefined}
    data-locale-content>
    {children}
  </motion.span>;
}

/** Block prose crossfades on locale changes while the latest content controls layout. */
export function LocaleBlock({ locale, children, className }: LocaleBlockProps) {
  const prefersReduced = useReducedMotion();
  const [mediaReduced, setMediaReduced] = useState(false);
  const reducedMotion = !!prefersReduced || mediaReduced;
  useLayoutEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMediaReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return <span className={`locale-block${className ? ` ${className}` : ''}`} lang={locale} data-locale-block data-reduced-motion={reducedMotion || undefined}>
    {reducedMotion
      ? <span className="locale-block__content" data-locale-content>{children}</span>
      : <AnimatePresence initial={false} mode="sync">
        <LocaleBlockContent key={locale} reducedMotion={false}>{children}</LocaleBlockContent>
      </AnimatePresence>}
  </span>;
}
