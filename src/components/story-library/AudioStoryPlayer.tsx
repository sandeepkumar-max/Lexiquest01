import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { getBestNativeVoiceOption, getBestWebVoice } from '../../lib/naturalTts';
import type { AudioStoryDetail, TranscriptSegment } from '../../types/storyLibrary';

interface AudioStoryPlayerProps {
  story: AudioStoryDetail;
  offlineAudioBlob?: Blob | null;
  initialPositionSec?: number;
  initialPlaybackRate?: number;
  isCompleted?: boolean;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onSaveProgress: (payload: {
    listeningPositionSec: number;
    durationSec: number;
    playbackRate: number;
    completed?: boolean;
  }) => void;
  onBack: () => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export const AudioStoryPlayer: React.FC<AudioStoryPlayerProps> = ({
  story,
  offlineAudioBlob,
  initialPositionSec = 0,
  initialPlaybackRate = 1,
  isCompleted = false,
  isBookmarked,
  onToggleBookmark,
  onSaveProgress,
  onBack,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(initialPositionSec);
  const [durationSec, setDurationSec] = useState(story.durationSec || 120);
  const [playbackRate, setPlaybackRate] = useState(initialPlaybackRate || 1);
  const [completedLocal, setCompletedLocal] = useState(isCompleted);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const lastSaveRef = useRef<number>(0);

  // Build object URL if offline blob exists
  useEffect(() => {
    if (!offlineAudioBlob) {
      setBlobUrl(null);
      return;
    }
    const url = URL.createObjectURL(offlineAudioBlob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [offlineAudioBlob]);

  const effectiveAudioSrc = blobUrl || story.audioUrl || '';
  const hasRealAudioFile = Boolean(effectiveAudioSrc);

  // Build transcript segments (either provided or split from transcriptText)
  const segments: TranscriptSegment[] = useMemo(() => {
    if (story.transcriptSegments && story.transcriptSegments.length > 0) {
      return story.transcriptSegments;
    }
    const text = (story.transcriptText || '').trim();
    if (!text) return [];
    const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
    const total = Math.max(durationSec, 30);
    const step = total / Math.max(1, sentences.length);
    return sentences.map((s, idx) => ({
      startSec: Math.round(idx * step),
      endSec: Math.round((idx + 1) * step),
      text: s,
    }));
  }, [story.transcriptSegments, story.transcriptText, durationSec]);

  const activeSegmentIdx = useMemo(() => {
    return segments.findIndex((seg) => currentSec >= seg.startSec && currentSec < seg.endSec);
  }, [segments, currentSec]);

  // Configure MediaSession for background audio controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: story.title,
        artist: story.narrator || story.author || 'LexiQuest Audio',
        album: story.categoryName || 'Story Library',
        artwork: story.coverImage ? [{ src: story.coverImage, sizes: '512x512', type: 'image/webp' }] : [],
      });
      navigator.mediaSession.setActionHandler('play', () => {
        audioRef.current?.play().catch(() => {});
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        audioRef.current?.pause();
      });
      navigator.mediaSession.setActionHandler('seekbackward', () => skipBy(-15));
      navigator.mediaSession.setActionHandler('seekforward', () => skipBy(15));
    } catch {
      // MediaSession not supported in all WebViews
    }
  }, [story]);

  useEffect(() => {
    return () => {
      if (Capacitor.isNativePlatform()) {
        TextToSpeech.stop().catch(() => {});
      } else if (typeof window !== 'undefined' && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
    };
  }, []);

  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      onBack();
    };
    window.addEventListener('lexi:hardware-back', handleHardwareBack);
    return () => window.removeEventListener('lexi:hardware-back', handleHardwareBack);
  }, [onBack]);

  const persistProgress = (posSec: number, durSec: number, force = false) => {
    const now = Date.now();
    if (!force && now - lastSaveRef.current < 4000) return;
    lastSaveRef.current = now;
    const pct = durSec > 0 ? (posSec / durSec) * 100 : 0;
    const done = pct >= 92 || completedLocal;
    if (done) setCompletedLocal(true);
    onSaveProgress({
      listeningPositionSec: Math.round(posSec),
      durationSec: Math.round(durSec),
      playbackRate,
      completed: done,
    });
  };

  const togglePlayPause = async () => {
    setAudioError(null);
    if (hasRealAudioFile && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
        persistProgress(audioRef.current.currentTime, audioRef.current.duration || durationSec, true);
      } else {
        try {
          audioRef.current.playbackRate = playbackRate;
          await audioRef.current.play();
          setIsPlaying(true);
        } catch {
          setAudioError('Unable to play this audio file. Check your connection or audio URL.');
        }
      }
      return;
    }

    // TTS fallback when no MP3/audioUrl is configured
    if (!story.transcriptText) {
      setAudioError('No audio file or transcript is available for this story.');
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      if (Capacitor.isNativePlatform()) TextToSpeech.stop().catch(() => {});
      else if (window.speechSynthesis) window.speechSynthesis.cancel();
      persistProgress(currentSec, durationSec, true);
    } else {
      setIsPlaying(true);
      try {
        if (Capacitor.isNativePlatform()) {
          const nativeVoice = await getBestNativeVoiceOption();
          await TextToSpeech.speak({
            text: story.transcriptText,
            lang: nativeVoice.lang,
            rate: Math.max(0.75, Math.min(1.15, playbackRate * 0.95)),
            pitch: 1.0,
            volume: 1.0,
            category: 'ambient',
            voice: nativeVoice.voiceIndex,
          });
          setIsPlaying(false);
          setCurrentSec(durationSec);
          persistProgress(durationSec, durationSec, true);
        } else if (window.speechSynthesis) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(story.transcriptText);
          const bestWeb = getBestWebVoice();
          if (bestWeb) utter.voice = bestWeb;
          utter.lang = bestWeb?.lang || 'en-US';
          utter.rate = Math.max(0.75, Math.min(1.15, playbackRate * 0.95));
          utter.onend = () => {
            setIsPlaying(false);
            setCurrentSec(durationSec);
            persistProgress(durationSec, durationSec, true);
          };
          window.speechSynthesis.speak(utter);
        }
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const skipBy = (deltaSec: number) => {
    if (audioRef.current && hasRealAudioFile) {
      const next = Math.max(0, Math.min(durationSec, audioRef.current.currentTime + deltaSec));
      audioRef.current.currentTime = next;
      setCurrentSec(next);
    } else {
      const next = Math.max(0, Math.min(durationSec, currentSec + deltaSec));
      setCurrentSec(next);
    }
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  return (
    <div className="fixed inset-0 z-[80] bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-white flex flex-col">
      {hasRealAudioFile && (
        <audio
          ref={audioRef}
          src={effectiveAudioSrc}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (el.duration && Number.isFinite(el.duration)) {
              setDurationSec(Math.round(el.duration));
            }
            if (initialPositionSec > 0 && initialPositionSec < (el.duration || durationSec)) {
              el.currentTime = initialPositionSec;
              setCurrentSec(initialPositionSec);
            }
            el.playbackRate = playbackRate;
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            setCurrentSec(el.currentTime);
            persistProgress(el.currentTime, el.duration || durationSec, false);
          }}
          onEnded={() => {
            setIsPlaying(false);
            setCompletedLocal(true);
            persistProgress(durationSec, durationSec, true);
          }}
          onError={() => {
            setIsPlaying(false);
            setAudioError('Audio stream failed to load.');
          }}
        />
      )}

      {/* Header */}
      <header className="shrink-0 px-4 py-3.5 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            persistProgress(currentSec, durationSec, true);
            onBack();
          }}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-purple-300">
          <Headphones className="w-4 h-4" /> Audio Story
        </div>
        <button
          type="button"
          onClick={onToggleBookmark}
          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
            isBookmarked ? 'bg-purple-600 text-white' : 'bg-white/10 text-white/80'
          }`}
        >
          <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-5 py-6 max-w-xl w-full mx-auto space-y-6">
        {/* Artwork & Meta */}
        <div className="flex flex-col items-center text-center">
          <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-3xl overflow-hidden shadow-2xl border border-white/15 bg-gradient-to-br from-purple-600 to-indigo-700 flex items-center justify-center mb-4">
            {story.coverImage ? (
              <img src={story.coverImage} alt={story.title} className="w-full h-full object-cover" />
            ) : (
              <Volume2 className="w-16 h-16 text-white/80" />
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black">{story.title}</h1>
          <p className="text-xs font-semibold text-purple-200 mt-1">
            {story.narrator ? `Narrated by ${story.narrator}` : story.author} • {story.categoryName}
          </p>
          {completedLocal && (
            <span className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Completed
            </span>
          )}
        </div>

        {audioError && (
          <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs text-rose-200 text-center">
            {audioError}
          </div>
        )}

        {/* Seek Bar & Controls */}
        <div className="bg-white/5 border border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
          <div>
            <input
              type="range"
              min={0}
              max={Math.max(1, durationSec)}
              value={Math.min(durationSec, currentSec)}
              onChange={(e) => {
                const val = Number(e.target.value);
                setCurrentSec(val);
                if (audioRef.current) audioRef.current.currentTime = val;
              }}
              className="w-full accent-purple-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-bold text-slate-300 mt-1">
              <span>{formatTime(currentSec)}</span>
              <span>{formatTime(durationSec)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={cycleSpeed}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-black min-w-[54px]"
            >
              {playbackRate}x
            </button>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => skipBy(-15)}
                className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                title="Back 15s"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={togglePlayPause}
                className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 shadow-lg shadow-purple-500/40 flex items-center justify-center active:scale-95 transition-transform"
              >
                {isPlaying ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => skipBy(15)}
                className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                title="Forward 15s"
              >
                <RotateCw className="w-5 h-5" />
              </button>
            </div>

            <div className="min-w-[54px] text-right text-[10px] font-bold text-slate-400">
              {hasRealAudioFile ? (offlineAudioBlob ? 'Offline' : 'Audio') : 'TTS'}
            </div>
          </div>
        </div>

        {/* Synchronized Transcript */}
        {segments.length > 0 && (
          <div className="bg-white/5 border border-white/10 rounded-3xl p-4 space-y-2.5">
            <p className="text-[11px] font-black uppercase tracking-widest text-purple-300">Synchronized Transcript</p>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {segments.map((seg, idx) => {
                const active = idx === activeSegmentIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCurrentSec(seg.startSec);
                      if (audioRef.current) audioRef.current.currentTime = seg.startSec;
                    }}
                    className={`w-full text-left p-2.5 rounded-xl text-xs sm:text-sm leading-relaxed transition-colors ${
                      active ? 'bg-purple-600/40 text-white font-bold border border-purple-400/50' : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {seg.text}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
