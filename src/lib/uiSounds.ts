import { asset } from './assets';

export type UiSound = 'button' | 'select' | 'swipe_01' | 'swipe_02' | 'swipe_03' | 'transition_up' | 'transition_down' | 'disabled';

const soundFiles: UiSound[] = ['button', 'select', 'swipe_01', 'swipe_02', 'swipe_03', 'transition_up', 'transition_down', 'disabled'];
const bytePromises = new Map<UiSound, Promise<ArrayBuffer | null>>();
const decodedPromises = new Map<UiSound, Promise<AudioBuffer | null>>();
const activeSources = new Set<AudioBufferSourceNode>();
let audioContext: AudioContext | null = null;
let activationPromise: Promise<void> | null = null;
let lastTrustedGestureAt = 0;
let lastPlayedAt = 0;
let lastPlayedSound: UiSound | null = null;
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
  let promise = decodedPromises.get(sound);
  if (!promise) {
    promise = loadBytes(sound)
      .then((bytes) => bytes ? context.decodeAudioData(bytes.slice(0)) : null)
      .catch(() => null);
    decodedPromises.set(sound, promise);
  }
  return promise;
}

export function playUiSound(sound: UiSound) {
  if (typeof document === 'undefined' || document.hidden) return;
  const now = Date.now();
  if (sound === lastPlayedSound && now - lastPlayedAt < 90) return;
  lastPlayedAt = now;
  lastPlayedSound = sound;
  const context = getAudioContext();
  if (!context) return;
  const generation = soundGeneration;
  void (async () => {
    try {
      if (activationPromise) await activationPromise;
      if (context.state !== 'running' && Date.now() - lastTrustedGestureAt <= 1200) await context.resume();
      const buffer = await decodeSound(sound, context);
      if (!buffer || context !== audioContext || document.hidden || generation !== soundGeneration || context.state !== 'running') return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = 0.13;
      source.connect(gain);
      gain.connect(context.destination);
      activeSources.add(source);
      source.onended = () => { activeSources.delete(source); source.disconnect(); gain.disconnect(); };
      source.start();
    } catch { /* Audio is an enhancement; failures stay silent. */ }
  })();
}

export function mountUiSounds() {
  mountCount += 1;
  if (mountCount === 1 && typeof window !== 'undefined') {
    const onTrustedGesture = (event: Event) => { if (event.isTrusted) resumeContextFromGesture(); };
    const onVisibilityChange = () => {
      if (document.hidden) {
        soundGeneration += 1;
        activeSources.forEach((source) => { try { source.stop(); } catch { /* A source may already have ended. */ } });
        activeSources.clear();
      }
    };
    window.addEventListener('pointerdown', onTrustedGesture, true);
    window.addEventListener('keydown', onTrustedGesture, true);
    document.addEventListener('visibilitychange', onVisibilityChange);
    preloadUiSounds();
    return () => {
      mountCount -= 1;
      if (mountCount !== 0) return;
      window.removeEventListener('pointerdown', onTrustedGesture, true);
      window.removeEventListener('keydown', onTrustedGesture, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }
  return () => { mountCount = Math.max(0, mountCount - 1); };
}
