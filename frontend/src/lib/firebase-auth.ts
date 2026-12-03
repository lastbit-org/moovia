import { initializeApp, type FirebaseOptions } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";

let auth: Auth;
let provider: GoogleAuthProvider;

export function init(config: FirebaseOptions) {
  auth = getAuth(initializeApp(config));
  provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
}

export function subscribe(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export function login() {
  return signInWithPopup(auth, provider);
}

/** Token de ID do usuário atual (renovado automaticamente pelo SDK). */
export async function getToken(forceRefresh = false): Promise<string | null> {
  return (await auth.currentUser?.getIdToken(forceRefresh)) ?? null;
}

export function logout() {
  return signOut(auth);
}

export type { User };
