import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Languages,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import {
  fetchFreeHindiMeaning,
  lookupInstantHindi,
  normalizeWord,
  prewarmStoryHindiMeanings,
} from '../../lib/instantHindiLookup';
import { getBestNativeVoiceOption, getBestWebVoice, getCachedNativeVoiceOption } from '../../lib/naturalTts';
import type { StoryContentType, StoryWordMeaning } from '../../types/storyLibrary';

interface StoryReaderViewProps {
  contentId: string;
  contentType: StoryContentType;
  partId?: string;
  partNumber?: number;
  partLabel?: string;
  title: string;
  subtitle?: string;
  coverImage?: string;
  content: string;
  hindiSummary?: string;
  words?: StoryWordMeaning[];
  initialPosition?: number;
  initialPercentage?: number;
  isCompleted?: boolean;
  isBookmarked: boolean;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onToggleBookmark: () => void;
  onSaveProgress: (payload: {
    position: number;
    percentage: number;
    completed?: boolean;
    partCompleted?: boolean;
  }) => void;
  onBack: () => void;
}

export const StoryReaderView: React.FC<StoryReaderViewProps> = ({
  partId,
  partLabel,
  title,
  subtitle,
  coverImage,
  content,
  hindiSummary,
  words = [],
  initialPosition = 0,
  initialPercentage = 0,
  isCompleted = false,
  isBookmarked,
  hasPrev = false,
  hasNext = false,
  onPrev,
  onNext,
  onToggleBookmark,
  onSaveProgress,
  onBack,
}) => {
  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem('sl_reader_font_size'));
    return saved >= 14 && saved <= 28 ? saved : 17;
  });
  const [lineSpacing, setLineSpacing] = useState<'compact' | 'comfortable' | 'spacious'>(() => {
    const saved = localStorage.getItem('sl_reader_line_spacing');
    return saved === 'compact' || saved === 'spacious' ? saved : 'comfortable';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return localStorage.getItem('sl_reader_theme') === 'dark' ? 'dark' : 'light';
  });
  const [showHindi, setShowHindi] = useState(false);
  const [readPct, setReadPct] = useState<number>(initialPercentage);
  const [completedLocal, setCompletedLocal] = useState<boolean>(isCompleted);
  const [showSettings, setShowSettings] = useState(false);

  // Instant Word Meaning State
  const [selectedPopup, setSelectedPopup] = useState<{
    word: string;
    meaning: string;
    wordIdx: number;
    paragraphIdx: number;
    loading?: boolean;
  } | null>(null);

  // Live Word-by-Word Highlighter & TTS State
  const [ttsStatus, setTtsStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [highlightIdx, setHighlightIdx] = useState<number>(-1);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const playSessionRef = useRef(0);
  const wordTimerRef = useRef<number | null>(null);
  const ttsStatusRef = useRef(ttsStatus);
  ttsStatusRef.current = ttsStatus;

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const latestPctRef = useRef<number>(initialPercentage);

  // Tokenize paragraphs into words with global word indices
  const { paragraphsWithTokens, flatWords } = useMemo(() => {
    const paras = content.split(/\n+/).filter((p) => p.trim().length > 0);
    const flat: string[] = [];
    const structured = paras.map((para) => {
      const tokens = para.trim().split(/\s+/).filter(Boolean);
      return tokens.map((tok) => {
        const idx = flat.length;
        flat.push(tok);
        return { text: tok, idx };
      });
    });
    return { paragraphsWithTokens: structured, flatWords: flat };
  }, [content]);

  const vocabSet = useMemo(() => {
    const s = new Set<string>();
    for (const w of words) {
      const norm = normalizeWord(w.word);
      if (norm) s.add(norm);
    }
    return s;
  }, [words]);

  const clearTimers = () => {
    if (wordTimerRef.current !== null) {
      window.clearTimeout(wordTimerRef.current);
      wordTimerRef.current = null;
    }
  };

  const stopNativeAndWebTts = () => {
    if (Capacitor.isNativePlatform()) {
      TextToSpeech.stop().catch(() => {});
    } else if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  };

  const stopTts = useCallback((resetHighlight = true) => {
    playSessionRef.current += 1;
    clearTimers();
    stopNativeAndWebTts();
    setTtsStatus('idle');
    if (resetHighlight) setHighlightIdx(-1);
  }, []);

  const pauseTts = () => {
    playSessionRef.current += 1;
    clearTimers();
    stopNativeAndWebTts();
    setTtsStatus('paused');
  };

  useEffect(() => {
    setReadPct(initialPercentage);
    setCompletedLocal(isCompleted);
    latestPctRef.current = initialPercentage;
    stopTts(true);
    setSelectedPopup(null);
    prewarmStoryHindiMeanings(flatWords, words).catch(() => {});
    // Pre-warm TTS voice list so playback starts immediately on tap
    if (Capacitor.isNativePlatform()) {
      getBestNativeVoiceOption().catch(() => {});
    } else if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
    }
  }, [partId, initialPercentage, isCompleted, stopTts, flatWords, words]);

  // Restore scroll position
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !initialPosition || initialPosition <= 0) return;
    const t = window.setTimeout(() => {
      el.scrollTop = initialPosition;
    }, 120);
    return () => window.clearTimeout(t);
  }, [partId, initialPosition]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      stopTts(true);
    };
  }, [stopTts]);

  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      stopTts(true);
      onBack();
    };
    window.addEventListener('lexi:hardware-back', handleHardwareBack);
    return () => window.removeEventListener('lexi:hardware-back', handleHardwareBack);
  }, [stopTts, onBack]);

  const playFromIndex = async (startIdx: number, rateOverride?: number) => {
    if (flatWords.length === 0) return;
    const safeStart = startIdx >= 0 && startIdx < flatWords.length ? startIdx : 0;
    const activeRate = rateOverride ?? speechRate;

    playSessionRef.current += 1;
    const sessionId = playSessionRef.current;
    clearTimers();
    if (ttsStatusRef.current !== 'idle') {
      stopNativeAndWebTts();
    } else if (!Capacitor.isNativePlatform() && typeof window !== 'undefined' && window.speechSynthesis) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    }

    setTtsStatus('playing');
    setHighlightIdx(safeStart);

    // Build sentence chunks so both web and native TTS start immediately on the first sentence
    const chunks: { start: number; words: string[] }[] = [];
    let cursor = safeStart;
    while (cursor < flatWords.length) {
      const chunkWords: string[] = [];
      const chunkStart = cursor;
      while (cursor < flatWords.length) {
        const w = flatWords[cursor];
        chunkWords.push(w);
        cursor++;
        if (/[.!?;]$/.test(w)) break;
        if (chunkWords.length >= 18 && /,$/.test(w)) break;
        if (chunkWords.length >= 24) break;
      }
      chunks.push({ start: chunkStart, words: chunkWords });
    }

    if (!Capacitor.isNativePlatform()) {
      if (typeof window === 'undefined' || !window.speechSynthesis) {
        setTtsStatus('idle');
        setHighlightIdx(-1);
        return;
      }
      const bestWebVoice = getBestWebVoice();
      const rate = Math.max(0.75, Math.min(1.15, activeRate * 0.95));

      const speakChunk = (chunkIdx: number) => {
        if (playSessionRef.current !== sessionId) return;
        if (chunkIdx >= chunks.length) {
          setTtsStatus('idle');
          setHighlightIdx(-1);
          return;
        }
        const chunk = chunks[chunkIdx];
        const text = chunk.words.join(' ');
        let pos = 0;
        const offsets = chunk.words.map((w) => {
          const start = pos;
          pos += w.length + 1;
          return start;
        });
        const utterance = new SpeechSynthesisUtterance(text);
        if (bestWebVoice) utterance.voice = bestWebVoice;
        utterance.lang = bestWebVoice?.lang || 'en-US';
        utterance.rate = rate;
        utterance.pitch = 1.0;
        utterance.onboundary = (event) => {
          if (playSessionRef.current !== sessionId) return;
          const charIdx = event.charIndex ?? 0;
          let localIdx = 0;
          for (let i = 0; i < offsets.length; i++) {
            if (offsets[i] <= charIdx) localIdx = i;
            else break;
          }
          setHighlightIdx(chunk.start + localIdx);
        };
        utterance.onend = () => {
          if (playSessionRef.current !== sessionId) return;
          speakChunk(chunkIdx + 1);
        };
        utterance.onerror = () => {
          if (playSessionRef.current !== sessionId) return;
          setTtsStatus('idle');
        };
        window.speechSynthesis.speak(utterance);
      };

      speakChunk(0);
      return;
    }

    const nativeVoice = getCachedNativeVoiceOption() || (await getBestNativeVoiceOption());
    const naturalRate = Math.max(0.75, Math.min(1.15, activeRate * 0.95));
    let msPerUnit = 260 / naturalRate;
    for (const chunk of chunks) {
      if (playSessionRef.current !== sessionId) return;
      const chunkStartMs = performance.now();
      const weights = chunk.words.map((w) => {
        const len = w.replace(/[^a-zA-Z0-9]/g, '').length;
        let wt = 0.65 + len * 0.14;
        if (/[,;]$/.test(w)) wt += 0.55;
        else if (/[.!?]$/.test(w)) wt += 0.9;
        return wt;
      });
      const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
      const totalEstMs = Math.max(400, totalWeight * msPerUnit);

      let wIdx = 0;
      const scheduleNext = () => {
        if (playSessionRef.current !== sessionId || wIdx >= chunk.words.length) return;
        setHighlightIdx(chunk.start + wIdx);
        const dur = (weights[wIdx] / totalWeight) * totalEstMs;
        wIdx++;
        if (wIdx < chunk.words.length) {
          wordTimerRef.current = window.setTimeout(scheduleNext, dur);
        }
      };
      scheduleNext();

      try {
        await TextToSpeech.speak({
          text: chunk.words.join(' '),
          lang: nativeVoice.lang,
          rate: naturalRate,
          pitch: 1.0,
          volume: 1.0,
          category: 'ambient',
          voice: nativeVoice.voiceIndex,
        });
      } catch {
        // Ignore transient TTS error
      }
      clearTimers();
      const actualMs = performance.now() - chunkStartMs;
      if (actualMs > 250 && totalWeight > 0) {
        msPerUnit = msPerUnit * 0.5 + (actualMs / totalWeight) * 0.5;
      }
    }

    if (playSessionRef.current === sessionId) {
      setTtsStatus('idle');
      setHighlightIdx(-1);
    }
  };

  const togglePlayPause = () => {
    if (ttsStatus === 'playing') {
      pauseTts();
    } else if (ttsStatus === 'paused' && highlightIdx >= 0) {
      playFromIndex(highlightIdx);
    } else {
      playFromIndex(0);
    }
  };

  const handleWordClick = async (rawToken: string, wordIdx: number, paragraphIdx: number) => {
    const clean = normalizeWord(rawToken);
    if (!clean) return;

    // Toggle off if tapping the same word again
    if (selectedPopup && selectedPopup.wordIdx === wordIdx) {
      setSelectedPopup(null);
      return;
    }

    // Move visual highlight cursor if not actively playing
    if (ttsStatus !== 'playing') {
      setHighlightIdx(wordIdx);
    }

    // 1. Instant local lookup (0ms, no loader)
    const instant = lookupInstantHindi(clean, words);
    if (instant.meaning) {
      setSelectedPopup({
        word: clean,
        meaning: instant.meaning,
        wordIdx,
        paragraphIdx,
        loading: false,
      });
      return;
    }

    // 2. Free unlimited English -> Hindi lookup (zero AI quota, auto-cached)
    setSelectedPopup({
      word: clean,
      meaning: 'Loading...',
      wordIdx,
      paragraphIdx,
      loading: true,
    });

    const fetched = await fetchFreeHindiMeaning(clean);
    setSelectedPopup((prev) =>
      prev && prev.word === clean && prev.wordIdx === wordIdx
        ? {
            ...prev,
            meaning: fetched || 'Meaning unavailable offline.',
            loading: false,
          }
        : prev
    );
  };

  const speakSingleWord = async (word: string) => {
    if (Capacitor.isNativePlatform()) {
      const nativeVoice = await getBestNativeVoiceOption();
      TextToSpeech.speak({
        text: word,
        lang: nativeVoice.lang,
        rate: 0.9,
        pitch: 1.0,
        volume: 1.0,
        voice: nativeVoice.voiceIndex,
      }).catch(() => {});
    } else if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(word);
      const bestWeb = getBestWebVoice();
      if (bestWeb) u.voice = bestWeb;
      u.lang = bestWeb?.lang || 'en-US';
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    }
  };

  const updateFontSize = (delta: number) => {
    setFontSize((prev) => {
      const next = Math.min(28, Math.max(14, prev + delta));
      localStorage.setItem('sl_reader_font_size', String(next));
      return next;
    });
  };

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem('sl_reader_theme', next);
      return next;
    });
  };

  const cycleLineSpacing = () => {
    setLineSpacing((prev) => {
      const next = prev === 'compact' ? 'comfortable' : prev === 'comfortable' ? 'spacious' : 'compact';
      localStorage.setItem('sl_reader_line_spacing', next);
      return next;
    });
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    const pct = maxScroll > 20 ? Math.min(100, Math.max(5, Math.round((el.scrollTop / maxScroll) * 100))) : readPct;
    setReadPct(pct);
    latestPctRef.current = Math.max(latestPctRef.current, pct);

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    const pos = Math.round(el.scrollTop);
    saveTimerRef.current = window.setTimeout(() => {
      const done = latestPctRef.current >= 90;
      if (done) setCompletedLocal(true);
      onSaveProgress({
        position: pos,
        percentage: latestPctRef.current,
        completed: done,
        partCompleted: done,
      });
    }, 900);
  };

  const handleMarkComplete = () => {
    setReadPct(100);
    setCompletedLocal(true);
    latestPctRef.current = 100;
    onSaveProgress({
      position: scrollContainerRef.current?.scrollTop || 0,
      percentage: 100,
      completed: true,
      partCompleted: true,
    });
  };

  const lineHeightClass =
    lineSpacing === 'compact' ? 'leading-relaxed' : lineSpacing === 'spacious' ? 'leading-[2.15]' : 'leading-[1.9]';

  const isDark = theme === 'dark';

  return (
    <div
      className={`fixed inset-0 z-[80] flex flex-col transition-colors duration-200 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-900'
      }`}
    >
      {/* Top Reader Bar */}
      <header
        className={`shrink-0 px-3 sm:px-5 py-3 border-b flex items-center justify-between gap-2 ${
          isDark ? 'border-slate-800 bg-slate-900/95' : 'border-slate-200 bg-white/95'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            stopTts(true);
            onBack();
          }}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
            isDark ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </button>

        <div className="min-w-0 flex-1 text-center">
          {partLabel && (
            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500 truncate">{partLabel}</p>
          )}
          <h2 className="text-xs sm:text-sm font-black truncate">{title}</h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlayPause}
            title={ttsStatus === 'playing' ? 'Pause read-along' : 'Read aloud with live highlighter'}
            className={`px-2.5 h-9 rounded-xl flex items-center gap-1 text-xs font-black transition-colors ${
              ttsStatus === 'playing'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-purple-600 text-white hover:bg-purple-700'
            }`}
          >
            {ttsStatus === 'playing' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{ttsStatus === 'playing' ? 'Pause' : 'Listen'}</span>
          </button>

          {ttsStatus !== 'idle' && (
            <button
              type="button"
              onClick={() => stopTts(true)}
              title="Stop & reset highlighter"
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            title="Reading settings"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              showSettings
                ? 'bg-indigo-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Type className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleBookmark}
            title="Bookmark"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              isBookmarked
                ? 'bg-purple-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
      </header>

      {/* Progress Strip */}
      <div className={`h-1 w-full ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
        <div
          className="h-full bg-gradient-to-r from-indigo-600 to-purple-600 transition-all duration-300"
          style={{ width: `${completedLocal ? 100 : readPct}%` }}
        />
      </div>

      {/* Appearance & Speed Settings Drawer */}
      {showSettings && (
        <div
          className={`shrink-0 px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 text-xs ${
            isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="font-bold opacity-70">Size</span>
            <button
              type="button"
              onClick={() => updateFontSize(-1)}
              className={`px-2.5 py-1 rounded-lg font-black ${isDark ? 'bg-slate-800' : 'bg-white border border-slate-200'}`}
            >
              A-
            </button>
            <span className="font-black w-7 text-center">{fontSize}</span>
            <button
              type="button"
              onClick={() => updateFontSize(1)}
              className={`px-2.5 py-1 rounded-lg font-black ${isDark ? 'bg-slate-800' : 'bg-white border border-slate-200'}`}
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const rates = [0.75, 1.0, 1.25];
              const next = rates[(rates.indexOf(speechRate) + 1) % rates.length];
              setSpeechRate(next);
              if (ttsStatus === 'playing' && highlightIdx >= 0) {
                playFromIndex(highlightIdx, next);
              }
            }}
            className={`px-3 py-1.5 rounded-lg font-bold ${isDark ? 'bg-slate-800' : 'bg-white border border-slate-200'}`}
          >
            Speed: {speechRate}x
          </button>

          <button
            type="button"
            onClick={cycleLineSpacing}
            className={`px-3 py-1.5 rounded-lg font-bold capitalize ${
              isDark ? 'bg-slate-800' : 'bg-white border border-slate-200'
            }`}
          >
            Spacing: {lineSpacing}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold ${
              isDark ? 'bg-slate-800 text-amber-300' : 'bg-white border border-slate-200 text-slate-800'
            }`}
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {isDark ? 'Light' : 'Dark'}
          </button>
        </div>
      )}

      {/* Main Scrollable Content */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-5 sm:px-8 py-5 max-w-2xl w-full mx-auto space-y-5 pb-12"
      >
        {coverImage && (
          <div className="rounded-2xl overflow-hidden border border-slate-200/70 shadow-sm bg-slate-100">
            <img
              src={coverImage}
              alt={title}
              className="w-full h-44 sm:h-56 object-cover"
            />
          </div>
        )}

        <div>
          {subtitle && <p className="text-xs font-bold text-indigo-500 mb-1">{subtitle}</p>}
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{title}</h1>
        </div>

        {/* Interactive Word-by-Word Article */}
        <article style={{ fontSize: `${fontSize}px` }} className={`space-y-4 ${lineHeightClass}`}>
          {paragraphsWithTokens.map((tokens, pIdx) => (
            <div key={pIdx} className="space-y-2.5">
              <p className="flex flex-wrap gap-x-1.5 gap-y-1">
                {tokens.map((tok) => {
                  const isActive = tok.idx === highlightIdx;
                  const isSelected = selectedPopup?.wordIdx === tok.idx;
                  const clean = normalizeWord(tok.text);
                  const isVocab = vocabSet.has(clean);
                  return (
                    <button
                      key={tok.idx}
                      type="button"
                      onClick={() => handleWordClick(tok.text, tok.idx, pIdx)}
                      className={`inline text-left rounded-md px-0.5 transition-all duration-100 ${
                        isActive
                          ? 'bg-amber-300 text-slate-950 font-black shadow-xs scale-[1.03]'
                          : isSelected
                            ? isDark
                              ? 'bg-purple-700 text-white font-bold'
                              : 'bg-purple-200 text-purple-950 font-bold'
                            : isVocab
                              ? isDark
                                ? 'bg-purple-900/50 text-purple-200 underline decoration-dotted underline-offset-4 hover:bg-purple-800'
                                : 'bg-purple-100/90 text-purple-900 underline decoration-dotted underline-offset-4 hover:bg-purple-200'
                              : isDark
                                ? 'hover:bg-slate-800 active:bg-slate-700'
                                : 'hover:bg-purple-50 active:bg-purple-100'
                      }`}
                    >
                      {tok.text}
                    </button>
                  );
                })}
              </p>

              {/* Inline Word Meaning Card directly below the tapped paragraph */}
              {selectedPopup && selectedPopup.paragraphIdx === pIdx && (
                <div
                  className={`p-3 rounded-2xl border shadow-sm flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-1 duration-200 ${
                    isDark
                      ? 'bg-slate-900 border-purple-700 text-white'
                      : 'bg-purple-50/80 border-purple-200 text-slate-900'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-purple-600 capitalize">{selectedPopup.word}</span>
                      <button
                        type="button"
                        onClick={() => speakSingleWord(selectedPopup.word)}
                        className={`p-1 rounded-lg ${
                          isDark ? 'bg-purple-900/60 text-purple-200 hover:bg-purple-800' : 'bg-white text-purple-700 hover:bg-purple-100'
                        }`}
                        title="Pronounce word"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm font-bold mt-0.5 leading-snug">
                      {selectedPopup.meaning}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => playFromIndex(selectedPopup.wordIdx)}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-black inline-flex items-center gap-1"
                      title="Read aloud from this word"
                    >
                      <Play className="w-3 h-3" fill="currentColor" /> Read Here
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPopup(null)}
                      className={`p-1.5 rounded-xl ${
                        isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                      aria-label="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </article>

        {/* Hindi Summary Toggle */}
        {hindiSummary && (
          <div
            className={`rounded-2xl border p-4 ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowHindi((s) => !s)}
              className="flex items-center justify-between w-full text-xs font-black text-indigo-600"
            >
              <span className="inline-flex items-center gap-1.5">
                <Languages className="w-4 h-4" /> Hindi Summary
              </span>
              <span>{showHindi ? 'Hide' : 'Show'}</span>
            </button>
            {showHindi && <p className="mt-2.5 text-sm leading-relaxed opacity-90">{hindiSummary}</p>}
          </div>
        )}

        {/* Vocabulary List */}
        {words.length > 0 && (
          <div
            className={`rounded-2xl border p-4 space-y-2 ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <p className="text-xs font-black uppercase tracking-wider opacity-70">Key Vocabulary</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {words.map((w, idx) => (
                <div
                  key={`${w.word}_${idx}`}
                  className={`p-2.5 rounded-xl border text-xs ${
                    isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-slate-200'
                  }`}
                >
                  <span className="font-black text-purple-600">{w.word}: </span>
                  <span className="font-medium">{w.meaning}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Completion & Chapter Navigation */}
        <div className="pt-2 pb-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleMarkComplete}
            disabled={completedLocal}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-black transition-all ${
              completedLocal
                ? 'bg-emerald-100 text-emerald-700 cursor-default'
                : 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md hover:opacity-95 active:scale-95'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {completedLocal ? 'Completed' : 'Mark as Completed'}
          </button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {hasPrev && onPrev && (
              <button
                type="button"
                onClick={onPrev}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl text-xs font-bold ${
                  isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
            )}
            {hasNext && onNext && (
              <button
                type="button"
                onClick={onNext}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl text-xs font-black bg-purple-600 text-white shadow-sm hover:bg-purple-700"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
