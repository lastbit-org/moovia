import type { App } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp, type DocumentSnapshot } from "firebase-admin/firestore";

export interface Comment {
  id: string;
  uid: string;
  authorName: string;
  authorPhoto: string | null;
  text: string;
  spoiler: boolean;
  createdAt: string;
  editedAt: string | null;
}

export interface CommentPage {
  comments: Comment[];
  nextCursor: string | null;
  total: number;
}

export interface NewComment {
  uid: string;
  authorName: string;
  authorPhoto: string | null;
  text: string;
  spoiler: boolean;
}

/** Armazenamento de comentários. Abstraído para testes sem Firestore real. */
export interface CommentStore {
  list(mediaKey: string, cursor: string | null, limit: number): Promise<CommentPage>;
  get(mediaKey: string, id: string): Promise<Comment | null>;
  create(mediaKey: string, data: NewComment): Promise<Comment>;
  update(mediaKey: string, id: string, data: { text: string; spoiler: boolean }): Promise<Comment>;
  remove(mediaKey: string, id: string): Promise<void>;
}

/**
 * Firestore: media/{movie:603}/comments/{id}
 * A subcoleção por título permite ordenar por data sem índice composto,
 * e o documento do título guarda o total de comentários.
 */
export function createFirestoreCommentStore(app: App): CommentStore {
  const db = getFirestore(app);
  const media = (key: string) => db.collection("media").doc(key);
  const comments = (key: string) => media(key).collection("comments");

  const toComment = (doc: DocumentSnapshot): Comment => {
    const d = doc.data()!;
    return {
      id: doc.id,
      uid: d.uid,
      authorName: d.authorName,
      authorPhoto: d.authorPhoto ?? null,
      text: d.text,
      spoiler: Boolean(d.spoiler),
      createdAt: (d.createdAt as Timestamp).toDate().toISOString(),
      editedAt: d.editedAt ? (d.editedAt as Timestamp).toDate().toISOString() : null,
    };
  };

  return {
    async list(key, cursor, limit) {
      let q = comments(key).orderBy("createdAt", "desc").limit(limit + 1);
      if (cursor) {
        const after = await comments(key).doc(cursor).get();
        if (after.exists) q = q.startAfter(after);
      }
      const [snap, mediaDoc] = await Promise.all([q.get(), media(key).get()]);
      const docs = snap.docs.slice(0, limit);
      return {
        comments: docs.map(toComment),
        nextCursor: snap.docs.length > limit ? docs[docs.length - 1].id : null,
        total: Math.max(0, mediaDoc.data()?.commentCount ?? 0),
      };
    },

    async get(key, id) {
      const doc = await comments(key).doc(id).get();
      return doc.exists ? toComment(doc) : null;
    },

    async create(key, data) {
      const ref = comments(key).doc();
      await db.runTransaction(async (tx) => {
        tx.create(ref, { ...data, createdAt: FieldValue.serverTimestamp(), editedAt: null });
        tx.set(media(key), { commentCount: FieldValue.increment(1) }, { merge: true });
      });
      return toComment(await ref.get());
    },

    async update(key, id, data) {
      const ref = comments(key).doc(id);
      await ref.update({ ...data, editedAt: FieldValue.serverTimestamp() });
      return toComment(await ref.get());
    },

    async remove(key, id) {
      await db.runTransaction(async (tx) => {
        const ref = comments(key).doc(id);
        const doc = await tx.get(ref);
        if (!doc.exists) return;
        tx.delete(ref);
        tx.set(media(key), { commentCount: FieldValue.increment(-1) }, { merge: true });
      });
    },
  };
}
