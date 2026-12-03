import { memo, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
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
  phase: 'present' | 'entering' | 'exiting';
  epoch: number;
};

type Position = { key: string; value: string; x: number; y: number; index: number };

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
    };
  });
}

const GlyphView = memo(function GlyphView({ glyphKey, value, x, y, index, phase, epoch, onAnimationComplete }: {
  glyphKey: string;
  value: string;
  x: number;
  y: number;
  index: number;
  phase: Glyph['phase'];
  epoch: number;
  onAnimationComplete: (key: string, epoch: number, phase: Glyph['phase']) => void;
}) {
  const exiting = phase === 'exiting';
  const entering = phase === 'entering';
  return <motion.span
    className="locale-text__glyph"
    data-glyph-phase={phase}
    aria-hidden="true"
    initial={entering ? { opacity: 0, filter: 'blur(7px)', scale: 0.96, x, y: y + 1 } : false}
    animate={exiting
      ? { opacity: 0, filter: 'blur(7px)', scale: 0.96, x, y: y - 1 }
      : { opacity: 1, filter: 'blur(0px)', scale: 1, x, y }}
    transition={{ duration: exiting ? 0.26 : entering ? 0.32 : 0.24, delay: phase === 'present' ? 0 : Math.min(index * 0.004, 0.06), ease: [0.22, 1, 0.36, 1] }}
    onAnimationComplete={() => onAnimationComplete(glyphKey, epoch, phase)}>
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
        const next: Glyph[] = positions.map((position) => {
          const prior = old.get(position.key);
          old.delete(position.key);
          const phase = prior?.phase === 'entering' ? 'entering' : !animateChange || prior ? 'present' : 'entering';
          return {
            ...position,
            phase,
            epoch: prior?.phase === phase && prior.x === position.x && prior.y === position.y
              ? prior.epoch
              : nextEpoch,
          };
        });
        for (const prior of old.values()) {
          if (prior.phase === 'exiting') next.push(prior);
          else if (animateChange) next.push({ ...prior, phase: 'exiting', epoch: nextEpoch });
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
      if (phase === 'entering') return previous.map((glyph) => glyph.key === key && currentKeys.current.has(key) ? { ...glyph, phase: 'present' } : glyph);
      if (phase === 'exiting') {
        if (currentKeys.current.has(key)) return previous.map((glyph) => glyph.key === key ? { ...glyph, phase: 'present' } : glyph);
        return previous.filter((glyph) => glyph.key !== key || glyph.epoch !== completedEpoch);
      }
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
        index={glyph.index}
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
