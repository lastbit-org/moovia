/**
 * Firebase é carregado sob demanda (import dinâmico) para não pesar no
 * carregamento inicial: o SDK de auth tem dezenas de KB.
 */
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const authConfigured = Boolean(config.apiKey);

let authPromise: Promise<typeof import("./firebase-auth")> | null = null;

export function loadAuth() {
  if (!authConfigured) return null;
  authPromise ??= import("./firebase-auth").then((m) => {
    m.init(config);
    return m;
  });
  return authPromise;
}
