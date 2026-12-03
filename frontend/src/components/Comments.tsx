import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Clock, EyeOff, LogIn, MessageSquare, Pencil, Send, ShieldX, Trash2 } from "lucide-react";
import { ApiError } from "../api/client";
import {
  COMMENT_MAX_LENGTH,
  commentsQuery,
  deleteComment,
  editComment,
  postComment,
  type Comment,
  type CommentPage,
} from "../api/comments";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { fullDateTime, plural, timeAgo } from "../lib/format";
import type { MediaType } from "../types/tmdb";
import { ErrorState, Spinner } from "./States";

type Cache = InfiniteData<CommentPage, string | null>;

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "TOO_FAST") return "Calma! Espere alguns segundos antes de comentar de novo.";
    if (error.code === "NOT_APPROVED") return "Sua conta precisa ser aprovada para comentar.";
    if (error.code === "UNAUTHENTICATED") return "Sua sessão expirou. Entre novamente.";
    if (error.status === 403) return "Você não tem permissão para isso.";
    if (error.status === 404) return "Esse comentário não existe mais.";
    if (error.status === 0) return "Sem conexão com o servidor.";
  }
  return "Não foi possível concluir. Tente novamente.";
}

export function Comments({ media, id, title }: { media: MediaType; id: number; title: string }) {
  const query = useInfiniteQuery(commentsQuery(media, id));
  const queryClient = useQueryClient();
  const key = commentsQuery(media, id).queryKey;

  /** Atualiza o cache local sem recarregar a lista. */
  const updateCache = (fn: (pages: CommentPage[]) => CommentPage[]) =>
    queryClient.setQueryData<Cache>(key, (old) => (old ? { ...old, pages: fn(old.pages) } : old));

  const onCreated = (c: Comment) =>
    updateCache((pages) =>
      pages.map((p, i) => ({ ...p, total: p.total + 1, comments: i === 0 ? [c, ...p.comments] : p.comments })),
    );
  const onEdited = (c: Comment) =>
    updateCache((pages) => pages.map((p) => ({ ...p, comments: p.comments.map((x) => (x.id === c.id ? c : x)) })));
  const onDeleted = (commentId: string) =>
    updateCache((pages) =>
      pages.map((p) => ({ ...p, total: Math.max(0, p.total - 1), comments: p.comments.filter((x) => x.id !== commentId) })),
    );

  // Servidor sem Firestore configurado: a seção simplesmente não aparece
  if (query.error instanceof ApiError && query.error.code === "COMMENTS_NOT_CONFIGURED") return null;

  const comments = query.data?.pages.flatMap((p) => p.comments) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  return (
    <section className="section comments" id="comentarios" aria-labelledby="comments-title">
      <header className="section__header">
        <h2 className="section__title" id="comments-title">
          <MessageSquare size={20} /> Comentários
          {total > 0 && <span className="comments__count">{total}</span>}
        </h2>
      </header>

      <Composer media={media} id={id} title={title} onCreated={onCreated} />

      {query.isPending ? (
        <Spinner label="Carregando comentários" />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} compact />
      ) : comments.length === 0 ? (
        <p className="comments__empty">Ninguém comentou ainda. Que tal ser o primeiro?</p>
      ) : (
        <ol className="comments__list">
          {comments.map((c) => (
            <CommentItem key={c.id} comment={c} media={media} id={id} onEdited={onEdited} onDeleted={onDeleted} />
          ))}
        </ol>
      )}

      {query.hasNextPage && (
        <div className="comments__more">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? "Carregando…" : `Ver mais comentários (${plural(total - comments.length, "restante", "restantes")})`}
          </button>
        </div>
      )}
    </section>
  );
}

function Avatar({ name, photo }: { name: string; photo: string | null }) {
  return (
    <span className="comment__avatar" aria-hidden>
      {photo ? <img src={photo} alt="" referrerPolicy="no-referrer" loading="lazy" /> : name.charAt(0).toUpperCase()}
    </span>
  );
}

function Composer({ media, id, title, onCreated }: { media: MediaType; id: number; title: string; onCreated: (c: Comment) => void }) {
  const { user, available, account, login, refreshAccount } = useAuth();

  if (!available) return null;
  if (account === "guest") {
    return (
      <div className="comments__gate">
        <LogIn size={18} />
        <span>Entre com sua conta para comentar sobre {title}.</span>
        <button type="button" className="btn btn--primary btn--sm" onClick={login}>
          Entrar
        </button>
      </div>
    );
  }
  if (account === "checking") return null;
  if (account === "pending") {
    return (
      <div className="comments__gate comments__gate--pending">
        <Clock size={18} />
        <span>Sua conta aguarda a validação de um administrador. Depois disso, você poderá comentar.</span>
        <button type="button" className="btn btn--ghost btn--sm" onClick={refreshAccount}>
          Verificar
        </button>
      </div>
    );
  }
  if (account === "rejected" || account === "error" || !user) {
    return (
      <div className="comments__gate comments__gate--rejected">
        <ShieldX size={18} />
        <span>{account === "rejected" ? "Sua conta não foi aprovada para comentar." : "Não foi possível verificar sua conta."}</span>
      </div>
    );
  }

  return (
    <CommentForm
      avatar={<Avatar name={user.name} photo={user.photoURL} />}
      placeholder={`O que você achou de ${title}?`}
      submitLabel="Publicar"
      onSubmit={async (body) => onCreated(await postComment(media, id, body))}
    />
  );
}

function CommentForm({
  avatar,
  placeholder,
  submitLabel,
  initial,
  onSubmit,
  onCancel,
  autoFocus,
}: {
  avatar?: React.ReactNode;
  placeholder?: string;
  submitLabel: string;
  initial?: { text: string; spoiler: boolean };
  onSubmit: (body: { text: string; spoiler: boolean }) => Promise<void>;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState(initial?.text ?? "");
  const [spoiler, setSpoiler] = useState(initial?.spoiler ?? false);
  const [sending, setSending] = useState(false);
  const [focused, setFocused] = useState(Boolean(initial));
  const ref = useRef<HTMLTextAreaElement>(null);
  const toast = useToast();

  // Cresce conforme o texto
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 400)}px`;
  }, [text]);

  const trimmed = text.trim();
  const tooLong = trimmed.length > COMMENT_MAX_LENGTH;
  const canSend = trimmed.length > 0 && !tooLong && !sending;

  const submit = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      await onSubmit({ text: trimmed, spoiler });
      if (!initial) {
        setText("");
        setSpoiler(false);
        setFocused(false);
        ref.current?.blur();
      }
    } catch (error) {
      toast.show({ message: errorMessage(error), tone: "error" });
    } finally {
      setSending(false);
    }
  };

  const expanded = focused || text.length > 0;

  return (
    <form
      className={`comment-form ${expanded ? "is-expanded" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {avatar}
      <div className="comment-form__body">
        <textarea
          ref={ref}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void submit();
            }
            if (e.key === "Escape" && onCancel) onCancel();
          }}
          placeholder={placeholder}
          rows={expanded ? 3 : 1}
          maxLength={COMMENT_MAX_LENGTH + 200}
          aria-label="Seu comentário"
          autoFocus={autoFocus}
        />
        {expanded && (
          <div className="comment-form__bar">
            <label className="comment-form__spoiler">
              <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
              <EyeOff size={14} /> Contém spoiler
            </label>
            <span className={`comment-form__count ${tooLong ? "is-over" : ""}`} aria-live="polite">
              {trimmed.length > COMMENT_MAX_LENGTH - 200 ? `${trimmed.length}/${COMMENT_MAX_LENGTH}` : ""}
            </span>
            {onCancel && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel} disabled={sending}>
                Cancelar
              </button>
            )}
            <button type="submit" className="btn btn--primary btn--sm" disabled={!canSend} title="Ctrl+Enter">
              <Send size={14} /> {sending ? "Enviando…" : submitLabel}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}

function CommentItem({
  comment,
  media,
  id,
  onEdited,
  onDeleted,
}: {
  comment: Comment;
  media: MediaType;
  id: number;
  onEdited: (c: Comment) => void;
  onDeleted: (commentId: string) => void;
}) {
  const { user, isAdmin, canUseLibrary } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const isOwn = user?.uid === comment.uid;
  const canEdit = isOwn && canUseLibrary;
  const canDelete = isOwn || isAdmin;

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteComment(media, id, comment.id);
      onDeleted(comment.id);
      toast.show({ message: isOwn ? "Comentário excluído." : "Comentário removido pela moderação.", tone: "success" });
    } catch (error) {
      toast.show({ message: errorMessage(error), tone: "error" });
      setDeleting(false);
      setConfirming(false);
    }
  };

  return (
    <li className={`comment ${deleting ? "is-busy" : ""}`}>
      <Avatar name={comment.authorName} photo={comment.authorPhoto} />
      <div className="comment__main">
        <p className="comment__head">
          <strong className="comment__author">{comment.authorName}</strong>
          {isOwn && <span className="tag">Você</span>}
          <time className="comment__time" dateTime={comment.createdAt} title={fullDateTime(comment.createdAt)}>
            {timeAgo(comment.createdAt)}
          </time>
          {comment.editedAt && (
            <span className="comment__edited" title={`Editado em ${fullDateTime(comment.editedAt)}`}>
              · editado
            </span>
          )}
        </p>

        {editing ? (
          <CommentForm
            submitLabel="Salvar"
            initial={{ text: comment.text, spoiler: comment.spoiler }}
            autoFocus
            onCancel={() => setEditing(false)}
            onSubmit={async (body) => {
              onEdited(await editComment(media, id, comment.id, body));
              setEditing(false);
            }}
          />
        ) : comment.spoiler && !revealed ? (
          <button type="button" className="comment__spoiler" onClick={() => setRevealed(true)}>
            <span className="comment__spoiler-text" aria-hidden>
              {comment.text}
            </span>
            <span className="comment__spoiler-label">
              <EyeOff size={14} /> Contém spoiler · toque para ler
            </span>
          </button>
        ) : (
          <p className="comment__text">{comment.text}</p>
        )}

        {!editing && (canEdit || canDelete) && (
          <div className="comment__actions">
            {confirming ? (
              <>
                <span className="comment__confirm">{isOwn ? "Excluir seu comentário?" : "Remover este comentário?"}</span>
                <button type="button" className="link-btn link-btn--danger" onClick={remove} disabled={deleting}>
                  Sim, excluir
                </button>
                <button type="button" className="link-btn link-btn--muted" onClick={() => setConfirming(false)} disabled={deleting}>
                  Cancelar
                </button>
              </>
            ) : (
              <>
                {canEdit && (
                  <button type="button" className="link-btn link-btn--muted" onClick={() => setEditing(true)}>
                    <Pencil size={13} /> Editar
                  </button>
                )}
                {canDelete && (
                  <button type="button" className="link-btn link-btn--muted" onClick={() => setConfirming(true)}>
                    <Trash2 size={13} /> {isOwn ? "Excluir" : "Remover (moderação)"}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
