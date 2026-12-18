/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Google Identity Services (GIS) types
declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: TokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
            prompt?: string;
          }) => TokenClient;
          revoke?: (token: string, done: () => void) => void;
        };
      };
    };
  }
}

interface TokenResponse {
  access_token: string;
  error?: string;
  error_description?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
}

interface TokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];
const AUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'openid',
].join(' ');

export const DEFAULT_CLIENT_ID = '511529961577-vjo09gv6j7le36tau5sts59focv9me5g.apps.googleusercontent.com';
const CUSTOM_CLIENT_ID_STORAGE_KEY = 'meridian_google_client_id';

export function sanitizeClientId(raw?: string | null): string {
  return (raw ?? '').trim().replace(/^["']|["']$/g, '');
}

export const GOOGLE_CLIENT_ID =
  sanitizeClientId(typeof import.meta !== 'undefined' ? import.meta.env?.VITE_GOOGLE_CLIENT_ID : '') ||
  DEFAULT_CLIENT_ID;

export function getCustomGoogleClientId(): string {
  if (typeof window === 'undefined') return '';
  try {
    return sanitizeClientId(window.localStorage.getItem(CUSTOM_CLIENT_ID_STORAGE_KEY));
  } catch {
    return '';
  }
}

export function setCustomGoogleClientId(clientId: string) {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = sanitizeClientId(clientId);
    if (trimmed) {
      window.localStorage.setItem(CUSTOM_CLIENT_ID_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(CUSTOM_CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getActiveGoogleClientId(): string {
  return getCustomGoogleClientId() || GOOGLE_CLIENT_ID;
}

const SESSION_COOKIE_NAME = 'meridian_drive_session';
const FOUR_HOURS_SECONDS = 4 * 60 * 60; // 14,400 seconds (4 hours)

interface StoredSession {
  accessToken: string;
  expiresAt: number; // Unix timestamp in ms
  user: UserProfile;
}

let cachedAccessToken: string | null = null;
let cachedUser: UserProfile | null = null;
let gisScriptPromise: Promise<void> | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      if (window.google?.accounts?.oauth2) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity script')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

async function fetchUserProfile(accessToken: string): Promise<UserProfile> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      return {
        uid: data.sub || 'google_user',
        displayName: data.name || data.given_name || null,
        email: data.email || null,
        photoURL: data.picture || null,
      };
    }
  } catch (err) {
    console.warn('Unable to retrieve user profile from Google userinfo API:', err);
  }
  return {
    uid: 'google_user',
    displayName: 'Google Account',
    email: null,
    photoURL: null,
  };
}

export function getSessionCookie(): StoredSession | null {
  if (typeof document === 'undefined') return null;
  const cookies = document.cookie.split(';');
  for (const item of cookies) {
    const trimmed = item.trim();
    if (trimmed.startsWith(`${SESSION_COOKIE_NAME}=`)) {
      try {
        const raw = decodeURIComponent(trimmed.slice(SESSION_COOKIE_NAME.length + 1));
        const data: StoredSession = JSON.parse(raw);
        if (
          typeof data.accessToken === 'string' &&
          typeof data.expiresAt === 'number' &&
          data.user
        ) {
          if (Date.now() < data.expiresAt) {
            return data;
          }
        }
      } catch {
        // corrupted cookie
      }
    }
  }
  return null;
}

export function setSessionCookie(
  accessToken: string,
  user: UserProfile,
  maxAgeSeconds = FOUR_HOURS_SECONDS
) {
  if (typeof document === 'undefined') return;
  const expiresAt = Date.now() + maxAgeSeconds * 1000;
  const payload: StoredSession = { accessToken, expiresAt, user };
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(
    JSON.stringify(payload)
  )}; max-age=${maxAgeSeconds}; path=/; SameSite=Lax${secure}`;
}

export function clearSessionCookie() {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${SESSION_COOKIE_NAME}=; max-age=0; path=/; SameSite=Lax${secure}`;
}

export const initAuth = (
  onAuthSuccess?: (user: UserProfile, token: string) => void,
  onAuthFailure?: () => void
) => {
  // Pre-load GIS script in the background
  loadGoogleIdentityScript().catch(() => {});

  // Check if a valid 4-hour cookie session is already present
  const session = getSessionCookie();
  if (session) {
    cachedAccessToken = session.accessToken;
    cachedUser = session.user;
    onAuthSuccess?.(session.user, session.accessToken);
  } else {
    cachedAccessToken = null;
    cachedUser = null;
    clearSessionCookie();
    onAuthFailure?.();
  }

  return () => {};
};

export const googleSignIn = async (): Promise<{ user: UserProfile; accessToken: string }> => {
  await loadGoogleIdentityScript();

  if (!window.google?.accounts?.oauth2) {
    throw new Error('Google Identity Services failed to load. Please check your internet connection or ad blocker.');
  }

  const activeClientId = getActiveGoogleClientId();

  return new Promise((resolve, reject) => {
    try {
      const client = window.google!.accounts!.oauth2!.initTokenClient({
        client_id: activeClientId,
        scope: AUTH_SCOPES,
        callback: async (response) => {
          if (response.error) {
            const origin = typeof window !== 'undefined' ? window.location.origin : '';
            if (response.error === 'origin_mismatch' || response.error_description?.includes('origin_mismatch')) {
              reject(
                new Error(
                  `Google OAuth origin_mismatch: "${origin}" is not listed under Authorized JavaScript origins for Client ID "${activeClientId}". Add "${origin}" in Google Cloud Console or configure your own OAuth Client ID below.`
                )
              );
              return;
            }
            reject(new Error(response.error_description || `Google Sign-in failed: ${response.error}`));
            return;
          }
          if (!response.access_token) {
            reject(new Error('No access token received from Google.'));
            return;
          }

          try {
            const user = await fetchUserProfile(response.access_token);
            cachedAccessToken = response.access_token;
            cachedUser = user;
            setSessionCookie(response.access_token, user, FOUR_HOURS_SECONDS);
            resolve({ user, accessToken: response.access_token });
          } catch (err) {
            reject(err);
          }
        },
        error_callback: (gisError) => {
          const origin = typeof window !== 'undefined' ? window.location.origin : '';
          if (gisError?.type === 'popup_failed_to_open') {
            reject(
              new Error(
                `Google sign-in popup was blocked by your browser for origin "${origin}". Please allow pop-ups for this site and try again.`
              )
            );
            return;
          }
          reject(
            new Error(
              `Google sign-in popup was closed or rejected for origin "${origin}". If you saw "Error 400: origin_mismatch", add "${origin}" under Authorized JavaScript origins for Client ID "${activeClientId}" in Google Cloud Console.`
            )
          );
        },
      });

      client.requestAccessToken();
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Unable to start Google Sign-In.'));
    }
  });
};

export const getAccessToken = (): string | null => cachedAccessToken;
export const getCurrentUser = (): UserProfile | null => cachedUser;

export const clearInMemoryToken = () => {
  cachedAccessToken = null;
  cachedUser = null;
  clearSessionCookie();
};

export const logout = async () => {
  if (cachedAccessToken && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(cachedAccessToken, () => {});
    } catch {
      // ignore revocation error
    }
  }
  cachedAccessToken = null;
  cachedUser = null;
  clearSessionCookie();
};
