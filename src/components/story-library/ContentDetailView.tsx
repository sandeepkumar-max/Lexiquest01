import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Download,
  Headphones,
  Layers,
  Lock,
  Play,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';
import { storyLibraryApi } from '../../lib/storyLibraryApi';
import { getCachedDetail, setCachedDetail } from '../../lib/storyLibraryCache';
import {
  deleteDownloadedBundle,
  formatBytes,
  getDownloadedBundle,
  queueOfflineProgress,
  saveDownloadedBundle,
} from '../../lib/storyOfflineStore';
import type {
  AudioStoryDetail,
  DownloadedBundle,
  NovelChapter,
  SeriesEpisode,
  ShortStoryDetail,
  StoryContentSummary,
  UserProgressRecord,
} from '../../types/storyLibrary';
import { StoryReaderView } from './StoryReaderView';
import { AudioStoryPlayer } from './AudioStoryPlayer';
import { StoryCoverArt } from './StoryCoverArt';

interface ContentDetailViewProps {
  summary: StoryContentSummary;
  initialProgress?: UserProgressRecord | null;
  isBookmarked: boolean;
  onToggleBookmark: (item: StoryContentSummary) => void;
  onProgressUpdated: (record: UserProgressRecord) => void;
  onDownloadChanged: () => void;
  onBack: () => void;
}

export const ContentDetailView: React.FC<ContentDetailViewProps> = ({
  summary,
  initialProgress,
  isBookmarked,
  onToggleBookmark,
  onProgressUpdated,
  onDownloadChanged,
  onBack,
}) => {
  const detailCacheKey = `${summary.contentType}:${summary.id}`;
  const initialStory = summary.contentType === 'short_story' ? getCachedDetail<ShortStoryDetail>(detailCacheKey) : null;
  const initialAudio = summary.contentType === 'audio_story' ? getCachedDetail<AudioStoryDetail>(detailCacheKey) : null;
  const initialEpisodes = summary.contentType === 'series' ? getCachedDetail<SeriesEpisode[]>(detailCacheKey) || [] : [];
  const initialChapters = summary.contentType === 'novel' ? getCachedDetail<NovelChapter[]>(detailCacheKey) || [] : [];
  const hasInitialDetail = Boolean(
    initialStory || initialAudio || initialEpisodes.length > 0 || initialChapters.length > 0
  );

  const [loading, setLoading] = useState(!hasInitialDetail);
  const [error, setError] = useState<string | null>(null);
  const [storyDetail, setStoryDetail] = useState<ShortStoryDetail | null>(initialStory);
  const [audioDetail, setAudioDetail] = useState<AudioStoryDetail | null>(initialAudio);
  const [episodes, setEpisodes] = useState<SeriesEpisode[]>(initialEpisodes);
  const [chapters, setChapters] = useState<NovelChapter[]>(initialChapters);
  const [progress, setProgress] = useState<UserProgressRecord | null>(initialProgress || null);

  const [downloadedBundle, setDownloadedBundle] = useState<DownloadedBundle | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  // Active reader / player state
  const [activeReaderPartIdx, setActiveReaderPartIdx] = useState<number | null>(null);
  const [readerOpen, setReaderOpen] = useState(false);
  const [playerOpen, setPlayerOpen] = useState(false);

  useEffect(() => {
    setProgress(initialProgress || null);
  }, [initialProgress]);

  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (e.defaultPrevented || readerOpen || playerOpen) return;
      e.preventDefault();
      onBack();
    };
    window.addEventListener('lexi:hardware-back', handleHardwareBack);
    return () => window.removeEventListener('lexi:hardware-back', handleHardwareBack);
  }, [readerOpen, playerOpen, onBack]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const key = `${summary.contentType}:${summary.id}`;
      const cached = getCachedDetail<unknown>(key);
      if (!cached) setLoading(true);
      setError(null);
      try {
        const offline = await getDownloadedBundle(summary.contentType, summary.id);
        if (!cancelled && offline) setDownloadedBundle(offline);

        if (summary.contentType === 'short_story') {
          try {
            const res = await storyLibraryApi.getStoryDetails(summary.id);
            setCachedDetail(key, res.story);
            if (!cancelled) setStoryDetail(res.story);
          } catch (e) {
            if (offline?.item) {
              if (!cancelled) setStoryDetail(offline.item as ShortStoryDetail);
            } else if (!cached) {
              throw e;
            }
          }
        } else if (summary.contentType === 'series') {
          try {
            const res = await storyLibraryApi.getSeriesEpisodes(summary.id);
            const list = res.episodes || [];
            setCachedDetail(key, list);
            if (!cancelled) setEpisodes(list);
          } catch (e) {
            if (offline?.parts) {
              if (!cancelled) setEpisodes(offline.parts as SeriesEpisode[]);
            } else if (!cached) {
              throw e;
            }
          }
        } else if (summary.contentType === 'novel') {
          try {
            const res = await storyLibraryApi.getNovelChapters(summary.id);
            const list = res.chapters || [];
            setCachedDetail(key, list);
            if (!cancelled) setChapters(list);
          } catch (e) {
            if (offline?.parts) {
              if (!cancelled) setChapters(offline.parts as NovelChapter[]);
            } else if (!cached) {
              throw e;
            }
          }
        } else if (summary.contentType === 'audio_story') {
          try {
            const res = await storyLibraryApi.getAudioStoryDetails(summary.id);
            setCachedDetail(key, res.audioStory);
            if (!cancelled) setAudioDetail(res.audioStory);
          } catch (e) {
            if (offline?.item) {
              if (!cancelled) setAudioDetail(offline.item as AudioStoryDetail);
            } else if (!cached) {
              throw e;
            }
          }
        }
      } catch (err) {
        if (!cancelled && !cached) {
          setError(err instanceof Error ? err.message : 'Could not load content details.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [summary.id, summary.contentType]);

  const handleDownloadToggle = async () => {
    if (downloadedBundle) {
      await deleteDownloadedBundle(summary.contentType, summary.id);
      setDownloadedBundle(null);
      onDownloadChanged();
      return;
    }
    setDownloading(true);
    try {
      const res = await storyLibraryApi.getDownloadPayload(summary.id, summary.contentType);
      const saved = await saveDownloadedBundle(res.bundle);
      setDownloadedBundle(saved);
      onDownloadChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    const text = `Check out "${summary.title}" on LexiQuest Story Library!`;
    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({ title: summary.title, text, dialogTitle: 'Share Story' });
      } else if (navigator.share) {
        await navigator.share({ title: summary.title, text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setShareMsg('Copied share text!');
        window.setTimeout(() => setShareMsg(null), 2000);
      }
    } catch {
      // User cancelled share
    }
  };

  const saveReadingProgressSafe = async (payload: {
    currentPartId?: string;
    currentPartNumber?: number;
    position: number;
    percentage: number;
    completed?: boolean;
    partCompleted?: boolean;
  }) => {
    const partsTotal = summary.contentType === 'series' ? episodes.length : summary.contentType === 'novel' ? chapters.length : 1;
    const completedPartsSet = new Set<string>(progress?.completedParts || []);
    if (payload.currentPartId && payload.partCompleted) {
      completedPartsSet.add(payload.currentPartId);
    }
    const overallPct =
      summary.contentType === 'short_story'
        ? payload.percentage
        : partsTotal > 0
          ? Math.max(payload.percentage > 0 ? Math.round((completedPartsSet.size / partsTotal) * 100) : 0, Math.round(((completedPartsSet.size + payload.percentage / 100) / partsTotal) * 100))
          : payload.percentage;
    const allDone =
      summary.contentType === 'short_story'
        ? Boolean(payload.completed)
        : partsTotal > 0 && completedPartsSet.size >= partsTotal;

    const optimistic: UserProgressRecord = {
      contentId: summary.id,
      contentType: summary.contentType,
      currentPartId: payload.currentPartId || '',
      currentPartNumber: payload.currentPartNumber || 0,
      position: payload.position,
      percentage: allDone ? 100 : Math.min(100, overallPct),
      completed: allDone,
      completedParts: Array.from(completedPartsSet),
      lastAccessedAtMs: Date.now(),
      item: summary,
    };
    setProgress(optimistic);
    onProgressUpdated(optimistic);

    const apiPayload = {
      contentId: summary.id,
      contentType: summary.contentType,
      currentPartId: payload.currentPartId,
      currentPartNumber: payload.currentPartNumber,
      position: payload.position,
      percentage: optimistic.percentage,
      completed: allDone,
      partCompleted: payload.partCompleted,
    };

    try {
      const res = await storyLibraryApi.saveReadingProgress(apiPayload);
      if (res.progress) {
        const merged = { ...res.progress, item: summary };
        setProgress(merged);
        onProgressUpdated(merged);
      }
    } catch {
      await queueOfflineProgress({
        key: `reading:${summary.contentType}:${summary.id}`,
        kind: 'reading',
        payload: apiPayload,
        updatedAtMs: Date.now(),
      });
    }
  };

  const saveListeningProgressSafe = async (payload: {
    listeningPositionSec: number;
    durationSec: number;
    playbackRate: number;
    completed?: boolean;
  }) => {
    const pct = payload.durationSec > 0 ? Math.min(100, Math.round((payload.listeningPositionSec / payload.durationSec) * 100)) : 0;
    const optimistic: UserProgressRecord = {
      contentId: summary.id,
      contentType: summary.contentType,
      listeningPositionSec: payload.listeningPositionSec,
      durationSec: payload.durationSec,
      playbackRate: payload.playbackRate,
      percentage: payload.completed ? 100 : pct,
      completed: Boolean(payload.completed),
      lastAccessedAtMs: Date.now(),
      item: summary,
    };
    setProgress(optimistic);
    onProgressUpdated(optimistic);

    const apiPayload = {
      contentId: summary.id,
      contentType: summary.contentType,
      ...payload,
    };
    try {
      const res = await storyLibraryApi.saveListeningProgress(apiPayload);
      if (res.progress) {
        const merged = { ...res.progress, item: summary };
        setProgress(merged);
        onProgressUpdated(merged);
      }
    } catch {
      await queueOfflineProgress({
        key: `listening:${summary.contentType}:${summary.id}`,
        kind: 'listening',
        payload: apiPayload,
        updatedAtMs: Date.now(),
      });
    }
  };

  const handlePrimaryAction = () => {
    if (summary.contentType === 'short_story' && storyDetail) {
      setReaderOpen(true);
      return;
    }
    if (summary.contentType === 'audio_story' && audioDetail) {
      setPlayerOpen(true);
      return;
    }
    if (summary.contentType === 'series' && episodes.length > 0) {
      const targetIdx = progress?.currentPartId
        ? Math.max(0, episodes.findIndex((e) => e.id === progress.currentPartId))
        : 0;
      setActiveReaderPartIdx(targetIdx);
      setReaderOpen(true);
      return;
    }
    if (summary.contentType === 'novel' && chapters.length > 0) {
      const targetIdx = progress?.currentPartId
        ? Math.max(0, chapters.findIndex((c) => c.id === progress.currentPartId))
        : 0;
      setActiveReaderPartIdx(targetIdx);
      setReaderOpen(true);
    }
  };

  const completedParts = new Set(progress?.completedParts || []);
  const pct = progress?.completed ? 100 : progress?.percentage || 0;

  // Render Reader Overlay
  if (readerOpen && summary.contentType === 'short_story' && storyDetail) {
    return (
      <StoryReaderView
        contentId={storyDetail.id}
        contentType="short_story"
        title={storyDetail.title}
        subtitle={`${storyDetail.categoryName} • ${storyDetail.readingDurationMin} min read`}
        coverImage={storyDetail.coverImage || summary.coverImage}
        content={storyDetail.content}
        hindiSummary={storyDetail.hindiSummary}
        words={storyDetail.words}
        initialPosition={progress?.position || 0}
        initialPercentage={pct}
        isCompleted={Boolean(progress?.completed)}
        isBookmarked={isBookmarked}
        onToggleBookmark={() => onToggleBookmark(summary)}
        onSaveProgress={(p) => saveReadingProgressSafe(p)}
        onBack={() => setReaderOpen(false)}
      />
    );
  }

  if (readerOpen && summary.contentType === 'series' && activeReaderPartIdx !== null && episodes[activeReaderPartIdx]) {
    const ep = episodes[activeReaderPartIdx];
    const epCompleted = completedParts.has(ep.id);
    return (
      <StoryReaderView
        contentId={summary.id}
        contentType="series"
        partId={ep.id}
        partNumber={ep.episodeNumber}
        partLabel={`Episode ${ep.episodeNumber} of ${episodes.length}`}
        title={ep.title}
        subtitle={summary.title}
        coverImage={ep.thumbnail || summary.coverImage}
        content={ep.content}
        hindiSummary={ep.hindiSummary}
        words={ep.words}
        initialPosition={progress?.currentPartId === ep.id ? progress.position || 0 : 0}
        initialPercentage={epCompleted ? 100 : progress?.currentPartId === ep.id ? pct : 0}
        isCompleted={epCompleted}
        isBookmarked={isBookmarked}
        hasPrev={activeReaderPartIdx > 0}
        hasNext={activeReaderPartIdx < episodes.length - 1}
        onPrev={() => setActiveReaderPartIdx((i) => Math.max(0, (i ?? 0) - 1))}
        onNext={() => setActiveReaderPartIdx((i) => Math.min(episodes.length - 1, (i ?? 0) + 1))}
        onToggleBookmark={() => onToggleBookmark(summary)}
        onSaveProgress={(p) =>
          saveReadingProgressSafe({
            ...p,
            currentPartId: ep.id,
            currentPartNumber: ep.episodeNumber,
          })
        }
        onBack={() => setReaderOpen(false)}
      />
    );
  }

  if (readerOpen && summary.contentType === 'novel' && activeReaderPartIdx !== null && chapters[activeReaderPartIdx]) {
    const ch = chapters[activeReaderPartIdx];
    const chCompleted = completedParts.has(ch.id);
    return (
      <StoryReaderView
        contentId={summary.id}
        contentType="novel"
        partId={ch.id}
        partNumber={ch.chapterNumber}
        partLabel={`Chapter ${ch.chapterNumber} of ${chapters.length}`}
        title={ch.title}
        subtitle={summary.title}
        coverImage={summary.coverImage}
        content={ch.content}
        hindiSummary={ch.hindiSummary}
        words={ch.words}
        initialPosition={progress?.currentPartId === ch.id ? progress.position || 0 : 0}
        initialPercentage={chCompleted ? 100 : progress?.currentPartId === ch.id ? pct : 0}
        isCompleted={chCompleted}
        isBookmarked={isBookmarked}
        hasPrev={activeReaderPartIdx > 0}
        hasNext={activeReaderPartIdx < chapters.length - 1}
        onPrev={() => setActiveReaderPartIdx((i) => Math.max(0, (i ?? 0) - 1))}
        onNext={() => setActiveReaderPartIdx((i) => Math.min(chapters.length - 1, (i ?? 0) + 1))}
        onToggleBookmark={() => onToggleBookmark(summary)}
        onSaveProgress={(p) =>
          saveReadingProgressSafe({
            ...p,
            currentPartId: ch.id,
            currentPartNumber: ch.chapterNumber,
          })
        }
        onBack={() => setReaderOpen(false)}
      />
    );
  }

  if (playerOpen && summary.contentType === 'audio_story' && audioDetail) {
    return (
      <AudioStoryPlayer
        story={audioDetail}
        offlineAudioBlob={downloadedBundle?.audioBlob}
        initialPositionSec={progress?.listeningPositionSec || 0}
        initialPlaybackRate={progress?.playbackRate || 1}
        isCompleted={Boolean(progress?.completed)}
        isBookmarked={isBookmarked}
        onToggleBookmark={() => onToggleBookmark(summary)}
        onSaveProgress={saveListeningProgressSafe}
        onBack={() => setPlayerOpen(false)}
      />
    );
  }

  const countLabel =
    summary.contentType === 'series'
      ? `${episodes.length || summary.totalEpisodes || 0} Episodes`
      : summary.contentType === 'novel'
        ? `${chapters.length || summary.totalChapters || 0} Chapters`
        : summary.contentType === 'audio_story'
          ? `${Math.max(1, Math.round((summary.durationSec || 120) / 60))} min Audio`
          : `${summary.readingDurationMin} min Read`;

  return (
    <div className="space-y-4 animate-in fade-in duration-300 text-left">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 shadow-2xs"
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadToggle}
            disabled={downloading}
            title={downloadedBundle ? 'Delete offline download' : 'Download for offline'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
              downloadedBundle
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {downloadedBundle ? <Trash2 className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {downloading ? 'Saving...' : downloadedBundle ? `Saved (${formatBytes(downloadedBundle.sizeBytes)})` : 'Download'}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-50"
            title="Share"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(summary)}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
              isBookmarked
                ? 'bg-purple-600 border-purple-600 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
            title="Bookmark"
          >
            <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {shareMsg && (
        <div className="px-3 py-2 rounded-xl bg-purple-50 text-purple-700 text-xs font-bold text-center border border-purple-200">
          {shareMsg}
        </div>
      )}

      {/* Hero Detail Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="relative h-48 sm:h-60 bg-gradient-to-br from-purple-700 via-indigo-700 to-violet-800 flex items-center justify-center">
          <StoryCoverArt
            id={summary.id}
            title={summary.title}
            coverImage={summary.bannerImage || summary.coverImage}
            contentType={summary.contentType}
            categoryName={summary.categoryName}
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-purple-600 text-[10px] font-black uppercase tracking-wider">
                {summary.categoryName}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-[10px] font-bold capitalize">
                {summary.difficulty}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black leading-tight">{summary.title}</h1>
            <p className="text-xs text-white/80 font-medium mt-0.5">By {summary.author}</p>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-purple-600" /> {countLabel}
            </span>
            {pct > 0 && (
              <span className="inline-flex items-center gap-1 text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full">
                {pct >= 100 ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                {pct}% Complete
              </span>
            )}
          </div>

          {pct > 0 && (
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-600 to-indigo-600 rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          )}

          {summary.description && (
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{summary.description}</p>
          )}

          {summary.tags && summary.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {summary.tags.map((tag) => (
                <span key={tag} className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={loading || Boolean(error)}
            onClick={handlePrimaryAction}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black text-sm shadow-md shadow-purple-200 flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition-all"
          >
            {summary.contentType === 'audio_story' ? <Headphones className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {pct > 0 && pct < 100
              ? summary.contentType === 'audio_story'
                ? 'Continue Listening'
                : 'Continue Reading'
              : summary.contentType === 'audio_story'
                ? 'Start Listening'
                : 'Start Reading'}
          </button>
        </div>
      </div>

      {loading && (
        <div className="p-6 rounded-2xl bg-white border border-slate-200 text-center text-xs font-bold text-slate-400">
          Loading content...
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {/* Series Episodes List */}
      {!loading && summary.contentType === 'series' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-purple-600" /> Episodes ({episodes.length})
            </h2>
            {summary.unlockMode === 'sequential' && (
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                Sequential Unlock
              </span>
            )}
          </div>

          {episodes.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No episodes published yet.</p>
          ) : (
            <div className="space-y-2">
              {episodes.map((ep, idx) => {
                const isDone = completedParts.has(ep.id);
                const prevDone = idx === 0 || completedParts.has(episodes[idx - 1].id);
                const locked = summary.unlockMode === 'sequential' && !prevDone && !isDone;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      setActiveReaderPartIdx(idx);
                      setReaderOpen(true);
                    }}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-2xl border text-left transition-all ${
                      locked
                        ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                        : 'bg-white border-slate-200 hover:border-purple-300 hover:bg-purple-50/30'
                    }`}
                  >
                    <div className="w-16 h-12 rounded-xl overflow-hidden bg-purple-100 shrink-0 flex items-center justify-center">
                      {ep.thumbnail ? (
                        <img src={ep.thumbnail} alt={ep.title} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs font-black text-purple-700">EP {ep.episodeNumber}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black text-slate-900 truncate">
                        {ep.episodeNumber}. {ep.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {Math.max(1, Math.round((ep.durationSec || 120) / 60))} min
                        {ep.description ? ` • ${ep.description}` : ''}
                      </p>
                    </div>
                    {locked ? (
                      <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <Play className="w-4 h-4 text-purple-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Novel Chapters List */}
      {!loading && summary.contentType === 'novel' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-emerald-600" /> Chapters ({chapters.length})
          </h2>

          {chapters.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No chapters published yet.</p>
          ) : (
            <div className="space-y-2">
              {chapters.map((ch, idx) => {
                const isDone = completedParts.has(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveReaderPartIdx(idx);
                      setReaderOpen(true);
                    }}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/30 text-left transition-all"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black text-slate-900 truncate">
                        Chapter {ch.chapterNumber}: {ch.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {Math.max(1, Math.round((ch.durationSec || 180) / 60))} min read
                      </p>
                    </div>
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <Play className="w-4 h-4 text-purple-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
