import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, usePresence, useReducedMotion } from 'motion/react';
import type { MotionValue } from 'motion/react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import './SectionPager.css';

type Props = {
  desktop: boolean;
  page: string;
  direction: number;
  disabled: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
  onSwipe: (direction: -1 | 1) => void;
  canSwipePrevious?: boolean;
  canSwipeNext?: boolean;
  children: ReactNode;
};

type Sample = { x: number; time: number };
type Gesture = { id: number; x: number; y: number; axis: 'x' | 'y' | null; samples: Sample[]; interruptedSnapback: boolean; baseOffset: number };
type Transition = {
  token: number | null;
  fromPage: string | null;
  toPage: string;
  direction: number;
  width: number;
  carriedOffset: number;
  entryOffset: number;
  exitTarget: number;
  releaseVelocity: number;
  gestureDriven: boolean;
  reduced: boolean;
  changed: boolean;
};
type PendingCommit = { token: number; fromPage: string; direction: -1 | 1; carriedOffset: number; releaseVelocity: number; gestureDriven: boolean };

const TransitionContext = createContext<Transition>({
  token: null,
  fromPage: null,
  toPage: '',
  direction: 0,
  width: 0,
  carriedOffset: 0,
  entryOffset: 0,
  exitTarget: 0,
  releaseVelocity: 0,
  gestureDriven: false,
  reduced: false,
  changed: false,
});

const pageOrder: Record<string, number> = { about: 0, cases: 1, mozglab: 1, spirit: 2, future: 3, veritas: 4, resume: 5 };
const nestedControl = 'input, textarea, select, [contenteditable], [role="slider"], [aria-roledescription="carousel"], .overlay-gallery, [data-section-swipe-ignore]';
const pageEase = [0.32, 0.72, 0, 1] as const;
const transitionDuration = 0.56;
const releaseSpring = { type: 'spring' as const, stiffness: 300, damping: 40, mass: 1 };

function frameGeometry(frame: HTMLDivElement | null) {
  if (!frame) return { width: 0, scale: 1 };
  const width = frame.offsetWidth || frame.getBoundingClientRect().width;
  const rectWidth = frame.getBoundingClientRect().width;
  return { width, scale: width ? rectWidth / width || 1 : 1 };
}

function allowedDirection(direction: number, canPrevious: boolean, canNext: boolean) {
  return direction > 0 ? canNext : canPrevious;
}

function Page({ desktop, page, scrollRef, dragOffset, onSettled, children }: Pick<Props, 'desktop' | 'page' | 'scrollRef' | 'children'> & {
  dragOffset: MotionValue<number>;
  onSettled: (token: number, part: 'incoming' | 'outgoing') => void;
}) {
  const [present, safeToRemove] = usePresence();
  const reducedMotion = useReducedMotion();
  const transition = useContext(TransitionContext);
  const transitionRef = useRef(transition);
  transitionRef.current = transition;
  const prefix = desktop ? 'desktop' : 'mobile';
  const firstTransition = transition.changed && transition.toPage === page && transition.fromPage !== null;
  const x = useMotionValue(firstTransition ? transition.entryOffset : 0);

  useLayoutEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    let controls: ReturnType<typeof animate> | undefined;
    const data = transitionRef.current;
    const subscribeToDrag = () => {
      if (!active) return;
      x.set(dragOffset.get());
      unsubscribe = dragOffset.on('change', (value) => x.set(value));
    };

    if (!present) {
      if (data.fromPage !== page || data.token === null) {
        safeToRemove();
        return;
      }
      if (reducedMotion || data.reduced) {
        x.set(0);
        onSettled(data.token, 'outgoing');
        safeToRemove();
      } else {
        controls = data.gestureDriven
          ? animate(x, data.exitTarget, { ...releaseSpring, velocity: data.releaseVelocity })
          : animate(x, data.exitTarget, { duration: transitionDuration, ease: pageEase });
        void controls.then(() => {
          if (!active) return;
          onSettled(data.token as number, 'outgoing');
          safeToRemove();
        });
      }
    } else if (firstTransition && data.token !== null) {
      if (reducedMotion || data.reduced) {
        x.set(0);
        onSettled(data.token, 'incoming');
        subscribeToDrag();
      } else {
        controls = data.gestureDriven
          ? animate(x, 0, { ...releaseSpring, velocity: data.releaseVelocity })
          : animate(x, 0, { duration: transitionDuration, ease: pageEase });
        void controls.then(() => {
          if (!active) return;
          onSettled(data.token as number, 'incoming');
          subscribeToDrag();
        });
      }
    } else {
      if (reducedMotion || data.reduced) x.set(0);
      subscribeToDrag();
    }

    return () => {
      active = false;
      unsubscribe?.();
      controls?.stop();
    };
  }, [present, page, firstTransition, transition.token, transition.entryOffset, transition.exitTarget, transition.releaseVelocity, transition.gestureDriven, transition.reduced, reducedMotion, dragOffset, x, onSettled, safeToRemove]);

  return <motion.div className={`${prefix}-section-page${page === 'resume' ? ' is-resume' : ''}${present ? '' : ' is-exiting'}`} ref={present ? scrollRef : undefined}
    style={{ x }}
    aria-hidden={present ? undefined : true} inert={!present}>
    <div className={`${prefix}-section-content`}>{children}</div>
  </motion.div>;
}

/** Header clicks never enter the gesture path. Nested carousels retain their gestures. */
export default function SectionPager({ desktop, page, direction, disabled, scrollRef, onSwipe, canSwipePrevious, canSwipeNext, children }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const dragOffset = useMotionValue(0);
  const [pageHeight, setPageHeight] = useState(668);
  const [activeTransition, setActiveTransition] = useState<Transition | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const pendingCommit = useRef<PendingCommit | null>(null);
  const settleControl = useRef<ReturnType<typeof animate> | null>(null);
  const callbacks = useRef({ page, disabled, onSwipe, canSwipePrevious, canSwipeNext });
  const locked = useRef(false);
  const suppressClickUntil = useRef(0);
  const tokenCounter = useRef(0);
  const transitionProgress = useRef<{ token: number; incoming: boolean; outgoing: boolean } | null>(null);
  const earlySettled = useRef(new Map<number, Set<'incoming' | 'outgoing'>>());
  const priorPage = useRef(page);
  const wheel = useRef({ lastTime: 0, lastGestureTime: 0, distance: 0, sign: 0, baseOffset: 0, fired: false, idleTimer: 0 as ReturnType<typeof setTimeout> | 0 });
  const prefersReduced = useReducedMotion();
  const [mediaReduced, setMediaReduced] = useState(false);
  const reducedMotion = !!prefersReduced || mediaReduced;
  callbacks.current = { page, disabled, onSwipe, canSwipePrevious, canSwipeNext };

  const ignored = (target: EventTarget | null, mouse = false) => target instanceof Element && !!target.closest(
    `${nestedControl}${desktop ? ', .collage-panel, .project-rail' : ''}${mouse ? ', button, a, [role="button"]' : ''}`,
  );

  useLayoutEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMediaReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const viewport = frame?.closest('.scene-viewport');
    if (!desktop || !frame || !viewport) return;
    const measure = () => {
      const bounds = frame.getBoundingClientRect();
      const scale = bounds.width / frame.offsetWidth;
      if (scale > 0) setPageHeight(Math.max(668, (window.innerHeight - bounds.top) / scale));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(viewport);
    measure();
    return () => observer.disconnect();
  }, [desktop]);

  const inferDirection = (from: string, to: string) => {
    const fromIndex = pageOrder[from];
    const toIndex = pageOrder[to];
    if (fromIndex === undefined || toIndex === undefined || fromIndex === toIndex) return 0;
    return toIndex > fromIndex ? 1 : -1;
  };

  const releaseLock = useCallback((token: number) => {
    if (pendingCommit.current?.token === token) pendingCommit.current = null;
    locked.current = false;
  }, []);

  const stopSnapback = useCallback(() => {
    settleControl.current?.stop();
    settleControl.current = null;
  }, []);

  const onPageSettled = useCallback((token: number, part: 'incoming' | 'outgoing') => {
    const progress = transitionProgress.current;
    if (!progress || progress.token !== token) {
      const completed = earlySettled.current.get(token) ?? new Set<'incoming' | 'outgoing'>();
      completed.add(part);
      earlySettled.current.set(token, completed);
      return;
    }
    progress[part] = true;
    if (!progress.incoming || !progress.outgoing) return;
    releaseLock(token);
    transitionProgress.current = null;
    setActiveTransition((current) => current?.token === token ? null : current);
  }, [releaseLock]);

  const settleOffset = useCallback((velocity = 0) => {
    stopSnapback();
    if (reducedMotion) {
      dragOffset.set(0);
      return;
    }
    if (Math.abs(dragOffset.get()) < 0.5) {
      dragOffset.set(0);
      return;
    }
    const controls = animate(dragOffset, 0, { ...releaseSpring, velocity });
    settleControl.current = controls;
    void controls.then(() => {
      if (settleControl.current !== controls) return;
      dragOffset.set(0);
      settleControl.current = null;
    });
  }, [dragOffset, reducedMotion, stopSnapback]);

  const commit = useCallback((swipeDirection: -1 | 1, releaseVelocity = 0, gestureDriven = false) => {
    const current = callbacks.current;
    const canPreviousNow = current.canSwipePrevious ?? current.page !== 'about';
    const canNextNow = current.canSwipeNext ?? current.page === 'about';
    if (current.disabled || locked.current || !allowedDirection(swipeDirection, canPreviousNow, canNextNow)) {
      settleOffset();
      return false;
    }
    const carriedOffset = dragOffset.get();
    const token = ++tokenCounter.current;
    locked.current = true;
    pendingCommit.current = { token, fromPage: current.page, direction: swipeDirection, carriedOffset, releaseVelocity, gestureDriven };
    current.onSwipe(swipeDirection);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (callbacks.current.page !== current.page || pendingCommit.current?.token !== token) return;
      settleOffset(releaseVelocity);
      releaseLock(token);
    }));
    return true;
  }, [dragOffset, releaseLock, settleOffset]);

  let transition: Transition = activeTransition ?? {
    token: null,
    fromPage: null,
    toPage: page,
    direction: 0,
    width: 0,
    carriedOffset: 0,
    entryOffset: 0,
    exitTarget: 0,
    releaseVelocity: 0,
    gestureDriven: false,
    reduced: reducedMotion,
    changed: false,
  };
  const previousPage = priorPage.current;
  const pageChanged = previousPage !== page;
  if (pageChanged) {
    const geometry = frameGeometry(frameRef.current);
    const pending = pendingCommit.current?.fromPage === previousPage ? pendingCommit.current : null;
    const inferred = inferDirection(previousPage, page);
    const effectiveDirection = pending?.direction ?? (direction ? Math.sign(direction) : inferred);
    const carriedOffset = pending?.carriedOffset ?? 0;
    transition = {
      token: pending?.token ?? ++tokenCounter.current,
      fromPage: previousPage,
      toPage: page,
      direction: effectiveDirection,
      width: geometry.width,
      carriedOffset,
      entryOffset: reducedMotion ? 0 : effectiveDirection * geometry.width + carriedOffset,
      exitTarget: reducedMotion ? 0 : -effectiveDirection * geometry.width,
      releaseVelocity: pending?.releaseVelocity ?? 0,
      gestureDriven: pending?.gestureDriven ?? false,
      reduced: reducedMotion,
      changed: true,
    };
  }

  useLayoutEffect(() => {
    if (priorPage.current === page) return;
    priorPage.current = page;
    stopSnapback();
    dragOffset.set(0);
    gesture.current = null;
    const nav = transition;
    if (nav.token !== null) {
      const completed = earlySettled.current.get(nav.token);
      earlySettled.current.delete(nav.token);
      const progress = { token: nav.token, incoming: completed?.has('incoming') ?? false, outgoing: completed?.has('outgoing') ?? false };
      transitionProgress.current = progress;
      if (progress.incoming && progress.outgoing) {
        transitionProgress.current = null;
        releaseLock(nav.token);
        setActiveTransition(null);
      } else {
        setActiveTransition(nav);
        locked.current = !nav.reduced;
      }
    } else locked.current = false;
    if (pendingCommit.current?.fromPage !== nav.fromPage) pendingCommit.current = null;
  }, [page, stopSnapback, dragOffset, releaseLock]);

  const resistedOffset = (value: number, next: boolean, previous: boolean) => {
    if (value < 0 && !next) return value * 0.18;
    if (value > 0 && !previous) return value * 0.18;
    return value;
  };

  const unresistedOffset = (value: number, next: boolean, previous: boolean) => {
    if (value < 0 && !next) return value / 0.18;
    if (value > 0 && !previous) return value / 0.18;
    return value;
  };

  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    gesture.current = null;
    const mouse = event.pointerType === 'mouse';
    if (disabled || locked.current || (!desktop && event.pointerType !== 'touch') || !event.isPrimary || (mouse && event.button !== 0)) return;
    if (ignored(event.target, mouse)) return;
    const canPreviousNow = callbacks.current.canSwipePrevious ?? callbacks.current.page !== 'about';
    const canNextNow = callbacks.current.canSwipeNext ?? callbacks.current.page === 'about';
    const interruptedSnapback = !!settleControl.current && (canPreviousNow || canNextNow);
    if (interruptedSnapback) stopSnapback();
    const baseOffset = unresistedOffset(dragOffset.get(), canNextNow, canPreviousNow);
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null, samples: [{ x: 0, time: Date.now() }], interruptedSnapback, baseOffset };
  };

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId || locked.current || disabled) return;
    const clientDx = event.clientX - current.x;
    const clientDy = event.clientY - current.y;
    if (current.axis === 'y') return;
    if (current.axis === null) {
      if (Math.max(Math.abs(clientDx), Math.abs(clientDy)) < 10) return;
      current.axis = Math.abs(clientDx) > Math.abs(clientDy) * 1.5 ? 'x' : 'y';
      if (current.axis !== 'x') return;
      try { event.currentTarget.setPointerCapture(event.pointerId); }
      catch { /* The pointer can be canceled before capture succeeds. */ }
    }
    if (current.axis !== 'x') return;
    event.preventDefault();
    const { scale } = frameGeometry(frameRef.current);
    const dx = clientDx / scale;
    const now = Date.now();
    current.samples.push({ x: dx, time: now });
    current.samples = current.samples.filter((sample) => now - sample.time <= 120).slice(-6);
    const next = callbacks.current.canSwipeNext ?? callbacks.current.page === 'about';
    const previous = callbacks.current.canSwipePrevious ?? callbacks.current.page !== 'about';
    dragOffset.set(reducedMotion ? 0 : resistedOffset(current.baseOffset + dx, next, previous));
  };

  const releaseCapture = (event: ReactPointerEvent<HTMLDivElement>, id: number) => {
    try { if (event.currentTarget.hasPointerCapture(id)) event.currentTarget.releasePointerCapture(id); }
    catch { /* The browser may already have released it. */ }
  };

  const settlePointer = (event: ReactPointerEvent<HTMLDivElement>, canceled = false) => {
    const current = gesture.current;
    gesture.current = null;
    if (!current || current.id !== event.pointerId) return;
    releaseCapture(event, event.pointerId);
    if (current.axis !== 'x') {
      if (current.interruptedSnapback) settleOffset();
      return;
    }
    suppressClickUntil.current = Date.now() + 450;
    if (canceled || disabled || locked.current) {
      settleOffset();
      return;
    }
    const { width, scale } = frameGeometry(frameRef.current);
    const relativeDx = (event.clientX - current.x) / scale;
    const dx = current.baseOffset + relativeDx;
    const canPreviousNow = callbacks.current.canSwipePrevious ?? callbacks.current.page !== 'about';
    const canNextNow = callbacks.current.canSwipeNext ?? callbacks.current.page === 'about';
    dragOffset.set(reducedMotion ? 0 : resistedOffset(dx, canNextNow, canPreviousNow));
    const now = Date.now();
    const samples = [...current.samples, { x: relativeDx, time: now }].filter((sample) => now - sample.time <= 120);
    const first = samples[0];
    const last = samples[samples.length - 1];
    const velocity = last && first && last.time - first.time > 0 && now - last.time <= 80
      ? (last.x - first.x) / (last.time - first.time) * 1000
      : 0;
    const swipeDirection: -1 | 1 = dx < 0 ? 1 : -1;
    const threshold = Math.max(48, Math.min(100, width * 0.16));
    const distanceCommit = Math.abs(dx) >= threshold;
    const velocityCommit = Math.abs(relativeDx) > 24 && Math.abs(velocity) > 450 && Math.sign(velocity) === Math.sign(relativeDx);
    const committedDirection: -1 | 1 = distanceCommit || !velocityCommit ? swipeDirection : relativeDx < 0 ? 1 : -1;
    if ((distanceCommit || velocityCommit) && allowedDirection(committedDirection, canPreviousNow, canNextNow)) commit(committedDirection, velocity, true);
    else settleOffset(velocity);
  };

  useEffect(() => {
    const frame = frameRef.current;
    if (!desktop || !frame) return;
    const state = wheel.current;
    const clearIdle = () => {
      if (state.idleTimer) clearTimeout(state.idleTimer);
      state.idleTimer = 0;
    };
    const wheelHandler = (event: WheelEvent) => {
      const now = Date.now();
      if (now - state.lastTime > 220) {
        state.distance = 0;
        state.sign = 0;
        state.fired = false;
      }
      state.lastTime = now;
      if (callbacks.current.disabled || locked.current || event.ctrlKey || ignored(event.target) || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.5) return;
      event.preventDefault();
      if (state.fired) return;
      const geometry = frameGeometry(frameRef.current);
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerWidth : 1;
      const delta = event.deltaX * unit / geometry.scale;
      const sign = Math.sign(delta);
      const next = callbacks.current.canSwipeNext ?? callbacks.current.page === 'about';
      const previous = callbacks.current.canSwipePrevious ?? callbacks.current.page !== 'about';
      stopSnapback();
      const newGesture = now - (state.lastGestureTime ?? 0) > 220;
      if (newGesture) state.baseOffset = unresistedOffset(dragOffset.get(), next, previous);
      if (state.sign && sign !== state.sign) {
        state.distance = 0;
        state.baseOffset = unresistedOffset(dragOffset.get(), next, previous);
      }
      state.sign = sign;
      state.distance += delta;
      dragOffset.set(reducedMotion ? 0 : resistedOffset(state.baseOffset - state.distance, next, previous));
      state.lastGestureTime = now;
      if (Math.abs(state.distance) >= 80) {
        state.fired = true;
        clearIdle();
        const committedDirection: -1 | 1 = state.distance > 0 ? 1 : -1;
        if (allowedDirection(committedDirection, previous, next)) commit(committedDirection);
        else settleOffset();
        return;
      }
      clearIdle();
      state.idleTimer = setTimeout(() => {
        state.distance = 0;
        state.sign = 0;
        state.fired = false;
        state.baseOffset = 0;
        state.lastGestureTime = 0;
        if (!locked.current) settleOffset();
      }, 220);
    };
    frame.addEventListener('wheel', wheelHandler, { passive: false });
    return () => {
      frame.removeEventListener('wheel', wheelHandler);
      clearIdle();
    };
  }, [desktop, dragOffset, commit, reducedMotion, settleOffset, stopSnapback]);

  useEffect(() => {
    if (!disabled) return;
    const current = gesture.current;
    gesture.current = null;
    if (current?.axis === 'x') settleOffset();
  }, [disabled, settleOffset]);

  const cancel = (event: ReactPointerEvent<HTMLDivElement>) => settlePointer(event, true);
  const transitionValue = useMemo(() => transition, [transition.token, transition.fromPage, transition.toPage, transition.direction, transition.width, transition.carriedOffset, transition.entryOffset, transition.exitTarget, transition.releaseVelocity, transition.gestureDriven, transition.reduced, transition.changed]);

  return <div className={`${desktop ? 'desktop' : 'mobile'}-section-viewport${disabled ? ' is-disabled' : ''}`}
    ref={frameRef} data-desktop={desktop || undefined}
    onPointerDown={down} onPointerMove={move} onPointerUp={settlePointer} onPointerCancel={cancel} onLostPointerCapture={cancel}
    onClickCapture={(event) => {
      if (Date.now() >= suppressClickUntil.current) return;
      event.preventDefault(); event.stopPropagation();
    }}
    onDragStart={(event) => { if (desktop && !ignored(event.target, true)) event.preventDefault(); }}>
    <div className="section-pages" style={desktop ? { height: pageHeight } : undefined}>
      <TransitionContext.Provider value={transitionValue}>
        <AnimatePresence initial={false}>
          <Page key={page} page={page} desktop={desktop} scrollRef={scrollRef} dragOffset={dragOffset} onSettled={onPageSettled}>{children}</Page>
        </AnimatePresence>
      </TransitionContext.Provider>
    </div>
  </div>;
}
