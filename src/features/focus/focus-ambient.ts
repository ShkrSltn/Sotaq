import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import type { IconName } from '@/components/app-icon';

/** Background sound of a focus session, synthesised with Web Audio: no files to load. */
export type AmbientSound = 'off' | 'rain' | 'noise';

export const AMBIENT_SOUNDS: readonly { key: AmbientSound; label: string; icon: IconName }[] = [
  { key: 'off', label: 'Без звука', icon: 'volumeOff' },
  { key: 'rain', label: 'Дождь', icon: 'rain' },
  { key: 'noise', label: 'Ровный шум', icon: 'radio' },
];

export const AMBIENT_SUPPORTED = Platform.OS === 'web';

const STORAGE_KEY = 'sotaq.focus.ambient';
const LOOP_SECONDS = 8;
const SEAM_SECONDS = 0.5;
const FADE_SECONDS = 1.2;
const VOLUME: Record<Exclude<AmbientSound, 'off'>, number> = { rain: 0.16, noise: 0.2 };

function readChoice(): AmbientSound {
  if (!AMBIENT_SUPPORTED || typeof window === 'undefined') return 'off';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === 'rain' || raw === 'noise' ? raw : 'off';
  } catch {
    return 'off';
  }
}

let choice = readChoice();
let active = false;
let audio: AudioContext | null = null;
let playing: { sound: AmbientSound; source: AudioBufferSourceNode; gain: GainNode } | null = null;
const buffers = new Map<AmbientSound, AudioBuffer>();
const listeners = new Set<() => void>();

function fillNoise(out: Float32Array) {
  // Brown noise: soft and low, close to the hum of a plane cabin
  let last = 0;
  for (let i = 0; i < out.length; i += 1) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    out[i] = last * 3.5;
  }
}

function fillRain(out: Float32Array, rate: number) {
  let low = 0;
  let body = 0;
  for (let i = 0; i < out.length; i += 1) {
    const white = Math.random() * 2 - 1;
    body += 0.45 * (white - body);
    low += 0.04 * (body - low);
    out[i] = (body - low) * 0.55;
  }
  const drops = Math.round((out.length / rate) * 28);
  for (let n = 0; n < drops; n += 1) {
    const start = Math.floor(Math.random() * out.length);
    const length = Math.floor(rate * (0.004 + Math.random() * 0.014));
    const pitch = (2 * Math.PI * (900 + Math.random() * 2600)) / rate;
    const level = 0.08 + Math.random() * 0.3;
    for (let i = 0; i < length && start + i < out.length; i += 1) {
      out[start + i] += Math.sin(i * pitch) * level * Math.exp((-5 * i) / length);
    }
  }
}

function getBuffer(ctx: AudioContext, sound: Exclude<AmbientSound, 'off'>): AudioBuffer {
  const ready = buffers.get(sound);
  if (ready) return ready;
  const rate = ctx.sampleRate;
  const size = Math.floor(rate * LOOP_SECONDS);
  const seam = Math.floor(rate * SEAM_SECONDS);
  const buffer = ctx.createBuffer(2, size, rate);
  for (let channel = 0; channel < 2; channel += 1) {
    const raw = new Float32Array(size + seam);
    if (sound === 'rain') fillRain(raw, rate);
    else fillNoise(raw);
    // Blend the tail into the beginning, otherwise the loop clicks
    for (let i = 0; i < seam; i += 1) {
      const mix = i / seam;
      raw[i] = raw[i] * Math.sqrt(mix) + raw[size + i] * Math.sqrt(1 - mix);
    }
    buffer.getChannelData(channel).set(raw.subarray(0, size));
  }
  buffers.set(sound, buffer);
  return buffer;
}

function sync() {
  if (!AMBIENT_SUPPORTED || typeof window === 'undefined' || !window.AudioContext) return;
  const wanted: AmbientSound = active ? choice : 'off';
  if ((playing?.sound ?? 'off') === wanted) return;
  try {
    if (playing && audio) {
      const { source, gain } = playing;
      const now = audio.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, FADE_SECONDS / 4);
      source.stop(now + FADE_SECONDS);
      playing = null;
    }
    if (wanted === 'off') return;
    audio ??= new window.AudioContext();
    void audio.resume().catch(() => {});
    const source = audio.createBufferSource();
    source.buffer = getBuffer(audio, wanted);
    source.loop = true;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, audio.currentTime);
    gain.gain.linearRampToValueAtTime(VOLUME[wanted], audio.currentTime + FADE_SECONDS);
    source.connect(gain).connect(audio.destination);
    source.start();
    playing = { sound: wanted, source, gain };
  } catch {
    // The timer must keep working where audio is blocked
  }
}

/** Called by the timer: the sound follows a running focus session, on any page. */
export function setAmbientActive(next: boolean) {
  active = next;
  sync();
}

export function setAmbientSound(next: AmbientSound) {
  choice = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage restrictions
  }
  sync();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getChoice = () => choice;
const getServerChoice = (): AmbientSound => 'off';

export function useAmbientSound(): AmbientSound {
  return useSyncExternalStore(subscribe, getChoice, getServerChoice);
}
