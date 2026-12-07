// Read from .env (EXPO_PUBLIC_* is inlined into the bundle at build time)
export const SPOTIFY_CLIENT_ID = process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? '';

/** Register exactly the same value under Redirect URIs in the Spotify Developer Dashboard */
export const SPOTIFY_REDIRECT_URL = 'carplaylyrics://spotify-login-callback';
