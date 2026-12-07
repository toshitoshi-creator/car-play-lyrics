import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { startDemo, stopDemo, toggleDemoPause } from './src/player/demo';
import { connectSpotify, disconnectSpotify, isSpotifyAvailable } from './src/player/spotify';
import { setState, useAppStore } from './src/store';
import { LyricsView } from './src/ui/LyricsView';
import { colors } from './src/ui/theme';

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        <Header />
        <LyricsView />
        <Footer />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Header() {
  const track = useAppStore((s) => s.track);
  const carplay = useAppStore((s) => s.carplayConnected);
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>
          {track?.title ?? 'CarPlay Lyrics'}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {track?.artist ?? ' '}
        </Text>
      </View>
      {carplay ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>CarPlay</Text>
        </View>
      ) : null}
    </View>
  );
}

function Footer() {
  const source = useAppStore((s) => s.source);
  const connection = useAppStore((s) => s.connection);
  const offsetMs = useAppStore((s) => s.offsetMs);
  const isPaused = useAppStore((s) => s.playback.isPaused);

  const adjust = (delta: number) => setState((s) => ({ offsetMs: s.offsetMs + delta }));

  return (
    <View style={styles.footer}>
      {connection.status === 'error' ? <Text style={styles.error}>{connection.message}</Text> : null}

      <View style={styles.row}>
        <Text style={styles.label}>Timing</Text>
        <Button onPress={() => adjust(-500)}>−0.5s</Button>
        <Text style={styles.offset}>{(offsetMs / 1000).toFixed(1)}s</Text>
        <Button onPress={() => adjust(500)}>+0.5s</Button>
        {offsetMs !== 0 ? <Button onPress={() => setState({ offsetMs: 0 })}>Reset</Button> : null}
      </View>

      <View style={styles.row}>
        {source === 'spotify' ? (
          <Button onPress={disconnectSpotify}>Disconnect Spotify</Button>
        ) : source === 'demo' ? (
          <>
            <Button onPress={toggleDemoPause}>{isPaused ? 'Play' : 'Pause'}</Button>
            <Button onPress={stopDemo}>End demo</Button>
          </>
        ) : (
          <>
            <Button
              primary
              disabled={!isSpotifyAvailable() || connection.status === 'connecting'}
              onPress={connectSpotify}
            >
              {connection.status === 'connecting' ? 'Connecting…' : 'Connect to Spotify'}
            </Button>
            <Button onPress={startDemo}>Demo</Button>
          </>
        )}
      </View>
    </View>
  );
}

function Button(props: { children: ReactNode; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      style={({ pressed }) => [
        styles.button,
        props.primary && styles.buttonPrimary,
        (pressed || props.disabled) && { opacity: 0.5 },
      ]}
    >
      <Text style={[styles.buttonText, props.primary && { color: '#000' }]}>{props.children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 12, gap: 12 },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  artist: { color: colors.textDim, fontSize: 15, marginTop: 2 },
  badge: { backgroundColor: colors.accent, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: '#000', fontSize: 12, fontWeight: '700' },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  label: { color: colors.textDim, fontSize: 13, marginRight: 4 },
  offset: { color: colors.text, fontSize: 14, minWidth: 44, textAlign: 'center', fontVariant: ['tabular-nums'] },
  error: { color: colors.danger, fontSize: 13 },
  button: { backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  buttonPrimary: { backgroundColor: colors.spotify },
  buttonText: { color: colors.text, fontSize: 14, fontWeight: '600' },
});
