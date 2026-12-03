import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, LogIn, RotateCcw, RotateCw, Search, ShieldAlert, ShieldCheck, UserCheck, Users, UserX, X } from "lucide-react";
import { adminUsersQuery, updateUserStatus, type AccountStatus, type AdminUser, type AdminUsersResponse } from "../api/account";
import { ApiError } from "../api/client";
import { EmptyState, ErrorState, Spinner } from "../components/States";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

type Tab = AccountStatus | "all";

const TABS: { value: Tab; label: string }[] = [
  { value: "pending", label: "Pendentes" },
  { value: "approved", label: "Aprovados" },
  { value: "rejected", label: "Rejeitados" },
  { value: "all", label: "Todos" },
];

const STATUS_LABEL: Record<AccountStatus, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Rejeitado",
};

const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
function relative(iso: string | null): string {
  if (!iso) return "—";
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "agora";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), "month");
  return rtf.format(Math.round(diff / (86400 * 365)), "year");
}

function fullDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";
}

export function AdminPage() {
  useDocumentTitle("Painel de admin");
  const { available, loading, user, account, isAdmin, login } = useAuth();

  if (!available) {
    return (
      <AdminShell>
        <EmptyState icon={<ShieldAlert size={28} />} title="Login não configurado" text="Configure o Firebase no frontend para usar o painel de admin." />
      </AdminShell>
    );
  }
  if (loading || account === "checking") return <AdminShell><Spinner label="Verificando acesso" /></AdminShell>;
  if (!user) {
    return (
      <AdminShell>
        <EmptyState
          icon={<LogIn size={28} />}
          title="Entre para acessar o painel"
          action={
            <button type="button" className="btn btn--primary" onClick={login}>
              <LogIn size={18} /> Entrar com Google
            </button>
          }
        />
      </AdminShell>
    );
  }
  if (!isAdmin) {
    return (
      <AdminShell>
        <EmptyState icon={<ShieldAlert size={28} />} title="Acesso restrito" text="Esta área é exclusiva para administradores." />
      </AdminShell>
    );
  }
  return (
    <AdminShell>
      <UsersPanel />
    </AdminShell>
  );
}

function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="page container admin">
      <header className="page__header">
        <p className="admin__eyebrow">
          <ShieldCheck size={14} /> Administração
        </p>
        <h1 className="page__title">Validação de usuários</h1>
        <p className="page__subtitle">Aprove quem pode usar “Minha lista” e as marcações. O catálogo continua aberto a todos.</p>
      </header>
      {children}
    </div>
  );
}

function UsersPanel() {
  const query = useQuery(adminUsersQuery());
  const queryClient = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("pending");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<Set<string>>(new Set());

  const counts = query.data?.counts ?? { total: 0, pending: 0, approved: 0, rejected: 0 };

  const users = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (query.data?.users ?? []).filter(
      (u) =>
        (tab === "all" || u.status === tab) &&
        (!q || (u.name ?? "").toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q)),
    );
  }, [query.data, tab, search]);

  const selectable = users.filter((u) => !u.isAdmin);
  const allSelected = selectable.length > 0 && selectable.every((u) => selected.has(u.uid));

  /** Atualiza o cache local (contagens incluídas) sem esperar novo carregamento. */
  const patchCache = (changes: { uid: string; status: AccountStatus; user?: AdminUser }[]) => {
    queryClient.setQueryData<AdminUsersResponse>(adminUsersQuery().queryKey, (old) => {
      if (!old) return old;
      const map = new Map(changes.map((c) => [c.uid, c]));
      const nextUsers = old.users.map((u) => {
        const c = map.get(u.uid);
        return c ? (c.user ?? { ...u, status: c.status }) : u;
      });
      const nextCounts = { total: nextUsers.length, pending: 0, approved: 0, rejected: 0 };
      for (const u of nextUsers) nextCounts[u.status]++;
      return { users: nextUsers, counts: nextCounts };
    });
  };

  const mutation = useMutation({
    mutationFn: async ({ uids, status }: { uids: string[]; status: AccountStatus }) => {
      const results = await Promise.allSettled(uids.map((uid) => updateUserStatus(uid, status)));
      return { results, uids, status };
    },
    onMutate: ({ uids, status }) => {
      const previous = (query.data?.users ?? []).filter((u) => uids.includes(u.uid)).map((u) => ({ uid: u.uid, status: u.status }));
      setBusy((b) => new Set([...b, ...uids]));
      patchCache(uids.map((uid) => ({ uid, status })));
      return { previous };
    },
    onSuccess: ({ results, uids, status }, _vars, context) => {
      const failed: string[] = [];
      const done: { uid: string; status: AccountStatus; user: AdminUser }[] = [];
      results.forEach((r, i) => {
        if (r.status === "fulfilled") done.push({ uid: uids[i], status, user: r.value });
        else failed.push(uids[i]);
      });
      // Desfaz no cache só o que falhou
      patchCache([...done, ...(context?.previous ?? []).filter((p) => failed.includes(p.uid))]);

      if (failed.length) {
        toast.show({ message: `${failed.length} alteração(ões) falharam. Tente novamente.`, tone: "error" });
      }
      if (done.length) {
        const one = done.length === 1;
        const verb =
          status === "approved" ? (one ? "aprovado" : "aprovados") : status === "rejected" ? (one ? "rejeitado" : "rejeitados") : one ? "voltou para pendente" : "voltaram para pendente";
        const who = one ? `Cadastro de ${done[0].user.name ?? done[0].user.email ?? "usuário"}` : `${done.length} cadastros`;
        const prev = (context?.previous ?? []).filter((p) => !failed.includes(p.uid));
        toast.show({
          message: `${who} ${verb}`,
          tone: "success",
          action: {
            label: "Desfazer",
            onClick: () => {
              // Agrupa por status anterior para desfazer em lote
              const byStatus = new Map<AccountStatus, string[]>();
              for (const p of prev) byStatus.set(p.status, [...(byStatus.get(p.status) ?? []), p.uid]);
              byStatus.forEach((ids, s) => mutation.mutate({ uids: ids, status: s }));
            },
          },
        });
      }
    },
    onError: (error, _vars, context) => {
      patchCache(context?.previous ?? []);
      toast.show({ message: error instanceof ApiError && error.status === 403 ? "Sem permissão de admin." : "Não foi possível salvar.", tone: "error" });
    },
    onSettled: (_d, _e, { uids }) => {
      setBusy((b) => {
        const next = new Set(b);
        uids.forEach((u) => next.delete(u));
        return next;
      });
      setSelected((s) => {
        const next = new Set(s);
        uids.forEach((u) => next.delete(u));
        return next;
      });
    },
  });

  const change = (uids: string[], status: AccountStatus) => {
    if (uids.length) mutation.mutate({ uids, status });
  };

  const toggleSelect = (uid: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });

  if (query.isPending) return <Spinner label="Carregando usuários" />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;

  const selectedIds = [...selected].filter((uid) => users.some((u) => u.uid === uid));

  return (
    <>
      <div className="stats">
        <Stat icon={<Users size={18} />} value={counts.total} label="usuários" />
        <Stat icon={<Clock size={18} />} value={counts.pending} label="aguardando validação" highlight={counts.pending > 0} />
        <Stat icon={<UserCheck size={18} />} value={counts.approved} label="aprovados" />
        <Stat icon={<UserX size={18} />} value={counts.rejected} label="rejeitados" />
      </div>

      <div className="admin__bar">
        <div className="segmented segmented--scroll" role="tablist" aria-label="Filtrar por status">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              className={tab === t.value ? "is-active" : ""}
              onClick={() => {
                setTab(t.value);
                setSelected(new Set());
              }}
            >
              {t.label} <span className="segmented__count">{t.value === "all" ? counts.total : counts[t.value]}</span>
            </button>
          ))}
        </div>
        <label className="input-inline">
          <Search size={16} aria-hidden />
          <input type="search" placeholder="Buscar por nome ou e-mail" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar usuário" />
        </label>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => query.refetch()} disabled={query.isFetching} title="Atualizar">
          <RotateCw size={16} className={query.isFetching ? "spin" : ""} /> <span className="hide-sm">Atualizar</span>
        </button>
      </div>

      {selectedIds.length > 0 && (
        <div className="admin__bulk" role="region" aria-label="Ações em lote">
          <span>
            <strong>{selectedIds.length}</strong> selecionado{selectedIds.length > 1 ? "s" : ""}
          </span>
          <button type="button" className="btn btn--sm admin-btn admin-btn--approve" onClick={() => change(selectedIds, "approved")}>
            <Check size={16} /> Aprovar
          </button>
          <button type="button" className="btn btn--sm admin-btn admin-btn--reject" onClick={() => change(selectedIds, "rejected")}>
            <X size={16} /> Rejeitar
          </button>
          <button type="button" className="link-btn" onClick={() => setSelected(new Set())}>
            Limpar seleção
          </button>
        </div>
      )}

      {users.length === 0 ? (
        <EmptyState
          icon={tab === "pending" ? <UserCheck size={28} /> : <Users size={28} />}
          title={search ? `Ninguém encontrado para “${search}”` : tab === "pending" ? "Nenhum usuário aguardando validação" : "Nenhum usuário aqui"}
          text={tab === "pending" && !search ? "Tudo em dia! Novos cadastros aparecerão aqui." : undefined}
        />
      ) : (
        <div className="admin-table" role="table" aria-label="Usuários">
          <div className="admin-table__head" role="row">
            <span role="columnheader">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(selectable.map((u) => u.uid)))}
                aria-label="Selecionar todos"
                disabled={!selectable.length}
              />
            </span>
            <span role="columnheader">Usuário</span>
            <span role="columnheader">Cadastro</span>
            <span role="columnheader">Último acesso</span>
            <span role="columnheader">Status</span>
            <span role="columnheader" className="sr-only">
              Ações
            </span>
          </div>
          {users.map((u) => (
            <UserRow
              key={u.uid}
              user={u}
              selected={selected.has(u.uid)}
              busy={busy.has(u.uid)}
              onSelect={() => toggleSelect(u.uid)}
              onChange={(status) => change([u.uid], status)}
            />
          ))}
        </div>
      )}
    </>
  );
}

function UserRow({
  user,
  selected,
  busy,
  onSelect,
  onChange,
}: {
  user: AdminUser;
  selected: boolean;
  busy: boolean;
  onSelect: () => void;
  onChange: (status: AccountStatus) => void;
}) {
  const name = user.name ?? user.email ?? "Sem nome";
  return (
    <div className={`admin-row ${selected ? "is-selected" : ""} ${busy ? "is-busy" : ""}`} role="row">
      <span role="cell" className="admin-row__check">
        {!user.isAdmin && <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Selecionar ${name}`} />}
      </span>
      <span role="cell" className="admin-row__user">
        <span className="admin-row__avatar">
          {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" loading="lazy" /> : name.charAt(0).toUpperCase()}
        </span>
        <span className="admin-row__id">
          <span className="admin-row__name">
            {name}
            {user.isAdmin && <span className="tag tag--accent">Admin</span>}
            {user.disabled && <span className="tag">Desativada</span>}
          </span>
          {user.email && user.name && <span className="admin-row__email">{user.email}</span>}
        </span>
      </span>
      <span role="cell" className="admin-row__date" title={fullDate(user.createdAt)}>
        <span className="admin-row__label">Cadastro </span>
        {relative(user.createdAt)}
      </span>
      <span role="cell" className="admin-row__date" title={fullDate(user.lastSignInAt)}>
        <span className="admin-row__label">Último acesso </span>
        {relative(user.lastSignInAt)}
      </span>
      <span role="cell">
        <span
          className={`account-pill account-pill--${user.status}`}
          title={user.reviewedBy ? `Por ${user.reviewedBy} em ${fullDate(user.reviewedAt)}` : undefined}
        >
          {STATUS_LABEL[user.status]}
        </span>
      </span>
      <span role="cell" className="admin-row__actions">
        {user.isAdmin ? (
          <span className="admin-row__muted">Sempre aprovado</span>
        ) : (
          <>
            {user.status !== "approved" && (
              <button type="button" className="btn btn--sm admin-btn admin-btn--approve" onClick={() => onChange("approved")} disabled={busy}>
                <Check size={16} /> Aprovar
              </button>
            )}
            {user.status !== "rejected" && (
              <button type="button" className="btn btn--sm admin-btn admin-btn--reject" onClick={() => onChange("rejected")} disabled={busy}>
                <X size={16} /> Rejeitar
              </button>
            )}
            {user.status !== "pending" && (
              <button type="button" className="icon-btn" onClick={() => onChange("pending")} disabled={busy} title="Voltar para pendente" aria-label={`Voltar ${name} para pendente`}>
                <RotateCcw size={16} />
              </button>
            )}
          </>
        )}
      </span>
    </div>
  );
}

function Stat({ icon, value, label, highlight }: { icon: React.ReactNode; value: number; label: string; highlight?: boolean }) {
  return (
    <div className={`stat ${highlight ? "stat--highlight" : ""}`}>
      <span className="stat__icon">{icon}</span>
      <span className="stat__value">{value.toLocaleString("pt-BR")}</span>
      <span className="stat__label">{label}</span>
    </div>
  );
}
