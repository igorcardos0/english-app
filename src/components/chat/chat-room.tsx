"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { BackLink } from "@/components/layout/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Mascot } from "@/components/ui/brand-image";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { CelebrationQueue } from "@/games/engine/celebrations";
import { findAchievement } from "@/lib/achievements";
import {
  addOptimistic,
  applyUpdate,
  catchUpSince,
  confirmOptimistic,
  mergeMessages,
  newestPersisted,
  oldestPersisted,
  olderPageResult,
  removeLocal,
  setLocalStatus,
  visibleMessages,
} from "@/lib/chat/messages";
import {
  classifySendError,
  retryLabel,
  secondsUntil,
  SEND_ERROR_TEXT,
} from "@/lib/chat/send-errors";
import { buildTimeline } from "@/lib/chat/timeline";
import {
  CHAT_TEXT,
  MESSAGE_COLUMNS,
  PAGE_SIZE,
  fromRow,
  type ChatMessage,
  type MessageRow,
  type PublicProfile,
  type RoomKind,
} from "@/lib/chat/types";
import { markRoomSeen, readSeenMap } from "@/lib/chat/unread";
import { chatSuspendedMessage } from "@/lib/errors";
import { markCelebrated, wasCelebrated } from "@/lib/progress/celebrated";
import { createClient } from "@/lib/supabase/client";

import { BlockDialog, type BlockRequest } from "./block-dialog";
import { ChatBubble, type BubbleAuthor } from "./chat-bubble";
import { ChatComposer, type ChatComposerHandle } from "./chat-composer";
import { EnglishOnlyNotice } from "./english-only-notice";
import { ReportSheet, type ReportTarget } from "./report-sheet";
import { useRoomChannel } from "./use-room-channel";

export type ChatRoomProps = {
  room: { id: string; kind: RoomKind; title: string; subtitle?: string | null };
  me: { id: string; displayName: string; avatarKey: string };
  /** DM: a outra pessoa (`id` nulo = excluiu a conta). */
  other?: { id: string | null; displayName: string; avatarKey: string } | null;
  initialMessages: ChatMessage[];
  initialHasMore: boolean;
  profiles: PublicProfile[];
  blockedIds: string[];
  moderation: { suspendedUntil: string | null; reason: string | null };
  fastTalker: { messagesSent: number; unlocked: boolean };
  /** Texto do vazio (chat.md › Estados). */
  emptyText: string;
};

type ComposerBlock =
  | { kind: "none" }
  | { kind: "rate-minute"; retryAt: number }
  | { kind: "rate-day" }
  | { kind: "dm-unavailable" };

type Replacement =
  { kind: "suspended"; until: string | null; reason: string | null } | { kind: "forbidden" } | null;

const FAST_TALKER = "fast-talker";
const FAST_TALKER_GOAL = 50;
const ANNOUNCE_EVERY_MS = 5000;
const NEAR_BOTTOM_PX = 96;
const JUMP_TO_UNREAD_FROM = 10;

const noopSubscribe = () => () => {};

/** Marcador de não lidas por sala, calculado uma vez por abertura (antes de a sala ser marcada como lida). */
const unreadMarkers = new Map<string, { firstId: string; count: number } | null>();

function unreadMarkerFor(
  roomId: string,
  initial: readonly ChatMessage[],
  myId: string,
): { firstId: string; count: number } | null {
  if (!unreadMarkers.has(roomId)) {
    const seenAt = readSeenMap()[roomId];
    const unread = seenAt
      ? initial.filter((m) => m.senderId !== myId && Date.parse(m.createdAt) > Date.parse(seenAt))
      : [];
    const first = unread[0];
    unreadMarkers.set(roomId, first ? { firstId: first.id, count: unread.length } : null);
  }
  return unreadMarkers.get(roomId) ?? null;
}

function suspendedText(until: string | null, reason: string | null): string {
  const base = chatSuspendedMessage(until);
  return reason ? `${base} Motivo: ${reason}` : base;
}

function names(list: readonly string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} e ${list.at(-1)}`;
}

function newId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Sala de chat (chat.md › Sala): Geral, Minha turma e Privada. Folha cliente — o servidor entrega as últimas 50
 * mensagens, os perfis, os bloqueios, a moderação e o contador do fast-talker; aqui ficam Realtime da sala aberta,
 * envio otimista, paginação, leitura e anúncios.
 */
export function ChatRoom({
  room,
  me,
  other,
  initialMessages,
  initialHasMore,
  profiles: initialProfiles,
  blockedIds: initialBlocked,
  moderation,
  fastTalker,
  emptyText,
}: ChatRoomProps) {
  const router = useRouter();
  const toast = useToast();
  const supabase = useMemo(() => createClient(), []);

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState(false);
  /** Perfis conhecidos; `null` = o banco não devolveu (conta excluída → "usuário removido"). */
  const [profiles, setProfiles] = useState(() => {
    const map = new Map<string, PublicProfile | null>(initialProfiles.map((p) => [p.id, p]));
    for (const m of initialMessages) {
      if (m.senderId && !map.has(m.senderId)) map.set(m.senderId, null);
    }
    return map;
  });
  const [blocked, setBlocked] = useState(() => new Set(initialBlocked));
  const [alert, setAlert] = useState<string | null>(null);
  const [block, setBlock] = useState<ComposerBlock>({ kind: "none" });
  const [replacement, setReplacement] = useState<Replacement>(
    moderation.suspendedUntil
      ? { kind: "suspended", until: moderation.suspendedUntil, reason: moderation.reason }
      : null,
  );
  const [now, setNow] = useState(() => Date.now());
  const [pendingBelow, setPendingBelow] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [blockRequest, setBlockRequest] = useState<BlockRequest | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<ChatComposerHandle>(null);
  const pendingScroll = useRef<
    { type: "bottom" } | { type: "preserve"; height: number; top: number } | null
  >(null);
  const nearBottom = useRef(true);
  /** Perfis já pedidos ao banco / já respondidos (ausente na resposta = conta excluída). */
  const requestedProfiles = useRef(new Set(initialProfiles.map((p) => p.id)));
  /** Ids já na lista (atualizado na hora, fora dos updaters do React). */
  const knownIds = useRef(new Set(initialMessages.map((m) => m.id)));
  const announceQueue = useRef<string[]>([]);
  const announceTimer = useRef<number | null>(null);
  const lastAnnounceAt = useRef(0);
  const sentCount = useRef(fastTalker.messagesSent);
  const fastTalkerDone = useRef(fastTalker.unlocked);

  const isDirect = room.kind === "direct";
  const otherRemoved = isDirect && (!other || other.id === null);
  const otherName = other?.displayName ?? CHAT_TEXT.removedUser;
  const blockedByMe = isDirect && other?.id ? blocked.has(other.id) : false;

  // ---------------------------------------------------------------------------------------------
  // Autores
  // ---------------------------------------------------------------------------------------------
  const authorOf = useCallback(
    (senderId: string | null): BubbleAuthor => {
      if (senderId === me.id)
        return { name: me.displayName, avatarKey: me.avatarKey, removed: false };
      const profile = senderId ? profiles.get(senderId) : null;
      if (profile)
        return { name: profile.displayName, avatarKey: profile.avatarKey, removed: false };
      // Ainda carregando o perfil: nome neutro; ausente do banco (excluiu a conta) = "usuário removido".
      return senderId !== null && profile === undefined
        ? { name: "…", avatarKey: "", removed: false }
        : { name: CHAT_TEXT.removedUser, avatarKey: "", removed: true };
    },
    [me, profiles],
  );

  const ensureProfiles = useCallback(
    async (ids: readonly (string | null)[]) => {
      const missing = [
        ...new Set(ids.filter((id): id is string => id !== null && id !== me.id)),
      ].filter((id) => !requestedProfiles.current.has(id));
      if (missing.length === 0) return;
      for (const id of missing) requestedProfiles.current.add(id);
      const { data, error } = await supabase.rpc("get_public_profiles", { p_ids: missing });
      if (error) {
        for (const id of missing) requestedProfiles.current.delete(id);
        return;
      }
      setProfiles((current) => {
        const next = new Map(current);
        for (const id of missing) next.set(id, null);
        for (const row of data ?? []) {
          next.set(row.id, {
            id: row.id,
            displayName: row.display_name,
            avatarKey: row.avatar_key,
          });
        }
        return next;
      });
    },
    [me.id, supabase],
  );

  // ---------------------------------------------------------------------------------------------
  // Leitura (não lidas por aparelho) e anúncios
  // ---------------------------------------------------------------------------------------------
  const markSeen = useCallback(
    (list: readonly ChatMessage[]) => {
      const newest = newestPersisted(list);
      if (newest) markRoomSeen(room.id, newest.createdAt);
    },
    [room.id],
  );

  const flushAnnouncements = useCallback(() => {
    announceTimer.current = null;
    const queue = announceQueue.current;
    if (queue.length === 0) return;
    announceQueue.current = [];
    lastAnnounceAt.current = Date.now();
    const unique = [...new Set(queue)];
    setAnnouncement(
      queue.length === 1
        ? `1 nova mensagem de ${unique[0]}`
        : `${queue.length} novas mensagens de ${names(unique.slice(0, 3))}${unique.length > 3 ? " e outras pessoas" : ""}`,
    );
  }, []);

  const announce = useCallback(
    (authorName: string) => {
      announceQueue.current.push(authorName);
      if (announceTimer.current !== null) return;
      const wait = Math.max(0, lastAnnounceAt.current + ANNOUNCE_EVERY_MS - Date.now());
      announceTimer.current = window.setTimeout(flushAnnouncements, wait);
    },
    [flushAnnouncements],
  );

  useEffect(
    () => () => {
      if (announceTimer.current !== null) window.clearTimeout(announceTimer.current);
    },
    [],
  );

  // ---------------------------------------------------------------------------------------------
  // Rolagem
  // ---------------------------------------------------------------------------------------------
  const scrollToBottom = useCallback(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    nearBottom.current = true;
    setPendingBelow(0);
  }, []);

  useLayoutEffect(() => {
    const el = scrollerRef.current;
    const action = pendingScroll.current;
    pendingScroll.current = null;
    if (!el || !action) return;
    if (action.type === "bottom") scrollToBottom();
    else el.scrollTop = el.scrollHeight - action.height + action.top;
  }, [messages, scrollToBottom]);

  // Separador "Novas mensagens": lido do aparelho na abertura (fixo enquanto a sala está aberta).
  const marker = useSyncExternalStore(
    noopSubscribe,
    () => unreadMarkerFor(room.id, initialMessages, me.id),
    () => null,
  );
  const unreadFromId = marker?.firstId ?? null;
  useEffect(() => () => void unreadMarkers.delete(room.id), [room.id]);

  // Abertura: fim da conversa, ou a 1ª não lida quando há mais de 10.
  useLayoutEffect(() => {
    const opening = unreadMarkerFor(room.id, initialMessages, me.id);
    const el = scrollerRef.current;
    if (el) {
      const target =
        opening && opening.count > JUMP_TO_UNREAD_FROM
          ? el.querySelector<HTMLElement>(`[data-message-id="${opening.firstId}"]`)
          : null;
      if (target) {
        el.scrollTop = target.offsetTop - el.offsetTop - 48;
        nearBottom.current = false;
      } else {
        el.scrollTop = el.scrollHeight;
      }
    }
    markSeen(initialMessages);
    // Foco inicial no h1 (não no composer: não abre o teclado sozinho no mobile).
    headingRef.current?.focus({ preventScroll: true });
    // Só na abertura da sala.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id]);

  function onScroll() {
    const el = scrollerRef.current;
    if (!el) return;
    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (nearBottom.current && pendingBelow > 0) {
      setPendingBelow(0);
      markSeen(messages);
    }
  }

  // Relógio para "Hoje"/"Ontem" e para a contagem regressiva do limite por minuto.
  useEffect(() => {
    const interval = window.setInterval(
      () => setNow(Date.now()),
      block.kind === "rate-minute" ? 1000 : 60_000,
    );
    return () => window.clearInterval(interval);
  }, [block.kind]);

  // ---------------------------------------------------------------------------------------------
  // Realtime da sala aberta
  // ---------------------------------------------------------------------------------------------
  const receive = useCallback(
    (incoming: ChatMessage[], opts: { announce: boolean }) => {
      if (incoming.length === 0) return;
      void ensureProfiles(incoming.map((m) => m.senderId));
      const fresh = incoming.filter((m) => !knownIds.current.has(m.id));
      for (const m of fresh) knownIds.current.add(m.id);
      setMessages((current) => mergeMessages(current, incoming, me.id));
      const fromOthers = fresh.filter(
        (m) => m.senderId !== me.id && !(m.senderId && blocked.has(m.senderId) && !isDirect),
      );
      if (fromOthers.length === 0) return;
      const newest = fromOthers.reduce((a, b) =>
        Date.parse(b.createdAt) > Date.parse(a.createdAt) ? b : a,
      );
      if (nearBottom.current) {
        pendingScroll.current = { type: "bottom" };
        markRoomSeen(room.id, newest.createdAt);
      } else {
        setPendingBelow((n) => n + fromOthers.length);
      }
      if (opts.announce) {
        for (const m of fromOthers) {
          const profile = m.senderId ? profiles.get(m.senderId) : undefined;
          announce(profile?.displayName ?? (m.senderId ? "outra pessoa" : CHAT_TEXT.removedUser));
        }
      }
    },
    [announce, blocked, ensureProfiles, isDirect, me.id, profiles, room.id],
  );

  const catchUp = useCallback(async () => {
    const since = catchUpSince(messages);
    let query = supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("room_id", room.id)
      .order("created_at", { ascending: true })
      .limit(100);
    if (since) query = query.gte("created_at", since);
    const { data, error } = await query;
    if (error || !data) return;
    receive((data as MessageRow[]).map(fromRow), { announce: true });
  }, [messages, receive, room.id, supabase]);

  const connection = useRoomChannel(room.id, {
    onInsert: (row) => receive([fromRow(row)], { announce: true }),
    onUpdate: (row) => setMessages((current) => applyUpdate(current, fromRow(row))),
    onConnected: ({ afterDrop }) => {
      void catchUp();
      if (afterDrop) setAnnouncement(CHAT_TEXT.connected);
    },
  });
  const reconnecting = connection === "reconnecting";

  // ---------------------------------------------------------------------------------------------
  // Mensagens antigas (cursor `created_at`, 50 por página, mantendo a posição de leitura)
  // ---------------------------------------------------------------------------------------------
  const loadOlder = useCallback(async () => {
    if (loadingOlder || !hasMore) return;
    const oldest = oldestPersisted(messages);
    if (!oldest) {
      setHasMore(false);
      return;
    }
    setLoadingOlder(true);
    setOlderError(false);
    const { data, error } = await supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("room_id", room.id)
      .lte("created_at", oldest.createdAt)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE);
    setLoadingOlder(false);
    if (error || !data) {
      setOlderError(true);
      return;
    }
    const page = (data as MessageRow[]).map(fromRow);
    void ensureProfiles(page.map((m) => m.senderId));
    const { hasMore: more, fresh } = olderPageResult(messages, page, PAGE_SIZE);
    setHasMore(more);
    if (fresh.length === 0) return;
    for (const m of fresh) knownIds.current.add(m.id);
    const el = scrollerRef.current;
    if (el)
      pendingScroll.current = { type: "preserve", height: el.scrollHeight, top: el.scrollTop };
    setMessages((current) => mergeMessages(current, fresh, me.id));
  }, [ensureProfiles, hasMore, loadingOlder, me.id, messages, room.id, supabase]);

  // Carga automática ao chegar ao topo.
  useEffect(() => {
    const sentinel = topSentinelRef.current;
    const root = scrollerRef.current;
    if (!sentinel || !root || !hasMore || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadOlder();
      },
      { root, rootMargin: "64px 0px 0px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadOlder]);

  // ---------------------------------------------------------------------------------------------
  // Envio (insert direto; o trigger do banco é a autoridade)
  // ---------------------------------------------------------------------------------------------
  const checkFastTalker = useCallback(async () => {
    if (fastTalkerDone.current || sentCount.current < FAST_TALKER_GOAL) return;
    const { data } = await supabase
      .from("user_achievements")
      .select("achievement_code")
      .eq("user_id", me.id)
      .eq("achievement_code", FAST_TALKER)
      .maybeSingle();
    if (!data) return;
    fastTalkerDone.current = true;
    if (!wasCelebrated(FAST_TALKER)) {
      markCelebrated(FAST_TALKER);
      setCelebrate(true);
    }
  }, [me.id, supabase]);

  const loadSuspension = useCallback(async () => {
    const { data: profile } = await supabase
      .from("profiles")
      .select("suspended_until")
      .eq("id", me.id)
      .maybeSingle();
    const { data: ban } = await supabase
      .from("bans")
      .select("reason")
      .eq("user_id", me.id)
      .eq("kind", "suspension")
      .is("revoked_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setReplacement({
      kind: "suspended",
      until: profile?.suspended_until ?? null,
      reason: ban?.reason ?? null,
    });
  }, [me.id, supabase]);

  const deliver = useCallback(
    async (clientId: string, body: string) => {
      let result: { data: unknown; error: { code?: string; message?: string } | null };
      try {
        result = await supabase
          .from("messages")
          .insert({ room_id: room.id, body })
          .select(MESSAGE_COLUMNS)
          .single();
      } catch (thrown) {
        result = { data: null, error: { code: "", message: String(thrown) } };
      }
      const { data, error } = result;
      if (!error && data) {
        const saved = fromRow(data as MessageRow);
        knownIds.current.add(saved.id);
        setMessages((current) => confirmOptimistic(current, clientId, saved));
        markRoomSeen(room.id, saved.createdAt);
        sentCount.current += 1;
        void checkFastTalker();
        return;
      }
      const failure = classifySendError(error, Date.now());
      if (failure.kind === "network") {
        setMessages((current) => setLocalStatus(current, clientId, "failed"));
        return;
      }
      // Recusa do servidor: nada foi gravado — a bolha some e o texto volta ao composer.
      setMessages((current) => removeLocal(current, clientId));
      composerRef.current?.restore(body);
      switch (failure.kind) {
        case "alert":
          setAlert(failure.message);
          break;
        case "rate-minute":
          setAlert(failure.message);
          setBlock({ kind: "rate-minute", retryAt: failure.retryAt });
          setNow(Date.now());
          break;
        case "rate-day":
          setAlert(null);
          setBlock({ kind: "rate-day" });
          break;
        case "dm-unavailable":
          setAlert(failure.message);
          setBlock({ kind: "dm-unavailable" });
          break;
        case "suspended":
          setAlert(null);
          void loadSuspension();
          break;
        case "forbidden":
          setReplacement({ kind: "forbidden" });
          break;
        case "banned":
          router.replace("/conta-bloqueada");
          break;
        case "auth":
          router.replace("/entrar");
          break;
      }
    },
    [checkFastTalker, loadSuspension, room.id, router, supabase],
  );

  const send = useCallback(
    (body: string) => {
      setAlert(null);
      const clientId = newId();
      pendingScroll.current = { type: "bottom" };
      setMessages((current) =>
        addOptimistic(current, {
          clientId,
          roomId: room.id,
          senderId: me.id,
          body,
          now: Date.now(),
        }),
      );
      void deliver(clientId, body);
    },
    [deliver, me.id, room.id],
  );

  const retry = useCallback(
    (message: ChatMessage) => {
      if (!message.clientId || reconnecting) return;
      const clientId = message.clientId;
      setMessages((current) => setLocalStatus(current, clientId, "sending"));
      void deliver(clientId, message.body);
    },
    [deliver, reconnecting],
  );

  // ---------------------------------------------------------------------------------------------
  // Menus e teclado da lista
  // ---------------------------------------------------------------------------------------------
  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toast.show(CHAT_TEXT.copied, { variant: "success" });
      } catch {
        toast.show(CHAT_TEXT.copyFailed, { variant: "error" });
      }
    },
    [toast],
  );

  const menuFor = useCallback(
    (message: ChatMessage, author: BubbleAuthor, own: boolean): MenuItem[] => {
      if (message.clientId || message.deletedAt) return [];
      const copyItem: MenuItem = {
        id: "copy",
        label: "Copiar texto",
        glyph: "copy",
        onSelect: () => void copy(message.body),
      };
      if (own || author.removed || !message.senderId) return [copyItem];
      const senderId = message.senderId;
      return [
        copyItem,
        {
          id: "profile",
          label: "Ver perfil",
          glyph: "user",
          onSelect: () => router.push(`/u/${senderId}`),
        },
        {
          id: "report",
          label: "Denunciar mensagem",
          glyph: "flag",
          onSelect: () =>
            setReportTarget({
              type: "message",
              id: message.id,
              personId: senderId,
              personName: author.name,
              quote: message.body,
            }),
        },
        {
          id: "block",
          label: `Bloquear ${author.name}`,
          glyph: "block",
          destructive: true,
          disabled: blocked.has(senderId),
          onSelect: () =>
            setBlockRequest({ mode: "block", personId: senderId, personName: author.name }),
        },
      ];
    },
    [blocked, copy, router],
  );

  function articles(): HTMLElement[] {
    return Array.from(scrollerRef.current?.querySelectorAll<HTMLElement>("article") ?? []);
  }

  function onLogKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = (event.target as HTMLElement).closest("article");
    if (!current || event.target !== current) return;
    const list = articles();
    const index = list.indexOf(current);
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = list[index + (event.key === "ArrowUp" ? -1 : 1)];
      if (next) next.focus();
      else if (event.key === "ArrowDown") composerRef.current?.focus();
    } else if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      event.preventDefault();
      current.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    }
  }

  const onBlocked = useCallback(
    (request: BlockRequest) => {
      setBlocked((current) => {
        const next = new Set(current);
        if (request.mode === "block") next.add(request.personId);
        else next.delete(request.personId);
        return next;
      });
      if (request.mode === "unblock" && block.kind === "dm-unavailable") {
        setBlock({ kind: "none" });
        setAlert(null);
      }
    },
    [block.kind],
  );

  // ---------------------------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------------------------
  const shown = visibleMessages(messages, room.kind, blocked);
  const timeline = buildTimeline(shown, { now, unreadFromId });

  const dmMenu: MenuItem[] =
    isDirect && other?.id
      ? [
          {
            id: "profile",
            label: "Ver perfil",
            glyph: "user",
            onSelect: () => router.push(`/u/${other.id}`),
          },
          blockedByMe
            ? {
                id: "unblock",
                label: `Desbloquear ${otherName}`,
                glyph: "block",
                onSelect: () =>
                  setBlockRequest({
                    mode: "unblock",
                    personId: other.id as string,
                    personName: otherName,
                  }),
              }
            : {
                id: "block",
                label: `Bloquear ${otherName}`,
                glyph: "block",
                destructive: true,
                onSelect: () =>
                  setBlockRequest({
                    mode: "block",
                    personId: other.id as string,
                    personName: otherName,
                  }),
              },
          {
            id: "report",
            label: `Denunciar ${otherName}`,
            glyph: "flag",
            destructive: true,
            onSelect: () =>
              setReportTarget({
                type: "user",
                id: other.id as string,
                personId: other.id as string,
                personName: otherName,
              }),
          },
        ]
      : [];

  // O limite por minuto acaba sozinho quando a contagem chega a zero (estado derivado, sem efeito).
  const rateSeconds = block.kind === "rate-minute" ? secondsUntil(block.retryAt, now) : 0;
  const rateExpired = block.kind === "rate-minute" && rateSeconds === 0;
  const shownAlert = rateExpired && alert === SEND_ERROR_TEXT.rateMinute ? null : alert;
  const sendBlockedReason = reconnecting
    ? CHAT_TEXT.offline
    : block.kind === "rate-minute" && !rateExpired
      ? retryLabel(rateSeconds)
      : null;
  const disabledReason =
    block.kind === "rate-day"
      ? SEND_ERROR_TEXT.rateDay
      : block.kind === "dm-unavailable"
        ? SEND_ERROR_TEXT.dmUnavailable
        : null;

  let footer: ReactNode;
  if (replacement?.kind === "suspended") {
    footer = (
      <FooterNotice>
        <InlineAlert variant="warning">
          {suspendedText(replacement.until, replacement.reason)}
        </InlineAlert>
      </FooterNotice>
    );
  } else if (replacement?.kind === "forbidden") {
    footer = (
      <FooterNotice>
        <InlineAlert
          variant="warning"
          action={
            <ButtonLink href="/chat" variant="secondary" size="sm">
              {CHAT_TEXT.backToChat}
            </ButtonLink>
          }
        >
          {CHAT_TEXT.forbidden}
        </InlineAlert>
      </FooterNotice>
    );
  } else if (otherRemoved) {
    footer = (
      <FooterNotice>
        <InlineAlert variant="info">{SEND_ERROR_TEXT.dmUnavailable}</InlineAlert>
      </FooterNotice>
    );
  } else if (blockedByMe && other?.id) {
    const personId = other.id;
    footer = (
      <FooterNotice>
        <InlineAlert
          variant="info"
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setBlockRequest({ mode: "unblock", personId, personName: otherName })}
            >
              Desbloquear
            </Button>
          }
        >
          {`Você bloqueou ${otherName}. Desbloqueie para conversar.`}
        </InlineAlert>
      </FooterNotice>
    );
  } else {
    footer = (
      <ChatComposer
        ref={composerRef}
        draftKey={room.id}
        onSubmit={send}
        alert={shownAlert}
        disabledReason={disabledReason}
        sendBlockedReason={sendBlockedReason}
        onArrowUpEmpty={() => articles().at(-1)?.focus()}
      />
    );
  }

  return (
    <div className="flex h-dvh min-h-0 flex-col lg:h-full">
      <header className="flex min-h-header items-center gap-2 border-b-(length:--bt-border-width-default) border-default bg-canvas px-2 pt-[env(safe-area-inset-top)] sm:px-gutter">
        <span className="lg:hidden">
          <BackLink href="/chat" />
        </span>
        {isDirect ? <Avatar avatarKey={other?.avatarKey} removed={otherRemoved} size="sm" /> : null}
        <div className="flex min-w-0 flex-1 flex-col py-1">
          <h1 ref={headingRef} tabIndex={-1} className="truncate type-title text-fg">
            {room.title}
          </h1>
          {room.subtitle ? (
            <p className="truncate type-caption text-fg-muted">{room.subtitle}</p>
          ) : null}
        </div>
        {dmMenu.length > 0 ? <Menu label={`Mais ações para ${otherName}`} items={dmMenu} /> : null}
      </header>

      <EnglishOnlyNotice />

      {reconnecting ? (
        <div
          role="status"
          className="flex items-center gap-2 border-b-(length:--bt-border-width-default) border-default bg-warning-subtle px-gutter py-2 type-body-sm text-fg"
        >
          <Icon name="wifi-off" />
          <span>{CHAT_TEXT.reconnecting}</span>
        </div>
      ) : null}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollerRef}
          onScroll={onScroll}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-gutter pb-4"
        >
          <div
            role="log"
            aria-label={`Mensagens de ${room.title}`}
            aria-live="off"
            aria-busy={loadingOlder || undefined}
            onKeyDown={onLogKeyDown}
            className="flex min-h-full flex-col"
          >
            <div ref={topSentinelRef} className="flex flex-col items-center gap-2 py-3">
              {hasMore ? (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={loadingOlder}
                  onClick={() => void loadOlder()}
                >
                  {CHAT_TEXT.loadOlder}
                </Button>
              ) : shown.length > 0 ? (
                <p className="type-caption text-fg-muted">{CHAT_TEXT.beginning}</p>
              ) : null}
              {olderError ? (
                <p className="type-caption text-fg-danger">{CHAT_TEXT.loadFailed}</p>
              ) : null}
            </div>
            {shown.length === 0 ? (
              <div className="m-auto flex max-w-reading flex-col items-center gap-3 py-6 text-center">
                <Mascot pose="happy" size="md" />
                <p className="type-body text-fg-muted">{emptyText}</p>
              </div>
            ) : (
              timeline.map((item) => {
                if (item.type === "day") {
                  return (
                    <p
                      key={item.key}
                      className="my-3 flex items-center gap-3 type-caption text-fg-muted before:h-px before:flex-1 before:bg-(--bt-color-border-default) after:h-px after:flex-1 after:bg-(--bt-color-border-default)"
                    >
                      {item.label}
                    </p>
                  );
                }
                if (item.type === "unread") {
                  return (
                    <p
                      key={item.key}
                      className="my-3 flex items-center gap-3 type-caption font-extrabold text-fg-brand before:h-px before:flex-1 before:bg-brand after:h-px after:flex-1 after:bg-brand"
                    >
                      {CHAT_TEXT.newMessages}
                    </p>
                  );
                }
                const message = item.message;
                const own = message.senderId === me.id;
                const author = authorOf(message.senderId);
                return (
                  <ChatBubble
                    key={message.clientId ?? message.id}
                    message={message}
                    own={own}
                    author={author}
                    firstOfGroup={item.firstOfGroup}
                    menuItems={menuFor(message, author, own)}
                    onRetry={retry}
                  />
                );
              })
            )}
          </div>
        </div>
        {pendingBelow > 0 ? (
          <Button
            variant="secondary"
            size="sm"
            iconEnd="chevron-down"
            className="absolute bottom-3 left-1/2 z-(--bt-z-raised) -translate-x-1/2"
            onClick={() => {
              scrollToBottom();
              markSeen(messages);
            }}
          >
            {`${pendingBelow} ${pendingBelow === 1 ? "nova" : "novas"}`}
          </Button>
        ) : null}
      </div>

      {footer}

      <p role="status" className="sr-only">
        {announcement}
      </p>

      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onRequestBlock={(target) => {
          if (target.personId) {
            setBlockRequest({
              mode: "block",
              personId: target.personId,
              personName: target.personName,
            });
          }
        }}
      />
      <BlockDialog
        request={blockRequest}
        onClose={() => setBlockRequest(null)}
        onDone={onBlocked}
      />
      {celebrate ? (
        <CelebrationQueue
          queue={[
            {
              kind: "achievement",
              code: FAST_TALKER,
              title: findAchievement(FAST_TALKER)?.title ?? "Bom de papo",
            },
          ]}
          onDone={({ seeAchievements }) => {
            setCelebrate(false);
            if (seeAchievements) router.push("/perfil/conquistas");
          }}
        />
      ) : null}
    </div>
  );
}

function FooterNotice({ children }: { children: ReactNode }) {
  return (
    <div className="border-t-(length:--bt-border-width-default) border-default bg-canvas px-gutter pt-3 pb-[calc(env(safe-area-inset-bottom)+var(--bt-space-3))]">
      {children}
    </div>
  );
}
