import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { retryLyrics } from '../lyrics/controller';
import { useAppStore } from '../store';
import { colors } from './theme';

export function LyricsView() {
  const lyrics = useAppStore((s) => s.lyrics);
  const lineIndex = useAppStore((s) => s.lineIndex);
  const hasTrack = useAppStore((s) => s.track != null);

  const scrollRef = useRef<ScrollView>(null);
  const lineY = useRef<number[]>([]);
  const viewportH = useRef(0);

  // Scroll so the current line sits about 1/3 down from the top
  useEffect(() => {
    if (lyrics.status !== 'synced' || lineIndex < 0) return;
    const y = lineY.current[lineIndex];
    if (y == null) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - viewportH.current / 3), animated: true });
  }, [lineIndex, lyrics.status]);

  useEffect(() => {
    lineY.current = [];
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [lyrics]);

  if (!hasTrack) return <Message text="Nothing is playing" sub="Connect to Spotify or try the demo" />;

  switch (lyrics.status) {
    case 'idle':
    case 'loading':
      return <Message text="Loading lyrics…" />;
    case 'instrumental':
      return <Message text="♪" sub="Instrumental track" />;
    case 'notFound':
      return <Message text="No lyrics found" sub="Not registered on LRCLIB" onRetry={retryLyrics} />;
    case 'error':
      return <Message text="Couldn't load lyrics" sub={lyrics.message} onRetry={retryLyrics} />;
    case 'plain':
    case 'synced': {
      const synced = lyrics.status === 'synced';
      return (
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          onLayout={(e) => (viewportH.current = e.nativeEvent.layout.height)}
        >
          {!synced && <Text style={styles.note}>Unsynced lyrics</Text>}
          {lyrics.lines.map((line, i) => {
            const state = !synced ? 'plain' : i === lineIndex ? 'current' : i < lineIndex ? 'past' : 'future';
            return (
              <Text
                key={i}
                onLayout={(e) => (lineY.current[i] = e.nativeEvent.layout.y)}
                style={[styles.line, styles[state]]}
              >
                {line.text === '' ? '♪' : line.text}
              </Text>
            );
          })}
          <View style={{ height: 240 }} />
        </ScrollView>
      );
    }
  }
}

function Message({ text, sub, onRetry }: { text: string; sub?: string; onRetry?: () => void }) {
  return (
    <View style={styles.message}>
      <Text style={styles.messageText}>{text}</Text>
      {sub ? <Text style={styles.messageSub}>{sub}</Text> : null}
      {onRetry ? (
        <Pressable onPress={onRetry} style={styles.retry}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 24 },
  note: { color: colors.textDim, fontSize: 13, marginBottom: 12 },
  line: { fontSize: 24, fontWeight: '700', lineHeight: 34, marginVertical: 6 },
  plain: { color: colors.text, fontSize: 20, fontWeight: '500' },
  current: { color: colors.text },
  past: { color: colors.textFaint },
  future: { color: colors.textDim },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  messageText: { color: colors.text, fontSize: 20, fontWeight: '600', textAlign: 'center' },
  messageSub: { color: colors.textDim, fontSize: 14, marginTop: 8, textAlign: 'center' },
  retry: { marginTop: 16, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface },
  retryText: { color: colors.text, fontSize: 14 },
});
