import { requestLexiApi } from './serverApi';
import type {
  AudioStoryDetail,
  DownloadedBundle,
  HomepageConfig,
  HomepageData,
  NovelChapter,
  SeriesEpisode,
  ShortStoryDetail,
  StoryCategory,
  StoryContentSummary,
  StoryContentType,
  UserLibraryData,
  UserProgressRecord,
} from '../types/storyLibrary';

const callStoryApi = <T>(action: string, payload: Record<string, unknown> = {}, signal?: AbortSignal) =>
  requestLexiApi<T>('storyLibrary', { action, ...payload }, signal ? { signal } : undefined);

export const storyLibraryApi = {
  // Public
  getHomepage: (signal?: AbortSignal) => callStoryApi<HomepageData>('getHomepage', {}, signal),
  getCategories: (includeInactive = false) =>
    callStoryApi<{ categories: StoryCategory[] }>('getCategories', { includeInactive }),
  getContentByType: (params: {
    contentType: StoryContentType;
    categoryId?: string;
    difficulty?: string;
    sort?: 'newest' | 'popular';
    page?: number;
    limit?: number;
  }) => callStoryApi<{ items: StoryContentSummary[]; total: number; page: number; hasMore: boolean }>('getContentByType', params),
  getByCategory: (params: { categoryId: string; contentType?: StoryContentType; page?: number; limit?: number }) =>
    callStoryApi<{ items: StoryContentSummary[]; total: number; page: number; hasMore: boolean }>('getByCategory', params),
  getStoryDetails: (id: string) => callStoryApi<{ story: ShortStoryDetail }>('getStoryDetails', { id }),
  getSeriesDetails: (id: string) => callStoryApi<{ series: StoryContentSummary }>('getSeriesDetails', { id }),
  getSeriesEpisodes: (seriesId: string, includeUnpublished = false) =>
    callStoryApi<{ episodes: SeriesEpisode[] }>('getSeriesEpisodes', { seriesId, includeUnpublished }),
  getNovelDetails: (id: string) => callStoryApi<{ novel: StoryContentSummary }>('getNovelDetails', { id }),
  getNovelChapters: (novelId: string, includeUnpublished = false) =>
    callStoryApi<{ chapters: NovelChapter[] }>('getNovelChapters', { novelId, includeUnpublished }),
  getAudioStoryDetails: (id: string) =>
    callStoryApi<{ audioStory: AudioStoryDetail }>('getAudioStoryDetails', { id }),
  searchStories: (params: {
    query?: string;
    contentType?: StoryContentType | '';
    difficulty?: string;
    categoryId?: string;
    maxDurationMin?: number;
    sort?: 'newest' | 'popular';
    page?: number;
    limit?: number;
  }) => callStoryApi<{ items: StoryContentSummary[]; total: number; page: number; hasMore: boolean }>('searchStories', params),

  // User
  getUserLibrary: () => callStoryApi<UserLibraryData>('getUserLibrary'),
  toggleBookmark: (contentId: string, contentType: StoryContentType) =>
    callStoryApi<{ bookmarked: boolean; contentId: string; contentType: StoryContentType }>('toggleBookmark', {
      contentId,
      contentType,
    }),
  saveReadingProgress: (payload: {
    contentId: string;
    contentType: StoryContentType;
    currentPartId?: string;
    currentPartNumber?: number;
    position?: number;
    percentage: number;
    completed?: boolean;
    partCompleted?: boolean;
  }) => callStoryApi<{ progress: UserProgressRecord }>('saveReadingProgress', payload),
  saveListeningProgress: (payload: {
    contentId: string;
    contentType: StoryContentType;
    currentPartId?: string;
    listeningPositionSec: number;
    durationSec: number;
    playbackRate?: number;
    completed?: boolean;
  }) => callStoryApi<{ progress: UserProgressRecord }>('saveListeningProgress', payload),
  getDownloadPayload: (contentId: string, contentType: StoryContentType) =>
    callStoryApi<{ bundle: Omit<DownloadedBundle, 'key' | 'sizeBytes' | 'downloadedAtMs' | 'audioBlob'> }>(
      'getDownloadPayload',
      { contentId, contentType }
    ),

  // Admin
  adminListAll: () =>
    callStoryApi<{
      categories: StoryCategory[];
      stories: ShortStoryDetail[];
      series: StoryContentSummary[];
      novels: StoryContentSummary[];
      audioStories: AudioStoryDetail[];
      homepageConfig: HomepageConfig;
    }>('adminListAll'),
  adminSaveCategory: (payload: Partial<StoryCategory>) =>
    callStoryApi<{ category: StoryCategory }>('adminSaveCategory', payload),
  adminDeleteCategory: (id: string) => callStoryApi<{ deleted: string }>('adminDeleteCategory', { id }),
  adminSaveStory: (payload: Partial<ShortStoryDetail>) =>
    callStoryApi<{ story: ShortStoryDetail }>('adminSaveStory', payload),
  adminDeleteStory: (id: string) => callStoryApi<{ deleted: string }>('adminDeleteStory', { id }),
  adminSaveSeries: (payload: Partial<StoryContentSummary>) =>
    callStoryApi<{ series: StoryContentSummary }>('adminSaveSeries', payload),
  adminDeleteSeries: (id: string) => callStoryApi<{ deleted: string }>('adminDeleteSeries', { id }),
  adminSaveEpisode: (payload: Partial<SeriesEpisode>) =>
    callStoryApi<{ episode: SeriesEpisode }>('adminSaveEpisode', payload),
  adminDeleteEpisode: (id: string, seriesId: string) =>
    callStoryApi<{ deleted: string }>('adminDeleteEpisode', { id, seriesId }),
  adminSaveNovel: (payload: Partial<StoryContentSummary>) =>
    callStoryApi<{ novel: StoryContentSummary }>('adminSaveNovel', payload),
  adminDeleteNovel: (id: string) => callStoryApi<{ deleted: string }>('adminDeleteNovel', { id }),
  adminSaveChapter: (payload: Partial<NovelChapter>) =>
    callStoryApi<{ chapter: NovelChapter }>('adminSaveChapter', payload),
  adminDeleteChapter: (id: string, novelId: string) =>
    callStoryApi<{ deleted: string }>('adminDeleteChapter', { id, novelId }),
  adminSaveAudioStory: (payload: Partial<AudioStoryDetail>) =>
    callStoryApi<{ audioStory: AudioStoryDetail }>('adminSaveAudioStory', payload),
  adminDeleteAudioStory: (id: string) => callStoryApi<{ deleted: string }>('adminDeleteAudioStory', { id }),
  adminSaveHomepageConfig: (payload: HomepageConfig) =>
    callStoryApi<{ homepageConfig: HomepageConfig }>('adminSaveHomepageConfig', payload as unknown as Record<string, unknown>),
};
