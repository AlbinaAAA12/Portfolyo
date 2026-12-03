import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import type { Locale } from '../../types';
import './LocaleText.css';

type LocaleTextProps = {
  text: string;
  locale: Locale;
  className?: string;
};

type LocaleBlockProps = {
  locale: Locale;
  children: ReactNode;
  className?: string;
};

type GlyphPhase = 'present' | 'entering' | 'exiting';

type GlyphStyle = {
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  fontStyle: string;
  fontStretch: string;
  fontVariant: string;
  letterSpacing: string;
  lineHeight: string;
  color: string;
};

type Glyph = GlyphStyle & {
  key: string;
  value: string;
  x: number;
  y: number;
  index: number;
  startX: number;
  delay: number;
  phase: GlyphPhase;
  epoch: number;
};

type Position = GlyphStyle & { key: string; value: string; x: number; y: number; index: number };

function splitGraphemes(value: string) {
  const Segmenter = (Intl as unknown as { Segmenter?: new (locale?: string, options?: { granularity: 'grapheme' }) => { segment: (text: string) => Iterable<{ segment: string }> } }).Segmenter;
  if (Segmenter) return Array.from(new Segmenter(undefined, { granularity: 'grapheme' }).segment(value), (part) => part.segment);
  return Array.from(value);
}

function isWhitespace(value: string) {
  return /^\s+$/u.test(value);
}

function measurePositions(flow: HTMLElement, block: boolean): Position[] {
  const scaleX = flow.offsetWidth ? flow.getBoundingClientRect().width / flow.offsetWidth : 1;
  const scaleY = flow.offsetHeight ? flow.getBoundingClientRect().height / flow.offsetHeight : 1;
  const bounds = flow.getBoundingClientRect();
  const baseFlowColor = getComputedStyle(flow).color;
  const counts = new Map<string, number>();
  const positions: Position[] = [];
  const walker = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();

  while (node) {
    const textNode = node as Text;
    const value = textNode.nodeValue ?? '';
    const style = getComputedStyle(textNode.parentElement ?? flow);
    const fontSize = Number.parseFloat(style.fontSize) || 16;
    const lineHeightValue = Number.parseFloat(style.lineHeight);
    let offset = 0;
    for (const grapheme of splitGraphemes(value)) {
      const occurrence = counts.get(grapheme) ?? 0;
      counts.set(grapheme, occurrence + 1);
      const range = document.createRange();
      range.setStart(textNode, offset);
      offset += grapheme.length;
      range.setEnd(textNode, offset);
      const rect = range.getBoundingClientRect();
      let y = (rect.top - bounds.top) / (scaleY || 1);
      if (block) {
        const rangeHeight = rect.height / (scaleY || 1);
        const lineHeight = Number.isFinite(lineHeightValue) ? lineHeightValue : rangeHeight;
        y -= (lineHeight - rangeHeight) / 2;
      }
      positions.push({
        key: `${grapheme}\u0000${occurrence}`,
        value: grapheme,
        x: (rect.left - bounds.left) / (scaleX || 1),
        y,
        index: positions.length,
        fontFamily: style.fontFamily,
        fontSize,
        fontWeight: style.fontWeight,
        fontStyle: style.fontStyle,
        fontStretch: style.fontStretch,
        fontVariant: style.fontVariant,
        letterSpacing: style.letterSpacing,
        lineHeight: style.lineHeight,
        color: style.color === baseFlowColor ? 'inherit' : style.color,
      });
    }
    node = walker.nextNode();
  }
  return positions;
}

function sameGlyphs(a: Glyph[], b: Glyph[]) {
  return a.length === b.length && a.every((glyph, index) => {
    const other = b[index];
    return glyph.key === other.key && glyph.value === other.value && glyph.x === other.x && glyph.y === other.y
      && glyph.index === other.index && glyph.startX === other.startX && glyph.delay === other.delay
      && glyph.phase === other.phase && glyph.epoch === other.epoch
      && glyph.fontFamily === other.fontFamily && glyph.fontSize === other.fontSize
      && glyph.fontWeight === other.fontWeight && glyph.fontStyle === other.fontStyle
      && glyph.fontStretch === other.fontStretch && glyph.fontVariant === other.fontVariant
      && glyph.letterSpacing === other.letterSpacing && glyph.lineHeight === other.lineHeight && glyph.color === other.color;
  });
}

const GlyphView = memo(function GlyphView({ glyph, onAnimationComplete }: {
  glyph: Glyph;
  onAnimationComplete: (key: string, epoch: number, phase: GlyphPhase) => void;
}) {
  const entering = glyph.phase === 'entering';
  const exiting = glyph.phase === 'exiting';
  const gx = useMotionValue(entering ? glyph.startX : glyph.x);
  const gy = useMotionValue(entering ? glyph.y + glyph.fontSize * 0.12 : glyph.y);
  const scale = useMotionValue(entering ? 0.94 : 1);
  const fade = useMotionValue(entering ? 0 : 1);
  const filter = useTransform(fade, (value) => `blur(${Math.min((1 - value) * glyph.fontSize * 0.12, 4)}px)`);
  const callbackRef = useRef(onAnimationComplete);
  const appliedPhase = useRef<GlyphPhase | null>(null);
  const appliedEpoch = useRef<number | null>(null);
  callbackRef.current = onAnimationComplete;

  const targetX = exiting ? glyph.x + glyph.fontSize * 0.06 : glyph.x;
  const targetY = exiting ? glyph.y - glyph.fontSize * 0.1 : glyph.y;
  const coordinateDelay = useRef(glyph.phase === 'present' ? 0 : glyph.delay);
  coordinateDelay.current = glyph.phase === 'present' ? 0 : glyph.delay;

  useEffect(() => {
    const ease = [0.4, 0, 0.2, 1] as const;
    const delay = coordinateDelay.current;
    const xControl = animate(gx, targetX, { duration: 0.7, ease, delay });
    const yControl = animate(gy, targetY, { duration: 0.7, ease, delay });
    return () => { xControl.stop(); yControl.stop(); };
  }, [gx, gy, targetX, targetY]);

  useEffect(() => {
    if (appliedPhase.current === glyph.phase && appliedEpoch.current === glyph.epoch) return;
    appliedPhase.current = glyph.phase;
    appliedEpoch.current = glyph.epoch;

    if (glyph.phase === 'present') {
      fade.set(1);
      scale.set(1);
      return;
    }

    let active = true;
    const enteringPhase = glyph.phase === 'entering';
    const phase = glyph.phase;
    const epoch = glyph.epoch;
    const ease = [0.4, 0, 0.2, 1] as const;
    const fadeControl = animate(fade, enteringPhase ? 1 : 0, {
      duration: enteringPhase ? 0.65 : 0.45,
      delay: glyph.delay,
      ease,
    });
    const scaleControl = animate(scale, enteringPhase ? 1 : 0.94, {
      duration: 0.7,
      delay: glyph.delay,
      ease,
    });
    void fadeControl.then(() => {
      if (active) callbackRef.current(glyph.key, epoch, phase);
    });
    return () => {
      active = false;
      fadeControl.stop();
      scaleControl.stop();
      appliedPhase.current = null;
      appliedEpoch.current = null;
    };
  }, [glyph.key, glyph.phase, glyph.epoch, glyph.delay, fade, scale]);

  return <motion.span className="locale-text__glyph" data-glyph-phase={glyph.phase} aria-hidden="true" style={{
    x: gx,
    y: gy,
    scale,
    opacity: fade,
    filter,
    fontFamily: glyph.fontFamily,
    fontSize: glyph.fontSize,
    fontWeight: glyph.fontWeight,
    fontStyle: glyph.fontStyle,
    fontStretch: glyph.fontStretch,
    fontVariant: glyph.fontVariant,
    letterSpacing: glyph.letterSpacing,
    lineHeight: glyph.lineHeight,
    color: glyph.color,
    textTransform: 'none',
  }}>
    {isWhitespace(glyph.value) ? '\u00a0' : glyph.value}
  </motion.span>;
});

type EngineProps = {
  locale: Locale;
  className?: string;
  text?: string;
  children?: ReactNode;
  block: boolean;
};

function LocaleGlyphEngine({ locale, className, text, children, block }: EngineProps) {
  const flowRef = useRef<HTMLSpanElement>(null);
  const initialized = useRef(false);
  const epoch = useRef(0);
  const currentKeys = useRef(new Set<string>());
  const previous = useRef<{ text: string; locale: Locale } | null>(null);
  const completionQueue = useRef(new Map<string, { key: string; epoch: number; phase: GlyphPhase }>());
  const completionFrame = useRef<number | null>(null);
  const prefersReduced = useReducedMotion();
  const [mediaReduced, setMediaReduced] = useState(false);
  const [glyphs, setGlyphs] = useState<Glyph[]>([]);
  const [ready, setReady] = useState(false);
  const reducedMotion = !!prefersReduced || mediaReduced;
  const flowIsHidden = !!flowRef.current?.closest('[aria-hidden="true"], [inert]');

  useLayoutEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMediaReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const flushCompletions = useCallback(() => {
    completionFrame.current = null;
    const completions = Array.from(completionQueue.current.values());
    completionQueue.current.clear();
    if (!completions.length) return;
    setGlyphs((previousGlyphs) => {
      let next = previousGlyphs;
      for (const completion of completions) {
        const current = next.find((glyph) => glyph.key === completion.key);
        if (!current || current.phase !== completion.phase || current.epoch !== completion.epoch) continue;
        if (completion.phase === 'entering' && currentKeys.current.has(completion.key)) {
          next = next.map((glyph) => glyph.key === completion.key ? { ...glyph, phase: 'present' } : glyph);
        } else if (completion.phase === 'exiting' && !currentKeys.current.has(completion.key)) {
          next = next.filter((glyph) => glyph.key !== completion.key);
        }
      }
      return next === previousGlyphs || sameGlyphs(next, previousGlyphs) ? previousGlyphs : next;
    });
  }, []);

  const handleAnimationComplete = useCallback((key: string, completedEpoch: number, phase: GlyphPhase) => {
    completionQueue.current.set(`${key}\u0000${completedEpoch}\u0000${phase}`, { key, epoch: completedEpoch, phase });
    if (completionFrame.current === null) completionFrame.current = requestAnimationFrame(flushCompletions);
  }, [flushCompletions]);

  useEffect(() => () => {
    if (completionFrame.current !== null) cancelAnimationFrame(completionFrame.current);
    completionFrame.current = null;
    completionQueue.current.clear();
  }, []);

  useLayoutEffect(() => {
    const flow = flowRef.current;
    if (!flow) return;
    const previousInput = previous.current;
    let firstMeasure = true;
    let active = true;
    let resizeFrame = 0;
    const measure = () => {
      if (!active || !flowRef.current) return;
      const measuredText = flowRef.current.textContent ?? '';
      const positions = measurePositions(flowRef.current, block);
      const nextKeys = new Set(positions.map((position) => position.key));
      const nextEpoch = ++epoch.current;
      const hidden = !!flowRef.current.closest('[aria-hidden="true"], [inert]');
      const animateChange = initialized.current && firstMeasure && !!previousInput
        && previousInput.text !== measuredText && previousInput.locale !== locale
        && !reducedMotion && !hidden;
      setGlyphs((previousGlyphs) => {
        const old = new Map(previousGlyphs.map((glyph) => [glyph.key, glyph]));
        const unmatchedOld = previousGlyphs.filter((glyph) => glyph.phase !== 'exiting' && !nextKeys.has(glyph.key) && !isWhitespace(glyph.value));
        const unmatchedNew = positions.filter((position) => !old.has(position.key) && !isWhitespace(position.value));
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
          const whitespace = isWhitespace(position.value);
          const phase: GlyphPhase = prior?.phase === 'entering'
            ? 'entering'
            : prior?.phase === 'exiting' && animateChange
              ? 'entering'
              : !animateChange || prior || whitespace
                ? 'present'
                : 'entering';
          let startX = prior?.phase === 'entering'
            ? prior.startX
            : prior?.phase === 'exiting'
              ? prior.x
              : pairedStartX.get(position.key) ?? position.x;
          if (block && phase === 'entering' && pairedStartX.has(position.key)) {
            const reach = position.fontSize * 0.8;
            startX = Math.max(position.x - reach, Math.min(position.x + reach, startX));
          }
          return {
            ...position,
            phase,
            startX,
            delay: phase === 'entering'
              ? prior?.phase === 'entering' ? prior.delay : Math.min(position.index * 0.004, 0.14)
              : 0,
            epoch: prior?.phase === phase ? prior.epoch : nextEpoch,
          };
        });
        for (const prior of old.values()) {
          if (prior.phase === 'exiting') next.push(prior);
          else if (animateChange && !isWhitespace(prior.value)) {
            next.push({ ...prior, phase: 'exiting', delay: Math.min(prior.index * 0.003, 0.1), epoch: nextEpoch });
          }
        }
        return sameGlyphs(next, previousGlyphs) ? previousGlyphs : next;
      });
      currentKeys.current = nextKeys;
      initialized.current = true;
      previous.current = { text: measuredText, locale };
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
  }, [locale, text, children, block, reducedMotion]);

  useLayoutEffect(() => {
    if (!reducedMotion) return;
    setGlyphs((previousGlyphs) => {
      const next = previousGlyphs.filter((glyph) => currentKeys.current.has(glyph.key)).map((glyph) => ({ ...glyph, phase: 'present' as const, delay: 0 }));
      return sameGlyphs(next, previousGlyphs) ? previousGlyphs : next;
    });
  }, [reducedMotion]);

  return <span
    className={`locale-text${block ? ' locale-text--block' : ''}${className ? ` ${className}` : ''}`}
    lang={locale}
    data-locale-text
    data-locale-block={block || undefined}
    data-ready={ready || undefined}
    data-reduced-motion={reducedMotion || undefined}>
    <span ref={flowRef} className={`locale-text__flow${block ? ' locale-block__content' : ''}`} data-locale-content={block || undefined}>{text !== undefined ? text : children}</span>
    {ready && !reducedMotion && !flowIsHidden && <span className="locale-text__visual" aria-hidden="true">
      {glyphs.filter((glyph) => !isWhitespace(glyph.value)).map((glyph) => <GlyphView key={glyph.key} glyph={glyph} onAnimationComplete={handleAnimationComplete} />)}
    </span>}
  </span>;
}

export function LocaleText({ text, locale, className }: LocaleTextProps) {
  return <LocaleGlyphEngine text={text} locale={locale} className={className} block={false} />;
}

export function LocaleBlock({ locale, children, className }: LocaleBlockProps) {
  return <LocaleGlyphEngine locale={locale} className={`locale-block${className ? ` ${className}` : ''}`} block>{children}</LocaleGlyphEngine>;
}
