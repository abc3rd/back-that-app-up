import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { sovereign } from '@/api/sovereignClient';
import MomentItem from '@/components/btau/MomentItem';
import PullToRefresh from '@/components/PullToRefresh';
import ScreenHeader from '@/components/btau/ScreenHeader';
import TagFilter from '@/components/btau/TagFilter';
import TranscriptSearchBar from '@/components/btau/TranscriptSearchBar';
import { useTabScroll } from '@/hooks/useTabScroll';

export default function Moments() {
  const scrollRef = useRef(null);
  useTabScroll('/moments', scrollRef);
  const [moments, setMoments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTag, setActiveTag] = useState(null);

  const allTags = React.useMemo(
    () => [...new Set(moments.flatMap((m) => (Array.isArray(m.tags) ? m.tags : [])))].sort((a, b) => a.localeCompare(b)),
    [moments]
  );
  const visible = activeTag ? moments.filter((m) => Array.isArray(m.tags) && m.tags.includes(activeTag)) : moments;

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  const searchSeq = useRef(0);

  const runSearch = useCallback(async (q) => {
    const seq = ++searchSeq.current;
    if (!q) { setSearchQuery(''); setSearchResults(null); setSearching(false); return; }
    setSearchQuery(q);
    setSearching(true);
    try {
      const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const query = { $or: [ { transcript: { $regex: esc, $options: 'i' } }, { description: { $regex: esc, $options: 'i' } } ] };
      const res = await sovereign.entities.Moment.filter(query, { sort: '-created_date', limit: 50 });
      if (seq !== searchSeq.current) return;
      setSearchResults(res.items || []);
    } catch (e) {
      if (seq === searchSeq.current) setSearchResults([]);
    } finally {
      if (seq === searchSeq.current) setSearching(false);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await sovereign.entities.Moment.filter({}, { sort: '-created_date', limit: 50 });
      setMoments(res.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const unsubscribe = sovereign.entities.Moment.subscribe((event) => {
      const rec = event?.data;
      if (!rec?.id) return;
      setMoments((prev) => {
        if (event.type === 'delete') return prev.filter((m) => m.id !== rec.id);
        const exists = prev.some((m) => m.id === rec.id);
        return exists ? prev.map((m) => (m.id === rec.id ? rec : m)) : [rec, ...prev];
      });
    });
    return () => unsubscribe();
  }, [load]);

  return (
    <PullToRefresh containerRef={scrollRef} onRefresh={load}>
      <div className="min-h-screen bg-background text-foreground">
        <ScreenHeader title="Moments" showBack={false} titleClassName="font-bold uppercase italic tracking-tight text-gradient-neon" />
        <main className="mx-auto flex max-w-md flex-col gap-6 px-6 pb-[max(7rem,env(safe-area-inset-bottom))] pt-6">
          <p className="text-sm text-muted-foreground">
            Every saved back-up, paired with its transcript. Tap play to listen and read along — the text appears here the moment transcription finishes.
          </p>
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <TranscriptSearchBar onSearch={runSearch} busy={searching} />
              {searchQuery ? (
                searching ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : (searchResults || []).length === 0 ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    No transcripts match &ldquo;{searchQuery}&rdquo;.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {(searchResults || []).map((m) => (
                      <MomentItem key={m.id} moment={m} />
                    ))}
                  </div>
                )
              ) : moments.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  No moments yet. Save a back-up on the Home screen and it will appear here with its transcript.
                </p>
              ) : (
                <>
                  <TagFilter tags={allTags} active={activeTag} onSelect={setActiveTag} />
                  {visible.length === 0 ? (
                    <p className="py-12 text-center text-sm text-muted-foreground">
                      No moments tagged #{activeTag}.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {visible.map((m) => (
                        <MomentItem key={m.id} moment={m} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>
    </PullToRefresh>
  );
}