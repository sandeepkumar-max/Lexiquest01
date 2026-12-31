import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

const NATIVE_QUALITY_RE = /(natural|neural|enhanced|studio|premium|wavenet|network|local)/i;

let cachedNativeVoices: any[] | null = null;
let cachedBestNativeOption: { voiceIndex?: number; lang: string } | null = null;

export function getCachedNativeVoiceOption(): { voiceIndex?: number; lang: string } | null {
  return cachedBestNativeOption;
}

export async function getBestNativeVoiceOption(): Promise<{ voiceIndex?: number; lang: string }> {
  if (!Capacitor.isNativePlatform()) return { lang: 'en-US' };
  if (cachedBestNativeOption) return cachedBestNativeOption;
  try {
    if (!cachedNativeVoices) {
      const res = await TextToSpeech.getSupportedVoices();
      cachedNativeVoices = res?.voices || [];
    }
    const voices = cachedNativeVoices;
    if (!voices.length) return { lang: 'en-US' };

    const savedUri = localStorage.getItem('selectedVoiceURI') || '';
    if (savedUri) {
      const savedIdx = voices.findIndex((v) => v.voiceURI === savedUri);
      if (savedIdx !== -1) {
        cachedBestNativeOption = { voiceIndex: savedIdx, lang: voices[savedIdx].lang || 'en-US' };
        return cachedBestNativeOption;
      }
    }

    const english = voices.filter((v) => (v.lang || '').toLowerCase().startsWith('en'));
    const pool = english.length ? english : voices;

    const score = (v: any) => {
      const name = `${v.name || ''} ${v.voiceURI || ''}`;
      let s = 0;
      if (NATIVE_QUALITY_RE.test(name)) s += 10;
      if (/en-in/i.test(v.lang || '')) s += 5;
      else if (/en-us/i.test(v.lang || '')) s += 4;
      if (/google/i.test(name)) s += 3;
      return s;
    };

    const best = [...pool].sort((a, b) => score(b) - score(a))[0];
    const idx = best ? voices.indexOf(best) : -1;
    cachedBestNativeOption = {
      voiceIndex: idx !== -1 ? idx : undefined,
      lang: best?.lang || 'en-US',
    };
    return cachedBestNativeOption;
  } catch {
    return { lang: 'en-US' };
  }
}

export function getBestWebVoice(): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !window.speechSynthesis) return undefined;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return undefined;

  const savedUri = localStorage.getItem('selectedVoiceURI') || '';
  if (savedUri) {
    const saved = voices.find((v) => v.voiceURI === savedUri);
    if (saved) return saved;
  }

  const english = voices.filter((v) => (v.lang || '').toLowerCase().startsWith('en'));
  const pool = english.length ? english : voices;
  const quality = /(natural|neural|enhanced|studio|premium|wavenet)/i;

  return (
    pool.find((v) => quality.test(v.name || '') && (v.lang || '').startsWith('en-US')) ||
    pool.find((v) => quality.test(v.name || '')) ||
    pool.find((v) => /google/i.test(v.name || '') && (v.lang || '').startsWith('en-US')) ||
    pool.find((v) => /google/i.test(v.name || '')) ||
    pool.find((v) => (v.lang || '').startsWith('en-US')) ||
    pool[0]
  );
}
