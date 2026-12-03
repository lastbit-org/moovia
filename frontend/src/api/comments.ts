import { infiniteQueryOptions } from "@tanstack/react-query";
import { ApiError, apiAuth, apiGet } from "./client";
import type { MediaType } from "../types/tmdb";

export const COMMENT_MAX_LENGTH = 2000;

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

export const commentsQuery = (media: MediaType, id: number) =>
  infiniteQueryOptions({
    queryKey: ["comments", media, id],
    queryFn: ({ pageParam, signal }) => apiGet<CommentPage>(`/comments/${media}/${id}`, { cursor: pageParam }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 30_000,
    // "Não configurado" não muda tentando de novo: esconde a seção na hora
    retry: (count, error) =>
      !(error instanceof ApiError && (error.code === "COMMENTS_NOT_CONFIGURED" || (error.status >= 400 && error.status < 500))) && count < 2,
  });

export function postComment(media: MediaType, id: number, body: { text: string; spoiler: boolean }) {
  return apiAuth<Comment>("POST", `/comments/${media}/${id}`, { body });
}

export function editComment(media: MediaType, id: number, commentId: string, body: { text: string; spoiler: boolean }) {
  return apiAuth<Comment>("PATCH", `/comments/${media}/${id}/${commentId}`, { body });
}

export function deleteComment(media: MediaType, id: number, commentId: string) {
  return apiAuth<void>("DELETE", `/comments/${media}/${id}/${commentId}`);
}
