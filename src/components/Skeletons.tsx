import React from 'react';

export const DictionarySkeleton: React.FC = () => (
  <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5 animate-pulse" aria-busy="true" aria-label="Loading word definition">
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-2.5 flex-1 min-w-0">
        <div className="h-8 w-44 bg-slate-200 rounded-xl" />
        <div className="h-4 w-28 bg-slate-100 rounded-lg" />
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <div className="w-10 h-10 rounded-xl bg-slate-100" />
        <div className="w-10 h-10 rounded-xl bg-slate-100" />
      </div>
    </div>
    <div className="space-y-3 pt-2 border-t border-slate-100">
      <div className="h-5 w-20 bg-indigo-100 rounded-full" />
      <div className="h-4 w-full bg-slate-100 rounded-lg" />
      <div className="h-4 w-5/6 bg-slate-100 rounded-lg" />
      <div className="h-3.5 w-2/3 bg-slate-50 rounded-lg" />
    </div>
    <div className="flex gap-2 pt-1">
      <div className="h-7 w-20 bg-slate-100 rounded-full" />
      <div className="h-7 w-24 bg-slate-100 rounded-full" />
      <div className="h-7 w-16 bg-slate-100 rounded-full" />
    </div>
  </div>
);

export const LeaderboardSkeleton: React.FC = () => (
  <div className="space-y-2.5 animate-pulse" aria-busy="true" aria-label="Loading rankings">
    {[0, 1, 2, 3].map((row) => (
      <div key={row} className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
        <div className="w-9 h-9 rounded-xl bg-slate-200 shrink-0" />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="h-4 w-32 bg-slate-200 rounded-lg" />
          <div className="h-3 w-24 bg-slate-100 rounded-md" />
        </div>
        <div className="h-5 w-14 bg-slate-200 rounded-lg shrink-0" />
      </div>
    ))}
  </div>
);

export const StoryListSkeleton: React.FC = () => (
  <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="Loading stories">
    {[0, 1, 2].map((item) => (
      <div key={item} className="flex items-start gap-3 p-2 rounded-2xl bg-white border border-slate-200/90">
        <div className="w-36 sm:w-44 aspect-video rounded-xl bg-slate-200 shrink-0" />
        <div className="flex-1 min-w-0 py-1 space-y-2">
          <div className="h-4 w-3/4 bg-slate-200 rounded-lg" />
          <div className="h-3 w-1/2 bg-slate-100 rounded-md" />
          <div className="h-3 w-1/3 bg-slate-100 rounded-md" />
        </div>
      </div>
    ))}
  </div>
);
