import { asset } from './assets';

export type UiSound = 'button' | 'select' | 'hover' | 'mascot_hover' | 'mascot_land' | 'swipe_01' | 'swipe_02' | 'swipe_03' | 'transition_up' | 'transition_down' | 'disabled';

const soundFiles: UiSound[] = ['button', 'select', 'swipe_01', 'swipe_02', 'swipe_03', 'transition_up', 'transition_down', 'disabled'];
const bytePromises = new Map<UiSound, Promise<ArrayBuffer | null>>();
const decodedPromises = new Map<UiSound, Promise<AudioBuffer | null>>();
const activeSources = new Set<AudioBufferSourceNode>();
let audioContext: AudioContext | null = null;
let activationPromise: Promise<void> | null = null;
let lastTrustedGestureAt = 0;
let lastPlayedAt = 0;
let lastPlayedSound: UiSound | null = null;
let lastMascotHoverAt = 0;
let soundGeneration = 0;
let mountCount = 0;

function loadBytes(sound: UiSound) {
  let promise = bytePromises.get(sound);
  if (!promise) {
    promise = fetch(asset(`sounds/${sound}.wav`))
      .then((response) => response.ok ? response.arrayBuffer() : null)
      .catch(() => null);
    bytePromises.set(sound, promise);
  }
  return promise;
}

export function preloadUiSounds() {
  soundFiles.forEach((sound) => { void loadBytes(sound); });
}

function getAudioContext() {
  if (audioContext) return audioContext;
  if (Date.now() - lastTrustedGestureAt > 1200 || typeof window === 'undefined') return null;
  try {
    const Context = window.AudioContext;
    if (!Context) return null;
    audioContext = new Context();
    activationPromise = audioContext.resume().then(() => undefined).catch(() => undefined);
    return audioContext;
  } catch {
    return null;
  }
}

function resumeContextFromGesture() {
  lastTrustedGestureAt = Date.now();
  if (typeof window === 'undefined') return;
  const context = getAudioContext();
  if (!context || context.state === 'running') return;
  try { activationPromise = context.resume().then(() => undefined).catch(() => undefined); } catch { activationPromise = null; }
}

async function decodeSound(sound: UiSound, context: AudioContext) {
  const sourceSound = sound === 'hover' || sound === 'mascot_hover' ? 'select' : sound === 'mascot_land' ? 'transition_down' : sound;
  let promise = decodedPromises.get(sourceSound);
  if (!promise) {
    promise = loadBytes(sourceSound)
      .then((bytes) => bytes ? context.decodeAudioData(bytes.slice(0)) : null)
      .catch(() => null);
    decodedPromises.set(sourceSound, promise);
  }
  return promise;
}

export function playUiSound(sound: UiSound) {
  if (sound === 'hover') {
    if (typeof document !== 'undefined' && !document.hidden && pendingHover?.dwellElapsed) {
      playHoverSound(pendingHover, soundGeneration);
    }
    return;
  }
  if (typeof document === 'undefined' || document.hidden) return;
  const now = Date.now();
  if (sound === 'mascot_hover') {
    if (now - lastMascotHoverAt < 450) return;
    lastMascotHoverAt = now;
    // This cue is intentionally dropped unless the context is already active.
    if (!audioContext || audioContext.state !== 'running') return;
  }
  if (sound === lastPlayedSound && now - lastPlayedAt < 90) return;
  lastPlayedAt = now;
  lastPlayedSound = sound;
  const context = sound === 'mascot_hover' ? audioContext : getAudioContext();
  if (!context) return;
  const generation = soundGeneration;
  void (async () => {
    try {
      if (sound !== 'mascot_hover') {
        if (activationPromise) await activationPromise;
        if (context.state !== 'running' && Date.now() - lastTrustedGestureAt <= 1200) await context.resume();
      }
      const buffer = await decodeSound(sound, context);
      if (!buffer || context !== audioContext || document.hidden || generation !== soundGeneration || context.state !== 'running') return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = sound === 'mascot_hover' ? 0.045 : sound === 'mascot_land' ? 0.095 : 0.13;
      source.connect(gain);
      gain.connect(context.destination);
      activeSources.add(source);
      source.onended = () => { activeSources.delete(source); source.disconnect(); gain.disconnect(); };
      source.start();
    } catch { /* Audio is an enhancement; failures stay silent. */ }
  })();
}

type PendingHover = { control: Element; token: number; startedAt: number; dwellElapsed: boolean };
let pendingHover: PendingHover | null = null;
let hoverToken = 0;
let lastHoverPlayedAt = 0;
let hoverTimer: ReturnType<typeof setTimeout> | null = null;

function cancelPendingHover() {
  hoverToken += 1;
  pendingHover = null;
  if (hoverTimer !== null) {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  }
}

function findHoverControl(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  const control = target.closest('button, a[href]');
  const viewport = control?.closest('.scene-viewport');
  if (!control || !viewport || !viewport.contains(control)) return null;
  if (control.matches(':disabled, [aria-disabled="true"], .is-active, .is-current, [aria-current]:not([aria-current="false"]), [aria-pressed="true"], [aria-selected="true"]')) return null;
  if (control.closest('[inert], [aria-hidden="true"]')) return null;
  return control;
}

function canUseHoverPointer(event: Event) {
  if (!event.isTrusted || !('pointerType' in event) || (event as PointerEvent).pointerType !== 'mouse') return false;
  if ((event as PointerEvent).buttons !== 0) return false;
  return typeof window.matchMedia === 'function' && window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches;
}

function playHoverSound(pending: PendingHover, generation: number) {
  const context = audioContext;
  if (!context || context.state !== 'running' || !pending.dwellElapsed) return;
  void (async () => {
    try {
      const buffer = await decodeSound('hover', context);
      if (!buffer || pendingHover !== pending || pending.token !== hoverToken || Date.now() - pending.startedAt > 180 ||
        document.hidden || generation !== soundGeneration || context !== audioContext || context.state !== 'running' ||
        !pending.control.isConnected || findHoverControl(pending.control) !== pending.control || !pending.control.matches(':hover') ||
        Date.now() - lastHoverPlayedAt < 160) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = 0.045;
      source.connect(gain);
      gain.connect(context.destination);
      activeSources.add(source);
      source.onended = () => { activeSources.delete(source); source.disconnect(); gain.disconnect(); };
      source.start();
      lastHoverPlayedAt = Date.now();
    } catch { /* Audio is an enhancement; failures stay silent. */ }
  })();
}

export function mountUiSounds() {
  mountCount += 1;
  if (mountCount === 1 && typeof window !== 'undefined') {
    const onTrustedGesture = (event: Event) => {
      if (!event.isTrusted) return;
      cancelPendingHover();
      resumeContextFromGesture();
    };
    const onPointerDown = (event: PointerEvent) => { cancelPendingHover(); onTrustedGesture(event); };
    const onPointerMove = (event: PointerEvent) => { if (event.buttons !== 0) cancelPendingHover(); };
    const onPointerOver = (event: PointerEvent) => {
      if (!canUseHoverPointer(event)) { cancelPendingHover(); return; }
      const control = findHoverControl(event.target);
      if (!control) { cancelPendingHover(); return; }
      if (event.relatedTarget instanceof Node && control.contains(event.relatedTarget)) return;
      if (audioContext?.state !== 'running') { cancelPendingHover(); return; }
      if (pendingHover?.control === control) return;
      cancelPendingHover();
      const pending: PendingHover = { control, token: hoverToken, startedAt: Date.now(), dwellElapsed: false };
      pendingHover = pending;
      hoverTimer = window.setTimeout(() => {
        hoverTimer = null;
        if (pendingHover !== pending || pending.token !== hoverToken || document.hidden || Date.now() - pending.startedAt < 60 ||
          !control.isConnected || findHoverControl(control) !== control || !control.matches(':hover')) return;
        if (Date.now() - lastHoverPlayedAt < 160) { cancelPendingHover(); return; }
        pending.dwellElapsed = true;
        playHoverSound(pending, soundGeneration);
      }, 60);
    };
    const onPointerOut = (event: PointerEvent) => {
      const control = pendingHover?.control;
      if (control && event.target instanceof Node && control.contains(event.target) &&
        !(event.relatedTarget instanceof Node && control.contains(event.relatedTarget))) cancelPendingHover();
    };
    const onClick = () => cancelPendingHover();
    const onBlur = () => cancelPendingHover();
    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelPendingHover();
        soundGeneration += 1;
        activeSources.forEach((source) => { try { source.stop(); } catch { /* A source may already have ended. */ } });
        activeSources.clear();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onTrustedGesture, true);
    window.addEventListener('pointerover', onPointerOver, true);
    window.addEventListener('pointerout', onPointerOut, true);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    preloadUiSounds();
    return () => {
      mountCount -= 1;
      if (mountCount !== 0) return;
      cancelPendingHover();
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onTrustedGesture, true);
      window.removeEventListener('pointerover', onPointerOver, true);
      window.removeEventListener('pointerout', onPointerOut, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }
  return () => { mountCount = Math.max(0, mountCount - 1); };
}
