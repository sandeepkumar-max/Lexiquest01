import React, { useCallback, useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Headphones,
  Layers,
  LayoutGrid,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { compressDataUrlToWebP } from '../../lib/imageUtils';
import { storyLibraryApi } from '../../lib/storyLibraryApi';
import type {
  AudioStoryDetail,
  DifficultyLevel,
  HomepageConfig,
  NovelChapter,
  SeriesEpisode,
  ShortStoryDetail,
  StoryCategory,
  StoryContentSummary,
} from '../../types/storyLibrary';

interface AdminStoryLibraryModalProps {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

type CmsTab = 'categories' | 'stories' | 'series' | 'novels' | 'audio' | 'homepage';

function parseWordsText(text: string) {
  return text
    .split('\n')
    .map((line) => {
      const idx = line.indexOf(':');
      if (idx === -1) return null;
      return { word: line.slice(0, idx).trim(), meaning: line.slice(idx + 1).trim() };
    })
    .filter((w): w is { word: string; meaning: string } => Boolean(w && w.word && w.meaning));
}

function formatWordsText(words?: { word: string; meaning: string }[]) {
  if (!Array.isArray(words) || words.length === 0) return '';
  return words.map((w) => `${w.word}: ${w.meaning}`).join('\n');
}

export const AdminStoryLibraryModal: React.FC<AdminStoryLibraryModalProps> = ({ open, onClose, onSaved }) => {
  const [tab, setTab] = useState<CmsTab>('stories');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [categories, setCategories] = useState<StoryCategory[]>([]);
  const [stories, setStories] = useState<ShortStoryDetail[]>([]);
  const [seriesList, setSeriesList] = useState<StoryContentSummary[]>([]);
  const [novels, setNovels] = useState<StoryContentSummary[]>([]);
  const [audioStories, setAudioStories] = useState<AudioStoryDetail[]>([]);
  const [homepageConfig, setHomepageConfig] = useState<HomepageConfig>({
    featuredItems: [],
    trendingItems: [],
    popularCategoryIds: [],
    sectionVisibility: {
      hero: true,
      contentTypes: true,
      categories: true,
      featured: true,
      continueReading: true,
      trending: true,
    },
  });

  // Category Form
  const [catForm, setCatForm] = useState<Partial<StoryCategory>>({
    name: '',
    icon: 'book-open',
    description: '',
    coverImage: '',
    displayOrder: 11,
    isActive: true,
  });

  // Short Story Form
  const [storyForm, setStoryForm] = useState<Partial<ShortStoryDetail> & { wordsText: string; tagsText: string }>({
    title: '',
    description: '',
    coverImage: '',
    categoryId: 'cat_motivation',
    categoryName: 'Motivation',
    author: 'LexiQuest Editorial',
    difficulty: 'beginner',
    content: '',
    hindiSummary: '',
    wordsText: '',
    tagsText: '',
    published: true,
    featured: false,
    trending: false,
  });

  // Series & Episode Form
  const [seriesForm, setSeriesForm] = useState<Partial<StoryContentSummary> & { tagsText: string }>({
    title: '',
    description: '',
    coverImage: '',
    bannerImage: '',
    categoryId: 'cat_motivation',
    categoryName: 'Motivation',
    author: 'LexiQuest Editorial',
    difficulty: 'beginner',
    unlockMode: 'all',
    tagsText: '',
    published: true,
    featured: false,
    trending: false,
  });
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>('');
  const [episodes, setEpisodes] = useState<SeriesEpisode[]>([]);
  const [episodeForm, setEpisodeForm] = useState<Partial<SeriesEpisode> & { wordsText: string }>({
    episodeNumber: 1,
    title: '',
    description: '',
    thumbnail: '',
    content: '',
    hindiSummary: '',
    audioUrl: '',
    wordsText: '',
    published: true,
  });

  // Novel & Chapter Form
  const [novelForm, setNovelForm] = useState<Partial<StoryContentSummary> & { tagsText: string }>({
    title: '',
    description: '',
    coverImage: '',
    categoryId: 'cat_life_lessons',
    categoryName: 'Life Lessons',
    author: 'LexiQuest Editorial',
    difficulty: 'intermediate',
    tagsText: '',
    published: true,
    featured: false,
    trending: false,
  });
  const [selectedNovelId, setSelectedNovelId] = useState<string>('');
  const [chapters, setChapters] = useState<NovelChapter[]>([]);
  const [chapterForm, setChapterForm] = useState<Partial<NovelChapter> & { wordsText: string }>({
    chapterNumber: 1,
    title: '',
    description: '',
    content: '',
    hindiSummary: '',
    audioUrl: '',
    wordsText: '',
    published: true,
  });

  // Audio Story Form
  const [audioForm, setAudioForm] = useState<Partial<AudioStoryDetail> & { wordsText: string; tagsText: string }>({
    title: '',
    description: '',
    coverImage: '',
    categoryId: 'cat_motivation',
    categoryName: 'Motivation',
    author: 'LexiQuest Editorial',
    narrator: 'LexiVoice',
    difficulty: 'beginner',
    durationSec: 180,
    audioUrl: '',
    transcriptText: '',
    wordsText: '',
    tagsText: '',
    published: true,
    featured: false,
    trending: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await storyLibraryApi.adminListAll();
      setCategories(res.categories || []);
      setStories(res.stories || []);
      setSeriesList(res.series || []);
      setNovels(res.novels || []);
      setAudioStories(res.audioStories || []);
      if (res.homepageConfig) setHomepageConfig(res.homepageConfig);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to load CMS data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) loadData();
  }, [open, loadData]);

  useEffect(() => {
    if (!selectedSeriesId) {
      setEpisodes([]);
      return;
    }
    storyLibraryApi.getSeriesEpisodes(selectedSeriesId, true).then((r) => setEpisodes(r.episodes || [])).catch(() => {});
  }, [selectedSeriesId]);

  useEffect(() => {
    if (!selectedNovelId) {
      setChapters([]);
      return;
    }
    storyLibraryApi.getNovelChapters(selectedNovelId, true).then((r) => setChapters(r.chapters || [])).catch(() => {});
  }, [selectedNovelId]);

  if (!open) return null;

  const pickImage = (onPicked: (webpUrl: string) => void) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === 'string') {
          const compressed = await compressDataUrlToWebP(reader.result, 700, 700, 0.8);
          onPicked(compressed);
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const notify = (msg: string) => {
    setMessage(msg);
    onSaved?.();
    window.setTimeout(() => setMessage(null), 2500);
  };

  const catNameById = (id?: string) => categories.find((c) => c.id === id)?.name || 'Motivation';

  return (
    <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden text-left">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-purple-700 to-indigo-700 text-white">
          <div>
            <h2 className="text-base sm:text-lg font-black">Story Library Admin CMS</h2>
            <p className="text-[11px] text-purple-100">Manage Categories, Stories, Series, Novels, Audio & Homepage</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 py-2.5 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-slate-50">
          {[
            { id: 'stories' as const, label: 'Short Stories', icon: BookOpen },
            { id: 'series' as const, label: 'Story Series', icon: Layers },
            { id: 'novels' as const, label: 'Novels', icon: BookMarked },
            { id: 'audio' as const, label: 'Audio Stories', icon: Headphones },
            { id: 'categories' as const, label: 'Categories', icon: LayoutGrid },
            { id: 'homepage' as const, label: 'Homepage', icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black shrink-0 transition-colors ${
                  tab === t.id ? 'bg-purple-600 text-white' : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {message && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
            {message}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {loading && <p className="text-xs font-bold text-slate-400">Loading...</p>}

          {/* CATEGORIES TAB */}
          {tab === 'categories' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h3 className="text-xs font-black uppercase text-slate-600">
                  {catForm.id ? 'Edit Category' : 'Add Category'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Category Name"
                    value={catForm.name || ''}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                  <select
                    value={catForm.icon || 'book-open'}
                    onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  >
                    {['flag', 'users', 'sprout', 'flask', 'search', 'heart', 'compass', 'sun', 'sparkles', 'graduation-cap', 'book-open'].map(
                      (ic) => (
                        <option key={ic} value={ic}>{ic}</option>
                      )
                    )}
                  </select>
                </div>
                <input
                  placeholder="Description"
                  value={catForm.description || ''}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="Order"
                    value={catForm.displayOrder ?? 1}
                    onChange={(e) => setCatForm({ ...catForm, displayOrder: Number(e.target.value) })}
                    className="w-24 p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  <label className="flex items-center gap-1.5 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={catForm.isActive !== false}
                      onChange={(e) => setCatForm({ ...catForm, isActive: e.target.checked })}
                    />
                    Active
                  </label>
                  <button
                    type="button"
                    onClick={() => pickImage((url) => setCatForm({ ...catForm, coverImage: url }))}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  >
                    Cover Image
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await storyLibraryApi.adminSaveCategory(catForm);
                        setCatForm({ name: '', icon: 'book-open', description: '', coverImage: '', displayOrder: 11, isActive: true });
                        await loadData();
                        notify('Category saved!');
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-black"
                  >
                    Save Category
                  </button>
                  {catForm.id && (
                    <button
                      type="button"
                      onClick={() => setCatForm({ name: '', icon: 'book-open', description: '', coverImage: '', displayOrder: 11, isActive: true })}
                      className="px-3 py-2 rounded-xl bg-slate-200 text-xs font-bold"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {categories.map((c) => (
                  <div key={c.id} className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black text-slate-900">
                        {c.displayOrder}. {c.name} {!c.isActive && <span className="text-rose-500">(Disabled)</span>}
                      </p>
                      <p className="text-[11px] text-slate-500">{c.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCatForm(c)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await storyLibraryApi.adminDeleteCategory(c.id);
                          await loadData();
                          notify('Category deleted.');
                        }}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SHORT STORIES TAB */}
          {tab === 'stories' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h3 className="text-xs font-black uppercase text-slate-600">
                  {storyForm.id ? 'Edit Short Story' : 'Create Short Story'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Title"
                    value={storyForm.title || ''}
                    onChange={(e) => setStoryForm({ ...storyForm, title: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                  <input
                    placeholder="Author"
                    value={storyForm.author || ''}
                    onChange={(e) => setStoryForm({ ...storyForm, author: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  <select
                    value={storyForm.categoryId || 'cat_motivation'}
                    onChange={(e) =>
                      setStoryForm({ ...storyForm, categoryId: e.target.value, categoryName: catNameById(e.target.value) })
                    }
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <select
                    value={storyForm.difficulty || 'beginner'}
                    onChange={(e) => setStoryForm({ ...storyForm, difficulty: e.target.value as DifficultyLevel })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
                <input
                  placeholder="Short Description"
                  value={storyForm.description || ''}
                  onChange={(e) => setStoryForm({ ...storyForm, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                />
                <div className="flex gap-2">
                  <input
                    placeholder="Cover Image URL (or pick file)"
                    value={storyForm.coverImage?.startsWith('data:') ? '' : storyForm.coverImage || ''}
                    onChange={(e) => setStoryForm({ ...storyForm, coverImage: e.target.value })}
                    className="flex-1 p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => pickImage((url) => setStoryForm({ ...storyForm, coverImage: url }))}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  >
                    Upload Cover
                  </button>
                </div>
                <textarea
                  placeholder="Story Content (English)"
                  value={storyForm.content || ''}
                  onChange={(e) => setStoryForm({ ...storyForm, content: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs h-28"
                />
                <textarea
                  placeholder="Hindi Summary (optional)"
                  value={storyForm.hindiSummary || ''}
                  onChange={(e) => setStoryForm({ ...storyForm, hindiSummary: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs h-16"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <textarea
                    placeholder={"Vocabulary (1 per line):\nword: meaning"}
                    value={storyForm.wordsText}
                    onChange={(e) => setStoryForm({ ...storyForm, wordsText: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs h-16 font-mono"
                  />
                  <input
                    placeholder="Tags (comma separated)"
                    value={storyForm.tagsText}
                    onChange={(e) => setStoryForm({ ...storyForm, tagsText: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={storyForm.published !== false} onChange={(e) => setStoryForm({ ...storyForm, published: e.target.checked })} /> Published
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={Boolean(storyForm.featured)} onChange={(e) => setStoryForm({ ...storyForm, featured: e.target.checked })} /> Featured
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={Boolean(storyForm.trending)} onChange={(e) => setStoryForm({ ...storyForm, trending: e.target.checked })} /> Trending
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await storyLibraryApi.adminSaveStory({
                          ...storyForm,
                          words: parseWordsText(storyForm.wordsText),
                          tags: storyForm.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
                        });
                        setStoryForm({
                          title: '', description: '', coverImage: '', categoryId: 'cat_motivation', categoryName: 'Motivation',
                          author: 'LexiQuest Editorial', difficulty: 'beginner', content: '', hindiSummary: '',
                          wordsText: '', tagsText: '', published: true, featured: false, trending: false,
                        });
                        await loadData();
                        notify('Short Story saved!');
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-black"
                  >
                    Save Story
                  </button>
                  {storyForm.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setStoryForm({
                          title: '', description: '', coverImage: '', categoryId: 'cat_motivation', categoryName: 'Motivation',
                          author: 'LexiQuest Editorial', difficulty: 'beginner', content: '', hindiSummary: '',
                          wordsText: '', tagsText: '', published: true, featured: false, trending: false,
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-slate-200 text-xs font-bold"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {stories.map((s) => (
                  <div key={s.id} className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">
                        {s.title} {!s.published && <span className="text-amber-600">(Draft)</span>}
                      </p>
                      <p className="text-[11px] text-slate-500">{s.categoryName} • {s.difficulty}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setStoryForm({
                            ...s,
                            wordsText: formatWordsText(s.words),
                            tagsText: (s.tags || []).join(', '),
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await storyLibraryApi.adminDeleteStory(s.id);
                          await loadData();
                          notify('Story deleted.');
                        }}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SERIES & EPISODES TAB */}
          {tab === 'series' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h3 className="text-xs font-black uppercase text-slate-600">
                  {seriesForm.id ? 'Edit Series' : 'Create Story Series'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Series Title"
                    value={seriesForm.title || ''}
                    onChange={(e) => setSeriesForm({ ...seriesForm, title: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                  <select
                    value={seriesForm.categoryId || 'cat_motivation'}
                    onChange={(e) => setSeriesForm({ ...seriesForm, categoryId: e.target.value, categoryName: catNameById(e.target.value) })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  >
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <textarea
                  placeholder="Series Description"
                  value={seriesForm.description || ''}
                  onChange={(e) => setSeriesForm({ ...seriesForm, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs h-16"
                />
                <div className="flex flex-wrap gap-2 items-center">
                  <button
                    type="button"
                    onClick={() => pickImage((url) => setSeriesForm({ ...seriesForm, coverImage: url, bannerImage: url }))}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  >
                    Upload Banner
                  </button>
                  <select
                    value={seriesForm.unlockMode || 'all'}
                    onChange={(e) => setSeriesForm({ ...seriesForm, unlockMode: e.target.value as 'all' | 'sequential' })}
                    className="p-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                  >
                    <option value="all">All Episodes Unlocked</option>
                    <option value="sequential">Sequential Unlock</option>
                  </select>
                  <label className="flex items-center gap-1 text-xs font-bold">
                    <input type="checkbox" checked={seriesForm.published !== false} onChange={(e) => setSeriesForm({ ...seriesForm, published: e.target.checked })} /> Published
                  </label>
                  <label className="flex items-center gap-1 text-xs font-bold">
                    <input type="checkbox" checked={Boolean(seriesForm.featured)} onChange={(e) => setSeriesForm({ ...seriesForm, featured: e.target.checked })} /> Featured
                  </label>
                  <label className="flex items-center gap-1 text-xs font-bold">
                    <input type="checkbox" checked={Boolean(seriesForm.trending)} onChange={(e) => setSeriesForm({ ...seriesForm, trending: e.target.checked })} /> Trending
                  </label>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      const res = await storyLibraryApi.adminSaveSeries({
                        ...seriesForm,
                        tags: seriesForm.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
                      });
                      setSelectedSeriesId(res.series.id);
                      setSeriesForm({
                        title: '', description: '', coverImage: '', bannerImage: '', categoryId: 'cat_motivation', categoryName: 'Motivation',
                        author: 'LexiQuest Editorial', difficulty: 'beginner', unlockMode: 'all', tagsText: '', published: true, featured: false, trending: false,
                      });
                      await loadData();
                      notify('Series saved!');
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-black"
                >
                  Save Series
                </button>
              </div>

              {/* Series Selector & Episode Manager */}
              <div className="space-y-2">
                {seriesList.map((ser) => (
                  <div key={ser.id} className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black text-slate-900">{ser.title} ({ser.totalEpisodes || 0} eps)</p>
                      <p className="text-[11px] text-slate-500">{ser.categoryName}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedSeriesId(ser.id)}
                        className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 text-xs font-bold"
                      >
                        Episodes
                      </button>
                      <button
                        type="button"
                        onClick={() => setSeriesForm({ ...ser, tagsText: (ser.tags || []).join(', ') })}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await storyLibraryApi.adminDeleteSeries(ser.id);
                          await loadData();
                          notify('Series deleted.');
                        }}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {selectedSeriesId && (
                <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-200 space-y-2.5">
                  <h4 className="text-xs font-black text-purple-900 flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Manage Episodes ({episodes.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="number"
                      placeholder="Ep #"
                      value={episodeForm.episodeNumber ?? 1}
                      onChange={(e) => setEpisodeForm({ ...episodeForm, episodeNumber: Number(e.target.value) })}
                      className="p-2 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                    <input
                      placeholder="Episode Title"
                      value={episodeForm.title || ''}
                      onChange={(e) => setEpisodeForm({ ...episodeForm, title: e.target.value })}
                      className="sm:col-span-2 p-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      placeholder="Episode Thumbnail URL (or upload)"
                      value={episodeForm.thumbnail?.startsWith('data:') ? '' : episodeForm.thumbnail || ''}
                      onChange={(e) => setEpisodeForm({ ...episodeForm, thumbnail: e.target.value })}
                      className="flex-1 p-2 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => pickImage((url) => setEpisodeForm({ ...episodeForm, thumbnail: url }))}
                      className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                    >
                      Thumbnail
                    </button>
                  </div>
                  <textarea
                    placeholder="Episode Content"
                    value={episodeForm.content || ''}
                    onChange={(e) => setEpisodeForm({ ...episodeForm, content: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs h-24"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await storyLibraryApi.adminSaveEpisode({
                          ...episodeForm,
                          seriesId: selectedSeriesId,
                          words: parseWordsText(episodeForm.wordsText),
                        });
                        setEpisodeForm({
                          episodeNumber: episodes.length + 2, title: '', description: '', thumbnail: '',
                          content: '', hindiSummary: '', audioUrl: '', wordsText: '', published: true,
                        });
                        const r = await storyLibraryApi.getSeriesEpisodes(selectedSeriesId, true);
                        setEpisodes(r.episodes || []);
                        await loadData();
                        notify('Episode saved!');
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-black"
                  >
                    Save Episode
                  </button>

                  <div className="space-y-1.5 pt-2">
                    {episodes.map((ep) => (
                      <div key={ep.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs">
                        <span className="font-bold">Ep {ep.episodeNumber}: {ep.title}</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEpisodeForm({ ...ep, wordsText: formatWordsText(ep.words) })}
                            className="text-indigo-600 font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await storyLibraryApi.adminDeleteEpisode(ep.id, selectedSeriesId);
                              const r = await storyLibraryApi.getSeriesEpisodes(selectedSeriesId, true);
                              setEpisodes(r.episodes || []);
                            }}
                            className="text-rose-600 font-bold"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* NOVELS & CHAPTERS TAB */}
          {tab === 'novels' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h3 className="text-xs font-black uppercase text-slate-600">
                  {novelForm.id ? 'Edit Novel' : 'Create Novel'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Novel Title"
                    value={novelForm.title || ''}
                    onChange={(e) => setNovelForm({ ...novelForm, title: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                  <input
                    placeholder="Author"
                    value={novelForm.author || ''}
                    onChange={(e) => setNovelForm({ ...novelForm, author: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                <textarea
                  placeholder="Novel Description"
                  value={novelForm.description || ''}
                  onChange={(e) => setNovelForm({ ...novelForm, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs h-16"
                />
                <div className="flex flex-wrap gap-2 items-center">
                  <button
                    type="button"
                    onClick={() => pickImage((url) => setNovelForm({ ...novelForm, coverImage: url }))}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  >
                    Upload Cover
                  </button>
                  <label className="flex items-center gap-1 text-xs font-bold">
                    <input type="checkbox" checked={novelForm.published !== false} onChange={(e) => setNovelForm({ ...novelForm, published: e.target.checked })} /> Published
                  </label>
                  <label className="flex items-center gap-1 text-xs font-bold">
                    <input type="checkbox" checked={Boolean(novelForm.trending)} onChange={(e) => setNovelForm({ ...novelForm, trending: e.target.checked })} /> Trending
                  </label>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      const res = await storyLibraryApi.adminSaveNovel({
                        ...novelForm,
                        tags: novelForm.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
                      });
                      setSelectedNovelId(res.novel.id);
                      setNovelForm({
                        title: '', description: '', coverImage: '', categoryId: 'cat_life_lessons', categoryName: 'Life Lessons',
                        author: 'LexiQuest Editorial', difficulty: 'intermediate', tagsText: '', published: true, featured: false, trending: false,
                      });
                      await loadData();
                      notify('Novel saved!');
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-black"
                >
                  Save Novel
                </button>
              </div>

              <div className="space-y-2">
                {novels.map((nov) => (
                  <div key={nov.id} className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black text-slate-900">{nov.title} ({nov.totalChapters || 0} ch)</p>
                      <p className="text-[11px] text-slate-500">{nov.author}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedNovelId(nov.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold"
                      >
                        Chapters
                      </button>
                      <button
                        type="button"
                        onClick={() => setNovelForm({ ...nov, tagsText: (nov.tags || []).join(', ') })}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await storyLibraryApi.adminDeleteNovel(nov.id);
                          await loadData();
                          notify('Novel deleted.');
                        }}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {selectedNovelId && (
                <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-2.5">
                  <h4 className="text-xs font-black text-emerald-900">Manage Chapters ({chapters.length})</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="number"
                      placeholder="Ch #"
                      value={chapterForm.chapterNumber ?? 1}
                      onChange={(e) => setChapterForm({ ...chapterForm, chapterNumber: Number(e.target.value) })}
                      className="p-2 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                    <input
                      placeholder="Chapter Title"
                      value={chapterForm.title || ''}
                      onChange={(e) => setChapterForm({ ...chapterForm, title: e.target.value })}
                      className="sm:col-span-2 p-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                    />
                  </div>
                  <textarea
                    placeholder="Chapter Content"
                    value={chapterForm.content || ''}
                    onChange={(e) => setChapterForm({ ...chapterForm, content: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs h-24"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await storyLibraryApi.adminSaveChapter({
                          ...chapterForm,
                          novelId: selectedNovelId,
                          words: parseWordsText(chapterForm.wordsText),
                        });
                        setChapterForm({
                          chapterNumber: chapters.length + 2, title: '', description: '', content: '',
                          hindiSummary: '', audioUrl: '', wordsText: '', published: true,
                        });
                        const r = await storyLibraryApi.getNovelChapters(selectedNovelId, true);
                        setChapters(r.chapters || []);
                        await loadData();
                        notify('Chapter saved!');
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black"
                  >
                    Save Chapter
                  </button>

                  <div className="space-y-1.5 pt-2">
                    {chapters.map((ch) => (
                      <div key={ch.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs">
                        <span className="font-bold">Ch {ch.chapterNumber}: {ch.title}</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setChapterForm({ ...ch, wordsText: formatWordsText(ch.words) })}
                            className="text-indigo-600 font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await storyLibraryApi.adminDeleteChapter(ch.id, selectedNovelId);
                              const r = await storyLibraryApi.getNovelChapters(selectedNovelId, true);
                              setChapters(r.chapters || []);
                            }}
                            className="text-rose-600 font-bold"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* AUDIO STORIES TAB */}
          {tab === 'audio' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <h3 className="text-xs font-black uppercase text-slate-600">
                  {audioForm.id ? 'Edit Audio Story' : 'Create Audio Story'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Title"
                    value={audioForm.title || ''}
                    onChange={(e) => setAudioForm({ ...audioForm, title: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  />
                  <input
                    placeholder="Narrator"
                    value={audioForm.narrator || ''}
                    onChange={(e) => setAudioForm({ ...audioForm, narrator: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="url"
                    placeholder="Audio MP3/M4A URL (https://...)"
                    value={audioForm.audioUrl || ''}
                    onChange={(e) => setAudioForm({ ...audioForm, audioUrl: e.target.value })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Duration (seconds)"
                    value={audioForm.durationSec ?? 180}
                    onChange={(e) => setAudioForm({ ...audioForm, durationSec: Number(e.target.value) })}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
                <textarea
                  placeholder="Transcript Text (used for sync & TTS fallback)"
                  value={audioForm.transcriptText || ''}
                  onChange={(e) => setAudioForm({ ...audioForm, transcriptText: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs h-24"
                />
                <div className="flex flex-wrap gap-3 items-center text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => pickImage((url) => setAudioForm({ ...audioForm, coverImage: url }))}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  >
                    Upload Cover
                  </button>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={audioForm.published !== false} onChange={(e) => setAudioForm({ ...audioForm, published: e.target.checked })} /> Published
                  </label>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={Boolean(audioForm.trending)} onChange={(e) => setAudioForm({ ...audioForm, trending: e.target.checked })} /> Trending
                  </label>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await storyLibraryApi.adminSaveAudioStory({
                        ...audioForm,
                        words: parseWordsText(audioForm.wordsText),
                        tags: audioForm.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
                      });
                      setAudioForm({
                        title: '', description: '', coverImage: '', categoryId: 'cat_motivation', categoryName: 'Motivation',
                        author: 'LexiQuest Editorial', narrator: 'LexiVoice', difficulty: 'beginner', durationSec: 180,
                        audioUrl: '', transcriptText: '', wordsText: '', tagsText: '', published: true, featured: false, trending: false,
                      });
                      await loadData();
                      notify('Audio Story saved!');
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-black"
                >
                  Save Audio Story
                </button>
              </div>

              <div className="space-y-2">
                {audioStories.map((a) => (
                  <div key={a.id} className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black text-slate-900">{a.title}</p>
                      <p className="text-[11px] text-slate-500">{a.narrator} • {a.durationSec}s</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAudioForm({ ...a, wordsText: formatWordsText(a.words), tagsText: (a.tags || []).join(', ') })
                        }
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await storyLibraryApi.adminDeleteAudioStory(a.id);
                          await loadData();
                          notify('Audio Story deleted.');
                        }}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HOMEPAGE MANAGEMENT TAB */}
          {tab === 'homepage' && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <h3 className="text-xs font-black uppercase text-slate-600">Homepage Section Visibility</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-bold">
                {(
                  [
                    ['hero', 'Hero Banner'],
                    ['contentTypes', '4 Content Type Cards'],
                    ['categories', 'Browse by Category'],
                    ['featured', 'Featured Carousel'],
                    ['continueReading', 'Continue Reading'],
                    ['trending', 'Trending Now'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-slate-200">
                    <input
                      type="checkbox"
                      checked={homepageConfig.sectionVisibility[key]}
                      onChange={(e) =>
                        setHomepageConfig((prev) => ({
                          ...prev,
                          sectionVisibility: { ...prev.sectionVisibility, [key]: e.target.checked },
                        }))
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await storyLibraryApi.adminSaveHomepageConfig(homepageConfig);
                    notify('Homepage settings saved!');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-black"
              >
                Save Homepage Config
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
