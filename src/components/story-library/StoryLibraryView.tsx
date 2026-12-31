import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Crown,
  Download,
  Flag,
  Flame,
  FlaskConical,
  GraduationCap,
  Headphones,
  Heart,
  Layers,
  LayoutGrid,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { storyLibraryApi } from '../../lib/storyLibraryApi';
import { useDebouncedValue } from '../../lib/useDebouncedValue';
import {
  getCachedBrowse,
  getCachedHomepage,
  getCachedUserLibrary,
  setCachedBrowse,
  setCachedHomepage,
  setCachedUserLibrary,
} from '../../lib/storyLibraryCache';
import {
  deleteDownloadedBundle,
  flushPendingOfflineProgress,
  formatBytes,
  listDownloadedBundles,
} from '../../lib/storyOfflineStore';
import type {
  DifficultyLevel,
  DownloadedBundle,
  HomepageData,
  StoryCategory,
  StoryContentSummary,
  StoryContentType,
  UserLibraryData,
  UserProgressRecord,
} from '../../types/storyLibrary';
import { ContentDetailView } from './ContentDetailView';
import { StoryCoverArt } from './StoryCoverArt';

interface StoryLibraryViewProps {
  isAdmin?: boolean;
  userId?: string;
  onBackToArena?: () => void;
}

type LibraryTab = 'explore' | 'my-library' | 'downloads' | 'progress';
type SubView =
  | { kind: 'home' }
  | { kind: 'type'; contentType: StoryContentType; title: string }
  | { kind: 'category'; category: StoryCategory }
  | { kind: 'all-categories' }
  | { kind: 'all-trending' }
  | { kind: 'all-continue' }
  | { kind: 'search' };

function renderCategoryIcon(iconName: string, className = 'w-6 h-6') {
  switch (iconName) {
    case 'flag':
      return <Flag className={`${className} text-purple-600`} />;
    case 'users':
      return <Users className={`${className} text-fuchsia-600`} />;
    case 'sprout':
      return <Sprout className={`${className} text-emerald-600`} />;
    case 'flask':
      return <FlaskConical className={`${className} text-sky-600`} />;
    case 'search':
      return <Search className={`${className} text-indigo-700`} />;
    case 'heart':
      return <Heart className={`${className} text-rose-500`} />;
    case 'compass':
      return <Compass className={`${className} text-amber-600`} />;
    case 'sun':
      return <Sun className={`${className} text-orange-500`} />;
    case 'sparkles':
      return <Sparkles className={`${className} text-violet-600`} />;
    case 'graduation-cap':
      return <GraduationCap className={`${className} text-teal-600`} />;
    default:
      return <BookOpen className={`${className} text-purple-600`} />;
  }
}

const CATEGORY_TINTS = [
  'bg-purple-50 border-purple-100',
  'bg-pink-50 border-pink-100',
  'bg-emerald-50 border-emerald-100',
  'bg-sky-50 border-sky-100',
  'bg-indigo-50 border-indigo-100',
  'bg-rose-50 border-rose-100',
  'bg-amber-50 border-amber-100',
  'bg-orange-50 border-orange-100',
];

const TYPE_LABEL: Record<StoryContentType, string> = {
  short_story: 'Short',
  series: 'Series',
  novel: 'Novel',
  audio_story: 'Audio',
};

export const StoryLibraryView: React.FC<StoryLibraryViewProps> = ({
  isAdmin = false,
  userId = 'default',
  onBackToArena,
}) => {
  const [activeTab, setActiveTab] = useState<LibraryTab>('explore');
  const [subView, setSubView] = useState<SubView>({ kind: 'home' });
  const [selectedItem, setSelectedItem] = useState<StoryContentSummary | null>(null);

  const [homepage, setHomepage] = useState<HomepageData | null>(() => getCachedHomepage());
  const [userLib, setUserLib] = useState<UserLibraryData | null>(() => getCachedUserLibrary(userId));
  const [downloads, setDownloads] = useState<DownloadedBundle[]>([]);
  const [loading, setLoading] = useState(() => !getCachedHomepage());
  const [error, setError] = useState<string | null>(null);
  const [featuredIdx, setFeaturedIdx] = useState(0);
  const featuredCarouselRef = useRef<HTMLDivElement | null>(null);
  const hasHomepageRef = useRef(Boolean(homepage));
  hasHomepageRef.current = Boolean(homepage);

  // Browse / Search state
  const [browseItems, setBrowseItems] = useState<StoryContentSummary[]>([]);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [browsePage, setBrowsePage] = useState(1);
  const [browseHasMore, setBrowseHasMore] = useState(false);

  // Global Search & Filter state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 350);
  const [filterType, setFilterType] = useState<StoryContentType | ''>('');
  const [filterDifficulty, setFilterDifficulty] = useState<DifficultyLevel | ''>('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [filterMaxDuration, setFilterMaxDuration] = useState<number>(0);
  const [filterSort, setFilterSort] = useState<'newest' | 'popular' | 'completed'>('newest');

  const loadDownloads = useCallback(async () => {
    const list = await listDownloadedBundles();
    setDownloads(list);
  }, []);

  const loadAll = useCallback(async () => {
    const hasCached = hasHomepageRef.current;
    if (!hasCached) setLoading(true);
    setError(null);
    try {
      await flushPendingOfflineProgress().catch(() => 0);
      const [hp, lib] = await Promise.all([
        storyLibraryApi.getHomepage(),
        storyLibraryApi.getUserLibrary().catch(() => null),
      ]);
      setHomepage(hp);
      setCachedHomepage(hp);
      if (lib) {
        setUserLib(lib);
        setCachedUserLibrary(lib, userId);
      }
    } catch (err) {
      if (!hasHomepageRef.current) {
        setError(err instanceof Error ? err.message : 'Could not load Story Library.');
      }
    } finally {
      setLoading(false);
    }
    loadDownloads();
  }, [loadDownloads, userId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const handleOnline = () => {
      flushPendingOfflineProgress().then((synced) => {
        if (synced > 0) loadAll();
      });
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [loadAll]);

  const progressMap = useMemo(() => {
    const map = new Map<string, UserProgressRecord>();
    for (const r of userLib?.history || []) {
      map.set(`${r.contentType}:${r.contentId}`, r);
    }
    return map;
  }, [userLib]);

  const bookmarkKeySet = useMemo(() => new Set(userLib?.bookmarkKeys || []), [userLib]);

  const handleToggleBookmark = async (item: StoryContentSummary) => {
    const key = `${item.contentType}:${item.id}`;
    const wasBookmarked = bookmarkKeySet.has(key);
    // Optimistic update
    setUserLib((prev) => {
      if (!prev) return prev;
      const nextKeys = wasBookmarked
        ? prev.bookmarkKeys.filter((k) => k !== key)
        : [key, ...prev.bookmarkKeys];
      const nextBookmarks = wasBookmarked
        ? prev.bookmarks.filter((b) => `${b.contentType}:${b.id}` !== key)
        : [item, ...prev.bookmarks];
      const next = { ...prev, bookmarkKeys: nextKeys, bookmarks: nextBookmarks };
      setCachedUserLibrary(next, userId);
      return next;
    });
    try {
      await storyLibraryApi.toggleBookmark(item.id, item.contentType);
    } catch {
      loadAll();
    }
  };

  const handleProgressUpdated = (record: UserProgressRecord) => {
    setUserLib((prev) => {
      if (!prev) return prev;
      const key = `${record.contentType}:${record.contentId}`;
      const filterOut = (arr: UserProgressRecord[]) =>
        arr.filter((r) => `${r.contentType}:${r.contentId}` !== key);
      const nextHistory = [record, ...filterOut(prev.history)];
      const nextContinue = record.completed
        ? filterOut(prev.continueReading)
        : [record, ...filterOut(prev.continueReading)];
      const nextCompleted = record.completed
        ? [record, ...filterOut(prev.completed)]
        : prev.completed;
      const next = {
        ...prev,
        history: nextHistory,
        continueReading: nextContinue,
        completed: nextCompleted,
      };
      setCachedUserLibrary(next, userId);
      return next;
    });
  };

  // Load items when entering a sub-view
  const fetchSubViewItems = useCallback(
    async (view: SubView, page = 1, append = false) => {
      if (view.kind !== 'type' && view.kind !== 'category' && view.kind !== 'search') return;
      const cacheKey =
        page === 1 && !append
          ? view.kind === 'type'
            ? `type:${view.contentType}`
            : view.kind === 'category'
              ? `category:${view.category.id}`
              : null
          : null;

      const cached = cacheKey ? getCachedBrowse(cacheKey) : null;
      if (cached) {
        setBrowseItems(cached.items);
        setBrowsePage(1);
        setBrowseHasMore(cached.hasMore);
        setBrowseLoading(false);
      } else {
        setBrowseLoading(true);
      }

      try {
        let items: StoryContentSummary[] = [];
        let hasMore = false;
        if (view.kind === 'type') {
          const res = await storyLibraryApi.getContentByType({
            contentType: view.contentType,
            page,
            limit: 20,
          });
          items = res.items || [];
          hasMore = res.hasMore;
        } else if (view.kind === 'category') {
          const res = await storyLibraryApi.getByCategory({
            categoryId: view.category.id,
            page,
            limit: 20,
          });
          items = res.items || [];
          hasMore = res.hasMore;
        } else if (view.kind === 'search') {
          const res = await storyLibraryApi.searchStories({
            query: debouncedSearchQuery,
            contentType: filterType,
            difficulty: filterDifficulty,
            categoryId: filterCategoryId,
            maxDurationMin: filterMaxDuration || undefined,
            sort: filterSort === 'popular' ? 'popular' : 'newest',
            page,
            limit: 20,
          });
          items = res.items || [];
          if (filterSort === 'completed') {
            items = items.filter((it) => progressMap.get(`${it.contentType}:${it.id}`)?.completed);
          }
          hasMore = res.hasMore;
        }
        if (cacheKey) {
          setCachedBrowse(cacheKey, items, hasMore);
        }
        setBrowseItems((prev) => (append ? [...prev, ...items] : items));
        setBrowsePage(page);
        setBrowseHasMore(hasMore);
      } catch {
        if (!append && !cached) setBrowseItems([]);
      } finally {
        setBrowseLoading(false);
      }
    },
    [debouncedSearchQuery, filterType, filterDifficulty, filterCategoryId, filterMaxDuration, filterSort, progressMap]
  );

  useEffect(() => {
    if (subView.kind === 'type' || subView.kind === 'category' || subView.kind === 'search') {
      fetchSubViewItems(subView, 1, false);
    }
  }, [subView, fetchSubViewItems]);

  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (e.defaultPrevented || selectedItem) return;
      if (subView.kind !== 'home') {
        e.preventDefault();
        setSubView({ kind: 'home' });
      } else if (searchOpen) {
        e.preventDefault();
        setSearchOpen(false);
      } else if (onBackToArena) {
        e.preventDefault();
        onBackToArena();
      }
    };
    window.addEventListener('lexi:hardware-back', handleHardwareBack);
    return () => window.removeEventListener('lexi:hardware-back', handleHardwareBack);
  }, [selectedItem, subView.kind, searchOpen, onBackToArena]);

  // If a content item is open, render ContentDetailView
  if (selectedItem) {
    return (
      <ContentDetailView
        summary={selectedItem}
        initialProgress={progressMap.get(`${selectedItem.contentType}:${selectedItem.id}`) || null}
        isBookmarked={bookmarkKeySet.has(`${selectedItem.contentType}:${selectedItem.id}`)}
        onToggleBookmark={handleToggleBookmark}
        onProgressUpdated={handleProgressUpdated}
        onDownloadChanged={loadDownloads}
        onBack={() => setSelectedItem(null)}
      />
    );
  }

  const featuredList = homepage?.featured || [];
  const activeFeatured = featuredList[featuredIdx] || featuredList[0] || null;
  const categories = homepage?.categories || [];
  const trendingList = homepage?.trending || [];
  const continueList = userLib?.continueReading || [];
  const visibility = homepage?.sectionVisibility || {
    hero: true,
    contentTypes: true,
    categories: true,
    featured: true,
    continueReading: true,
    trending: true,
  };

  return (
    <div className="space-y-4 pb-6 text-left animate-in fade-in duration-300">
      {/* 1. Story Library Header */}
      {visibility.hero && (
        <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#5B21B6] via-[#6D28D9] to-[#4338CA] px-4 py-3.5 sm:px-5 sm:py-4 text-white shadow-md shadow-purple-200/60 flex items-center gap-3">
          {(onBackToArena || subView.kind !== 'home') && (
            <button
              type="button"
              onClick={() => {
                if (subView.kind !== 'home') setSubView({ kind: 'home' });
                else if (onBackToArena) onBackToArena();
              }}
              className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center shrink-0 text-white transition-colors"
              aria-label="Back"
              title="Back"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <h2 className="text-lg sm:text-2xl font-black tracking-tight leading-tight">Story Library</h2>
        </div>
      )}

      {/* Search & Filter Panel */}
      {searchOpen && (
        <div className="bg-white rounded-3xl border border-slate-200 p-3.5 shadow-sm space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setSubView({ kind: 'search' });
                }}
                placeholder="Search stories, series, novels, authors, tags..."
                className="w-full bg-transparent text-xs font-semibold text-slate-800 outline-none"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} className="text-slate-400">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSubView({ kind: 'search' })}
              className="px-4 py-2.5 rounded-2xl bg-purple-600 text-white text-xs font-black hover:bg-purple-700"
            >
              Search
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 mr-1" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as StoryContentType | '')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-700"
            >
              <option value="">All Types</option>
              <option value="short_story">Short Stories</option>
              <option value="series">Story Series</option>
              <option value="novel">Novels</option>
              <option value="audio_story">Audio Stories</option>
            </select>

            <select
              value={filterDifficulty}
              onChange={(e) => setFilterDifficulty(e.target.value as DifficultyLevel | '')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-700"
            >
              <option value="">All Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
        </div>
      )}

      {/* 2. Navigation Tabs + Compact Search Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { id: 'explore' as const, label: 'Explore', icon: Compass },
            { id: 'my-library' as const, label: 'My Library', icon: BookMarked },
            { id: 'downloads' as const, label: 'Downloads', icon: Download },
            { id: 'progress' as const, label: 'Progress', icon: BarChart3 },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setSubView({ kind: 'home' });
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-black shrink-0 transition-all border ${
                  active
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-transparent shadow-sm shadow-purple-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setSearchOpen((s) => !s)}
          className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
            searchOpen ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-slate-200'
          }`}
          title="Search stories"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Loading / Error State */}
      {loading && !homepage && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3">
          <p className="text-xs font-bold text-rose-700">{error}</p>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-black"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {/* TAB: EXPLORE */}
      {activeTab === 'explore' && subView.kind === 'home' && homepage && (
        <div className="space-y-5">
          {/* 3. Four Main Content-Type Cards (4-column row matching reference UI) */}
          {visibility.contentTypes && (
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setSubView({ kind: 'type', contentType: 'short_story', title: 'Short Stories' })}
                className="px-1.5 py-2.5 sm:p-3.5 rounded-2xl bg-[#F3EEFF] border border-purple-100 hover:border-purple-300 text-center flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.98]"
              >
                <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" />
                <span className="text-[10px] sm:text-xs font-black text-slate-900 leading-tight">Short Stories</span>
                <span className="text-[9px] sm:text-[10px] font-bold text-slate-500">1 – 5 min</span>
              </button>

              <button
                type="button"
                onClick={() => setSubView({ kind: 'type', contentType: 'series', title: 'Story Series' })}
                className="px-1.5 py-2.5 sm:p-3.5 rounded-2xl bg-[#FFF3E6] border border-orange-100 hover:border-orange-300 text-center flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.98]"
              >
                <Layers className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" />
                <span className="text-[10px] sm:text-xs font-black text-slate-900 leading-tight">Story Series</span>
                <span className="text-[9px] sm:text-[10px] font-bold text-slate-500">Multi-Episode</span>
              </button>

              <button
                type="button"
                onClick={() => setSubView({ kind: 'type', contentType: 'novel', title: 'Novels' })}
                className="px-1.5 py-2.5 sm:p-3.5 rounded-2xl bg-[#E8F8F0] border border-emerald-100 hover:border-emerald-300 text-center flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.98]"
              >
                <BookMarked className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600" />
                <span className="text-[10px] sm:text-xs font-black text-slate-900 leading-tight">Novels</span>
                <span className="text-[9px] sm:text-[10px] font-bold text-slate-500">Long Read</span>
              </button>

              <button
                type="button"
                onClick={() => setSubView({ kind: 'type', contentType: 'audio_story', title: 'Audio Stories' })}
                className="px-1.5 py-2.5 sm:p-3.5 rounded-2xl bg-[#EAF2FF] border border-blue-100 hover:border-blue-300 text-center flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.98]"
              >
                <Headphones className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
                <span className="text-[10px] sm:text-xs font-black text-slate-900 leading-tight">Audio Stories</span>
                <span className="text-[9px] sm:text-[10px] font-bold text-slate-500">Listen & Learn</span>
              </button>
            </div>
          )}

          {/* 4. Featured Series / Stories (Swipeable Horizontal Carousel) */}
          {visibility.featured && featuredList.length > 0 && (
            <section className="space-y-2">
              <div
                ref={featuredCarouselRef}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (!el.clientWidth) return;
                  const idx = Math.round(el.scrollLeft / el.clientWidth);
                  if (idx !== featuredIdx && idx >= 0 && idx < featuredList.length) {
                    setFeaturedIdx(idx);
                  }
                }}
                className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
              >
                {featuredList.map((feat) => (
                  <div
                    key={`${feat.contentType}:${feat.id}`}
                    onClick={() => setSelectedItem(feat)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setSelectedItem(feat);
                    }}
                    className="relative w-full shrink-0 snap-center rounded-3xl overflow-hidden bg-gradient-to-r from-[#2D2A6E] via-[#4C1D95] to-[#6D28D9] text-white shadow-md cursor-pointer group"
                  >
                    <StoryCoverArt
                      id={feat.id}
                      title={feat.title}
                      coverImage={feat.bannerImage || feat.coverImage}
                      contentType={feat.contentType}
                      categoryName={feat.categoryName}
                      className="absolute inset-0 w-full h-full opacity-75 group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="relative z-10 p-4 sm:p-5 bg-gradient-to-r from-slate-950/85 via-slate-950/55 to-transparent flex items-end justify-between gap-3 min-h-[168px]">
                      <div className="max-w-[75%] space-y-1.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black">
                          <Crown className="w-3 h-3" />
                          {feat.contentType === 'series' ? 'Featured Series' : 'Featured Story'}
                        </span>
                        <h4 className="text-lg sm:text-xl font-black leading-tight">{feat.title}</h4>
                        <p className="text-[11px] text-white/85 line-clamp-2">{feat.description}</p>
                        <p className="text-[10px] font-bold text-purple-200 pt-1 capitalize">
                          {feat.contentType === 'series'
                            ? `${feat.totalEpisodes || 0} Episodes`
                            : feat.contentType === 'novel'
                              ? `${feat.totalChapters || 0} Chapters`
                              : `${feat.readingDurationMin} min`}{' '}
                          • {feat.difficulty}
                        </p>
                      </div>

                      <span className="w-11 h-11 rounded-full bg-white text-purple-700 flex items-center justify-center shadow-lg shrink-0 group-hover:scale-105 transition-transform">
                        <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {featuredList.length > 1 && (
                <div className="flex items-center justify-center gap-1.5">
                  {featuredList.map((f, i) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setFeaturedIdx(i);
                        if (featuredCarouselRef.current) {
                          featuredCarouselRef.current.scrollTo({
                            left: i * featuredCarouselRef.current.clientWidth,
                            behavior: 'smooth',
                          });
                        }
                      }}
                      aria-label={`Featured ${i + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        i === featuredIdx ? 'w-4 bg-purple-600' : 'w-1.5 bg-slate-300'
                      }`}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 6. Continue Reading */}
          {visibility.continueReading && continueList.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-purple-600" /> Continue Reading
                </h3>
                <button
                  type="button"
                  onClick={() => setSubView({ kind: 'all-continue' })}
                  className="text-xs font-bold text-purple-600 inline-flex items-center gap-0.5 hover:underline"
                >
                  See All <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
                {continueList.slice(0, 6).map((rec) => {
                  if (!rec.item) return null;
                  const item = rec.item;
                  const subLabel =
                    item.contentType === 'series' && rec.currentPartNumber
                      ? `Episode ${rec.currentPartNumber} of ${item.totalEpisodes || '?'}`
                      : item.contentType === 'novel' && rec.currentPartNumber
                        ? `Chapter ${rec.currentPartNumber} of ${item.totalChapters || '?'}`
                        : `${rec.percentage}% read`;
                  return (
                    <button
                      key={`${rec.contentType}:${rec.contentId}`}
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="min-w-[240px] max-w-[260px] p-2.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex items-center gap-3 text-left shrink-0 hover:border-purple-300 transition-colors"
                    >
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-purple-100 shrink-0">
                        <StoryCoverArt
                          id={item.id}
                          title={item.title}
                          coverImage={item.coverImage}
                          contentType={item.contentType}
                          categoryName={item.categoryName}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-black text-slate-900 truncate">{item.title}</p>
                        <p className="text-[10px] font-semibold text-slate-500 truncate">{subLabel}</p>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-purple-600 rounded-full"
                              style={{ width: `${rec.percentage}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-black text-slate-700">{rec.percentage}%</span>
                        </div>
                      </div>
                      <span className="w-8 h-8 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                        <Play className="w-3.5 h-3.5 ml-0.5" fill="currentColor" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 7. Trending Now */}
          {visibility.trending && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-rose-500" /> Trending Now
                </h3>
                <button
                  type="button"
                  onClick={() => setSubView({ kind: 'all-trending' })}
                  className="text-xs font-bold text-purple-600 inline-flex items-center gap-0.5 hover:underline"
                >
                  See All <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {trendingList.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  No published stories yet. {isAdmin ? 'Use CMS to publish your first story!' : 'Check back soon.'}
                </div>
              ) : (
                <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {trendingList.map((item) => (
                    <button
                      key={`${item.contentType}:${item.id}`}
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="w-[116px] h-[156px] rounded-2xl overflow-hidden relative shrink-0 bg-gradient-to-br from-slate-800 to-indigo-950 text-white shadow-sm group text-left"
                    >
                      <StoryCoverArt
                        id={item.id}
                        title={item.title}
                        coverImage={item.coverImage}
                        contentType={item.contentType}
                        categoryName={item.categoryName}
                        className="w-full h-full opacity-90 group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30 p-2 flex flex-col justify-between">
                        <p className="text-[11px] font-black leading-tight line-clamp-2 text-center drop-shadow">
                          {item.title}
                        </p>
                        <div className="flex items-center justify-center gap-1">
                          <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black">
                            {TYPE_LABEL[item.contentType]}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* SUBVIEWS: Type, Category, All Categories, Search, All Trending, All Continue */}
      {activeTab === 'explore' && subView.kind !== 'home' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSubView({ kind: 'home' })}
              className="text-xs font-black text-purple-600 hover:underline"
            >
              ← Back to Explore
            </button>
            <h3 className="text-sm font-black text-slate-900">
              {subView.kind === 'type'
                ? subView.title
                : subView.kind === 'category'
                  ? subView.category.name
                  : subView.kind === 'all-categories'
                    ? 'All Categories'
                    : subView.kind === 'all-trending'
                      ? 'Trending Now'
                      : subView.kind === 'all-continue'
                        ? 'Continue Reading'
                        : 'Search Results'}
            </h3>
          </div>

          {subView.kind === 'all-categories' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {categories.map((cat, idx) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSubView({ kind: 'category', category: cat })}
                  className={`p-4 rounded-2xl border text-left space-y-1.5 ${
                    CATEGORY_TINTS[idx % CATEGORY_TINTS.length]
                  }`}
                >
                  {renderCategoryIcon(cat.icon, 'w-6 h-6')}
                  <p className="text-sm font-black text-slate-900">{cat.name}</p>
                  <p className="text-[11px] text-slate-500 line-clamp-2">{cat.description}</p>
                  <p className="text-[10px] font-black text-purple-700">{cat.contentCount} items</p>
                </button>
              ))}
            </div>
          )}

          {subView.kind === 'all-trending' && (
            <ContentGrid items={trendingList} progressMap={progressMap} onSelect={setSelectedItem} />
          )}

          {subView.kind === 'all-continue' && (
            <ContentGrid
              items={continueList.map((c) => c.item).filter(Boolean) as StoryContentSummary[]}
              progressMap={progressMap}
              onSelect={setSelectedItem}
            />
          )}

          {(subView.kind === 'type' || subView.kind === 'category' || subView.kind === 'search') && (
            <>
              {browseLoading && browseItems.length === 0 ? (
                <div className="p-8 text-center text-xs font-bold text-slate-400">Loading stories...</div>
              ) : browseItems.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-dashed border-slate-200 text-center text-xs font-bold text-slate-500">
                  No stories found matching your selection.
                </div>
              ) : (
                <>
                  <ContentGrid items={browseItems} progressMap={progressMap} onSelect={setSelectedItem} />
                  {browseHasMore && (
                    <button
                      type="button"
                      disabled={browseLoading}
                      onClick={() => fetchSubViewItems(subView, browsePage + 1, true)}
                      className="w-full py-2.5 rounded-xl bg-purple-50 text-purple-700 text-xs font-black border border-purple-200"
                    >
                      {browseLoading ? 'Loading...' : 'Load More'}
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB: MY LIBRARY */}
      {activeTab === 'my-library' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <BookMarked className="w-4 h-4 text-purple-600" /> Bookmarked ({userLib?.bookmarks.length || 0})
            </h3>
            {!userLib || userLib.bookmarks.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No bookmarks yet. Tap the bookmark icon on any story, series, novel, or audio story.
              </p>
            ) : (
              <ContentGrid items={userLib.bookmarks} progressMap={progressMap} onSelect={setSelectedItem} />
            )}
          </div>
        </div>
      )}

      {/* TAB: DOWNLOADS */}
      {activeTab === 'downloads' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Download className="w-4 h-4 text-purple-600" /> Offline Downloads ({downloads.length})
            </h3>
            <span className="text-[11px] font-bold text-slate-500">
              {formatBytes(downloads.reduce((acc, d) => acc + (d.sizeBytes || 0), 0))} used
            </span>
          </div>

          {downloads.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No offline downloads yet. Open any story, series, novel, or audio story and tap Download.
            </p>
          ) : (
            <div className="space-y-2">
              {downloads.map((dl) => (
                <div
                  key={dl.key}
                  className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedItem(dl.item)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <p className="text-xs font-black text-slate-900 truncate">{dl.item.title}</p>
                    <p className="text-[10px] font-semibold text-slate-500">
                      {TYPE_LABEL[dl.contentType]} • {formatBytes(dl.sizeBytes)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDownloadedBundle(dl.contentType, dl.contentId);
                      loadDownloads();
                    }}
                    className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100"
                    title="Delete download"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: PROGRESS */}
      {activeTab === 'progress' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 text-center">
              <p className="text-lg font-black text-purple-600">{userLib?.continueReading.length || 0}</p>
              <p className="text-[10px] font-bold text-slate-500 uppercase">In Progress</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 text-center">
              <p className="text-lg font-black text-emerald-600">{userLib?.completed.length || 0}</p>
              <p className="text-[10px] font-bold text-slate-500 uppercase">Completed</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 text-center">
              <p className="text-lg font-black text-indigo-600">{userLib?.bookmarks.length || 0}</p>
              <p className="text-[10px] font-bold text-slate-500 uppercase">Saved</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Reading & Listening History
            </h3>
            {!userLib || userLib.history.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Start reading or listening to track your progress.</p>
            ) : (
              <ContentGrid
                items={userLib.history.map((h) => h.item).filter(Boolean) as StoryContentSummary[]}
                progressMap={progressMap}
                onSelect={setSelectedItem}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const ContentGrid: React.FC<{
  items: StoryContentSummary[];
  progressMap: Map<string, UserProgressRecord>;
  onSelect: (item: StoryContentSummary) => void;
}> = ({ items, progressMap, onSelect }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
    {items.map((item) => {
      const rec = progressMap.get(`${item.contentType}:${item.id}`);
      const pct = rec?.completed ? 100 : rec?.percentage || 0;
      return (
        <button
          key={`${item.contentType}:${item.id}`}
          type="button"
          onClick={() => onSelect(item)}
          className="p-2.5 rounded-2xl bg-white border border-slate-200 hover:border-purple-300 flex items-center gap-3 text-left shadow-2xs transition-all"
        >
          <div className="w-16 h-16 rounded-xl overflow-hidden bg-purple-100 shrink-0">
            <StoryCoverArt
              id={item.id}
              title={item.title}
              coverImage={item.coverImage}
              contentType={item.contentType}
              categoryName={item.categoryName}
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[9px] font-black uppercase">
                {TYPE_LABEL[item.contentType]}
              </span>
              <span className="text-[10px] font-bold text-slate-400 truncate">{item.categoryName}</span>
            </div>
            <p className="text-xs font-black text-slate-900 truncate">{item.title}</p>
            <p className="text-[10px] text-slate-500 truncate">
              {item.author} • {item.readingDurationMin} min • {item.difficulty}
            </p>
            {pct > 0 && (
              <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-purple-600 rounded-full" style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
        </button>
      );
    })}
  </div>
);
