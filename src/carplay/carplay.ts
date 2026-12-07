// CarPlay screen. Shows lyrics with an audio-app CPListTemplate.
import { CarPlay, ListTemplate } from 'react-native-carplay';
import type { ListSection } from 'react-native-carplay';

import { reconnectSpotifyIfPossible } from '../player/spotify';
import { getState, setState, useAppStore } from '../store';
import { buildCarPlaySections, sectionsKey } from './viewModel';
import type { CarPlaySection } from './viewModel';

/** Minimum interval between CarPlay updates. Too-frequent template updates may get throttled by the system */
const MIN_UPDATE_INTERVAL_MS = 400;

let template: ListTemplate | null = null;
let lastKey = '';
let lastUpdateAt = 0;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
let unsubscribe: (() => void) | null = null;

function toListSections(sections: CarPlaySection[]): ListSection[] {
  return sections.map((s) => ({
    header: s.header,
    items: s.rows.map((r) => ({ text: r.text, detailText: r.detailText, isPlaying: r.isPlaying })),
  }));
}

function currentSections(): CarPlaySection[] {
  const s = getState();
  return buildCarPlaySections({
    track: s.track,
    lyrics: s.lyrics,
    lineIndex: s.lineIndex,
    connected: s.connection.status === 'connected',
  });
}

function flush() {
  pendingTimer = null;
  if (!template) return;
  const sections = currentSections();
  const key = sectionsKey(sections);
  if (key === lastKey) return;
  lastKey = key;
  lastUpdateAt = Date.now();
  template.updateSections(toListSections(sections));
}

/** Throttled update (always reflects the latest state) */
function scheduleUpdate() {
  if (!template || pendingTimer) return;
  const wait = Math.max(0, MIN_UPDATE_INTERVAL_MS - (Date.now() - lastUpdateAt));
  pendingTimer = setTimeout(flush, wait);
}

function onConnect() {
  setState({ carplayConnected: true });
  const sections = currentSections();
  lastKey = sectionsKey(sections);
  lastUpdateAt = Date.now();
  template = new ListTemplate({
    title: 'Lyrics',
    sections: toListSections(sections),
    emptyViewTitleVariants: ['No lyrics'],
    // Tapping a row does nothing (it would just show a spinner)
    onItemSelect: async () => {},
  });
  CarPlay.setRootTemplate(template, false);

  unsubscribe?.();
  unsubscribe = useAppStore.subscribe(scheduleUpdate);

  // Reconnect automatically if a saved session is still valid
  void reconnectSpotifyIfPossible();
}

function onDisconnect() {
  setState({ carplayConnected: false });
  unsubscribe?.();
  unsubscribe = null;
  if (pendingTimer) clearTimeout(pendingTimer);
  pendingTimer = null;
  template = null;
  lastKey = '';
}

export function startCarPlay() {
  CarPlay.registerOnConnect(onConnect);
  CarPlay.registerOnDisconnect(onDisconnect);
  // If CarPlay was already connected before JS started, CarPlay's constructor's
  // checkForConnection fires didConnect, so no special handling is needed here.
}
