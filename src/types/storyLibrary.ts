export type StoryContentType = 'short_story' | 'series' | 'novel' | 'audio_story';
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface StoryWordMeaning {
  word: string;
  meaning: string;
}

export interface StoryCategory {
  id: string;
  name: string;
  slug: string;
  icon: string;
  coverImage: string;
  description: string;
  displayOrder: number;
  isActive: boolean;
  contentCount: number;
}

export interface StoryContentSummary {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string;
  bannerImage?: string;
  contentType: StoryContentType;
  categoryId: string;
  categoryName: string;
  tags: string[];
  author: string;
  narrator?: string;
  difficulty: DifficultyLevel;
  readingDurationMin: number;
  durationSec?: number;
  totalEpisodes?: number;
  totalChapters?: number;
  unlockMode?: 'all' | 'sequential';
  published: boolean;
  featured: boolean;
  trending: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ShortStoryDetail extends StoryContentSummary {
  content: string;
  hindiSummary: string;
  words: StoryWordMeaning[];
  audioUrl?: string;
}

export interface SeriesEpisode {
  id: string;
  seriesId: string;
  episodeNumber: number;
  title: string;
  thumbnail: string;
  description: string;
  content: string;
  hindiSummary: string;
  words: StoryWordMeaning[];
  audioUrl?: string;
  durationSec: number;
  published: boolean;
  releaseDate?: string;
}

export interface NovelChapter {
  id: string;
  novelId: string;
  chapterNumber: number;
  title: string;
  description: string;
  content: string;
  hindiSummary: string;
  words: StoryWordMeaning[];
  audioUrl?: string;
  durationSec: number;
  published: boolean;
}

export interface TranscriptSegment {
  startSec: number;
  endSec: number;
  text: string;
}

export interface AudioStoryDetail extends StoryContentSummary {
  audioUrl: string;
  transcriptText: string;
  transcriptSegments: TranscriptSegment[];
  words: StoryWordMeaning[];
}

export interface UserProgressRecord {
  uid?: string;
  contentId: string;
  contentType: StoryContentType;
  currentPartId?: string;
  currentPartNumber?: number;
  position?: number;
  listeningPositionSec?: number;
  durationSec?: number;
  playbackRate?: number;
  percentage: number;
  completed: boolean;
  completedParts?: string[];
  lastAccessedAtMs: number;
  item?: StoryContentSummary;
}

export interface HomepageSectionVisibility {
  hero: boolean;
  contentTypes: boolean;
  categories: boolean;
  featured: boolean;
  continueReading: boolean;
  trending: boolean;
}

export interface HomepageConfig {
  featuredItems: { contentId: string; contentType: StoryContentType; order: number }[];
  trendingItems: { contentId: string; contentType: StoryContentType; order: number }[];
  popularCategoryIds: string[];
  sectionVisibility: HomepageSectionVisibility;
}

export interface HomepageData {
  categories: StoryCategory[];
  featured: StoryContentSummary[];
  trending: StoryContentSummary[];
  typeCounts: Record<StoryContentType, number>;
  sectionVisibility: HomepageSectionVisibility;
}

export interface UserLibraryData {
  bookmarks: StoryContentSummary[];
  bookmarkKeys: string[];
  continueReading: UserProgressRecord[];
  completed: UserProgressRecord[];
  history: UserProgressRecord[];
}

export interface DownloadedBundle {
  key: string; // `${contentType}:${contentId}`
  contentType: StoryContentType;
  contentId: string;
  item: StoryContentSummary & Partial<ShortStoryDetail> & Partial<AudioStoryDetail>;
  parts: (SeriesEpisode | NovelChapter)[];
  audioBlob?: Blob | null;
  sizeBytes: number;
  downloadedAtMs: number;
}
