/**
 * Procedural Cosmic Drone Audio Engine for STELLARIS Intro
 * 
 * Synthesized entirely via native Web Audio API (0 KB audio file download, 0 network requests).
 * Triggered strictly by user interaction ("Войти во Вселенную" button).
 * 
 * Acoustic profile (preserved exact parameters):
 * - Fundamental sub-bass: 43.65 Hz (note F1, pure sine, steady amplitude 0.40)
 * - Harmonic pair: 87.30 Hz (sine, amp 0.35) and 87.50 Hz (sine, amp 0.35)
 *   Frequency delta: |87.50 - 87.30| = 0.20 Hz -> exact 5.0s acoustic beat breathing period.
 * - Low-pass biquad filter: 135 Hz, Q = 1.2 (+2.02 dB resonance peak at 87.4 Hz).
 * - Faint filtered cosmic background noise (gain 0.015) for solar wind texture.
 * - Attack: 1.2s to 0.35 | Normal fade: 0.8s | Skip fade: 0.18s | Unmute restore: 0.5s.
 */

type DroneState = 'IDLE' | 'STARTING' | 'PLAYING' | 'STOPPING';
type StopReason = 'USER_MUTE' | 'FINAL_EXIT';

interface ActiveDroneNodes {
  ctx: AudioContext;
  oscSub: OscillatorNode;
  oscHarmA: OscillatorNode;
  oscHarmB: OscillatorNode;
  noiseSource: AudioBufferSourceNode | null;
  subGain: GainNode;
  harmGainA: GainNode;
  harmGainB: GainNode;
  noiseGain: GainNode;
  filter: BiquadFilterNode;
  masterGain: GainNode;
  oscillatorsStopped: boolean;
}

// Module-level singleton state
let audioCtx: AudioContext | null = null;
let activeNodes: ActiveDroneNodes | null = null;
let droneState: DroneState = 'IDLE';
let userMuted: boolean = false;
let isIntroTerminated: boolean = false;
let stopReason: StopReason | null = null;
let sessionToken: number = 0;
let fadeTimeoutId: number | null = null;

const TARGET_MASTER_GAIN = 0.35;
const ATTACK_RAMP_SEC = 1.2;

/**
 * Safely returns or creates the singleton AudioContext.
 * Re-creates if closed (React StrictMode safety).
 * Returns null if Web Audio API is unavailable or creation throws.
 */
function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  if (audioCtx && audioCtx.state !== 'closed') {
    return audioCtx;
  }

  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioContextClass) {
      return null;
    }

    audioCtx = new AudioContextClass();
    return audioCtx;
  } catch (err) {
    console.warn('Web Audio API initialization failed:', err);
    audioCtx = null;
    return null;
  }
}

/**
 * Generates a short looping buffer of subtle cosmic noise.
 */
function createCosmicNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const bufferDuration = 2.0; // 2 seconds loop
  const buffer = ctx.createBuffer(1, Math.floor(sampleRate * bufferDuration), sampleRate);
  const data = buffer.getChannelData(0);

  let lastOut = 0.0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    lastOut = (lastOut + 0.02 * white) / 1.02;
    data[i] = lastOut * 3.5;
  }
  return buffer;
}

/**
 * Safely stops and disconnects all oscillator and noise nodes without throwing InvalidStateError.
 */
function safeStopOscillators(nodes: ActiveDroneNodes): void {
  if (nodes.oscillatorsStopped) return;
  nodes.oscillatorsStopped = true;

  const sources: (OscillatorNode | AudioBufferSourceNode | null)[] = [
    nodes.oscSub,
    nodes.oscHarmA,
    nodes.oscHarmB,
    nodes.noiseSource,
  ];

  for (const src of sources) {
    if (!src) continue;
    try {
      src.stop();
    } catch {
      // Ignore if already stopped or not started
    }
    try {
      src.disconnect();
    } catch {
      // Ignore disconnection error
    }
  }
}

/**
 * Disconnects the audio graph nodes cleanly.
 */
function disconnectGraph(nodes: ActiveDroneNodes): void {
  safeStopOscillators(nodes);

  try { nodes.subGain.disconnect(); } catch {}
  try { nodes.harmGainA.disconnect(); } catch {}
  try { nodes.harmGainB.disconnect(); } catch {}
  try { nodes.noiseGain.disconnect(); } catch {}
  try { nodes.filter.disconnect(); } catch {}
  try { nodes.masterGain.disconnect(); } catch {}
}

/**
 * Instantiates the physical audio graph and schedules the 1.2s attack ramp.
 */
function createAndStartAudioGraph(ctx: AudioContext): ActiveDroneNodes {
  const now = ctx.currentTime;

  // 1. Fundamental sub-bass (43.65 Hz, F1)
  const oscSub = ctx.createOscillator();
  oscSub.type = 'sine';
  oscSub.frequency.setValueAtTime(43.65, now);

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.40, now);
  oscSub.connect(subGain);

  // 2. Harmonic beating pair (87.30 Hz & 87.50 Hz, delta = 0.20 Hz -> 5.0s period)
  const oscHarmA = ctx.createOscillator();
  oscHarmA.type = 'sine';
  oscHarmA.frequency.setValueAtTime(87.30, now);

  const harmGainA = ctx.createGain();
  harmGainA.gain.setValueAtTime(0.35, now);
  oscHarmA.connect(harmGainA);

  const oscHarmB = ctx.createOscillator();
  oscHarmB.type = 'sine';
  oscHarmB.frequency.setValueAtTime(87.50, now);

  const harmGainB = ctx.createGain();
  harmGainB.gain.setValueAtTime(0.35, now);
  oscHarmB.connect(harmGainB);

  // 3. Subtle filtered cosmic background noise
  let noiseSource: AudioBufferSourceNode | null = null;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.015, now);

  try {
    const noiseBuffer = createCosmicNoiseBuffer(ctx);
    noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    noiseSource.connect(noiseGain);
  } catch {
    noiseSource = null;
  }

  // 4. Low-pass filter (135 Hz, Q = 1.2)
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(135, now);
  filter.Q.setValueAtTime(1.2, now);

  subGain.connect(filter);
  harmGainA.connect(filter);
  harmGainB.connect(filter);
  noiseGain.connect(filter);

  // 5. Master Gain Node with smooth 1.2s attack ramp
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.linearRampToValueAtTime(TARGET_MASTER_GAIN, now + ATTACK_RAMP_SEC);

  filter.connect(masterGain);
  masterGain.connect(ctx.destination);

  oscSub.start(now);
  oscHarmA.start(now);
  oscHarmB.start(now);
  if (noiseSource) {
    try {
      noiseSource.start(now);
    } catch {
      // Ignore if failed
    }
  }

  return {
    ctx,
    oscSub,
    oscHarmA,
    oscHarmB,
    noiseSource,
    subGain,
    harmGainA,
    harmGainB,
    noiseGain,
    filter,
    masterGain,
    oscillatorsStopped: false,
  };
}

/**
 * Prepares audio session flags on IntroOverlay mount (ensures clean state in React StrictMode).
 */
export function prepareIntroAudioSession(): void {
  isIntroTerminated = false;
  stopReason = null;
}

/**
 * Starts or restores the intro cosmic drone.
 * Must be called synchronously inside a user gesture handler ("Войти во Вселенную" or sound button).
 */
export function startIntroCosmicDrone(): void {
  if (userMuted || isIntroTerminated) {
    return;
  }

  if (droneState === 'PLAYING') {
    return;
  }

  // Restore volume smoothly over 0.5s on live oscillators when unmuting during USER_MUTE fade
  if (droneState === 'STOPPING' && stopReason === 'USER_MUTE' && activeNodes) {
    if (fadeTimeoutId !== null) {
      window.clearTimeout(fadeTimeoutId);
      fadeTimeoutId = null;
    }
    const ctx = activeNodes.ctx;
    try {
      const currentGain = activeNodes.masterGain.gain.value;
      activeNodes.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      activeNodes.masterGain.gain.setValueAtTime(Math.max(currentGain, 0.0001), ctx.currentTime);
      activeNodes.masterGain.gain.linearRampToValueAtTime(TARGET_MASTER_GAIN, ctx.currentTime + 0.5);
    } catch {
      // Fallback safely if gain automation fails
    }
    droneState = 'PLAYING';
    stopReason = null;
    return;
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    droneState = 'IDLE';
    return;
  }

  const thisToken = ++sessionToken;
  droneState = 'STARTING';

  // Synchronously invoke ctx.resume() inside user gesture, guarded against sync throws
  let resumePromise: Promise<void>;
  try {
    resumePromise = ctx.resume();
  } catch (syncErr) {
    console.warn('Synchronous error in AudioContext.resume():', syncErr);
    if (thisToken === sessionToken && droneState === 'STARTING') {
      droneState = 'IDLE';
    }
    return;
  }

  resumePromise
    .then(() => {
      // Verify token, mute/termination flags, and state before creating audio graph
      if (
        thisToken !== sessionToken ||
        userMuted ||
        isIntroTerminated ||
        droneState !== 'STARTING'
      ) {
        return;
      }

      // If browser kept context suspended, safely reset to IDLE without orphaned nodes
      if (ctx.state !== 'running') {
        droneState = 'IDLE';
        return;
      }

      if (activeNodes) {
        disconnectGraph(activeNodes);
        activeNodes = null;
      }

      activeNodes = createAndStartAudioGraph(ctx);
      droneState = 'PLAYING';
      stopReason = null;
    })
    .catch((err) => {
      console.warn('AudioContext.resume() rejected:', err);
      if (thisToken !== sessionToken) {
        return;
      }
      if (droneState === 'STARTING') {
        droneState = 'IDLE';
      }
    });
}

/**
 * Smoothly stops the intro cosmic drone over the specified duration.
 * 
 * @param durationSec Duration of fade-out in seconds (default 0.8s)
 * @param reason 'USER_MUTE' for reversible toggle, 'FINAL_EXIT' for permanent shutdown
 */
export function stopIntroCosmicDrone(
  durationSec: number = 0.8,
  reason: StopReason = 'FINAL_EXIT'
): void {
  if (reason === 'FINAL_EXIT') {
    isIntroTerminated = true;
    sessionToken++;
  }

  // If currently waiting on resume() (STARTING), invalidate stale promise and return to IDLE
  if (!activeNodes) {
    if (droneState === 'STARTING') {
      sessionToken++;
      droneState = 'IDLE';
    }
    stopReason = reason === 'FINAL_EXIT' ? reason : null;
    return;
  }

  // Check duplicate stop reason BEFORE overwriting stopReason
  if (droneState === 'STOPPING' && stopReason === reason) {
    return;
  }

  stopReason = reason;
  droneState = 'STOPPING';

  if (fadeTimeoutId !== null) {
    window.clearTimeout(fadeTimeoutId);
    fadeTimeoutId = null;
  }

  const nodes = activeNodes;
  const ctx = nodes.ctx;
  const now = ctx.currentTime;
  const fadeDuration = Math.max(durationSec, 0.05);

  try {
    nodes.masterGain.gain.cancelScheduledValues(now);
    const currentGain = nodes.masterGain.gain.value;
    nodes.masterGain.gain.setValueAtTime(Math.max(currentGain, 0.0001), now);
    nodes.masterGain.gain.linearRampToValueAtTime(0.0001, now + fadeDuration);
  } catch {
    // Ignore unexpected state
  }

  fadeTimeoutId = window.setTimeout(() => {
    fadeTimeoutId = null;
    if (activeNodes === nodes) {
      disconnectGraph(nodes);
      activeNodes = null;
      droneState = 'IDLE';
      stopReason = null;
    }
  }, Math.ceil(fadeDuration * 1000) + 20);
}

/**
 * Toggles the sound on or off inside the user click handler.
 * Returns the new muted state (true = muted, false = unmuted).
 */
export function toggleIntroSound(): boolean {
  if (isIntroTerminated) {
    return userMuted;
  }

  userMuted = !userMuted;

  if (userMuted) {
    stopIntroCosmicDrone(0.3, 'USER_MUTE');
  } else {
    startIntroCosmicDrone();
  }

  return userMuted;
}

/**
 * Queries whether sound is currently muted by user intent.
 */
export function isIntroSoundMuted(): boolean {
  return userMuted;
}

/**
 * Immediately cancels all timeouts, invalidates async tokens, disconnects all nodes and resets state.
 */
export function cleanupIntroAudioImmediate(): void {
  isIntroTerminated = true;
  sessionToken++;

  if (fadeTimeoutId !== null) {
    window.clearTimeout(fadeTimeoutId);
    fadeTimeoutId = null;
  }

  if (activeNodes) {
    disconnectGraph(activeNodes);
    activeNodes = null;
  }

  droneState = 'IDLE';
  stopReason = null;
}
