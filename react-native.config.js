// When building with SPOTIFY_DISABLED=1, react-native-spotify-remote is left out.
// The bundled Spotify SDK (v1.2.1) has no arm64-simulator slice, so it can't be linked
// for the iOS Simulator on Apple Silicon Macs. Use this for CarPlay Simulator testing
// (the app's "Demo" mode works without Spotify).
const spotifyDisabled = process.env.SPOTIFY_DISABLED === '1';

module.exports = {
  dependencies: spotifyDisabled
    ? { 'react-native-spotify-remote': { platforms: { ios: null, android: null } } }
    : {},
};
