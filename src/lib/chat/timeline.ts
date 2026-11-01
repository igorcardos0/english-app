import type { ChatMessage } from "./types";

/**
 * Linha do tempo da sala — separadores de dia, marcador "Novas mensagens" e agrupamento por autor
 * (mensagens seguidas do mesmo autor com menos de 5 min entre elas). Datas em America/Sao_Paulo, pt-BR.
 */
export const TIME_ZONE = "America/Sao_Paulo";
export const GROUP_GAP_MS = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const DAY_KEY = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const DAY_LABEL = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
});
const TIME = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

/** "2026-11-01" no fuso de Brasília. */
export function dayKey(iso: string | number): string {
  return DAY_KEY.format(new Date(iso));
}

/** "14:32". */
export function formatTime(iso: string): string {
  return TIME.format(new Date(iso));
}

/** "Hoje" · "Ontem" · "{dia}/{mês}". */
export function formatDayLabel(iso: string, now: number): string {
  const key = dayKey(iso);
  if (key === dayKey(now)) return "Hoje";
  if (key === dayKey(now - DAY_MS)) return "Ontem";
  return DAY_LABEL.format(new Date(iso));
}

/** Hora da prévia na lista: "14:32" hoje, "ontem", senão "12/10". */
export function formatPreviewTime(iso: string, now: number): string {
  const key = dayKey(iso);
  if (key === dayKey(now)) return formatTime(iso);
  if (key === dayKey(now - DAY_MS)) return "ontem";
  return DAY_LABEL.format(new Date(iso));
}

export type TimelineItem =
  | { type: "day"; key: string; label: string }
  | { type: "unread"; key: string }
  | { type: "message"; key: string; message: ChatMessage; firstOfGroup: boolean };

export function buildTimeline(
  messages: readonly ChatMessage[],
  options: { now: number; unreadFromId?: string | null },
): TimelineItem[] {
  const items: TimelineItem[] = [];
  let previous: ChatMessage | null = null;
  let previousDay: string | null = null;
  for (const message of messages) {
    const day = dayKey(message.createdAt);
    let breaksGroup = previous === null;
    if (day !== previousDay) {
      items.push({
        type: "day",
        key: `day-${day}`,
        label: formatDayLabel(message.createdAt, options.now),
      });
      previousDay = day;
      breaksGroup = true;
    }
    if (options.unreadFromId && message.id === options.unreadFromId) {
      items.push({ type: "unread", key: "unread" });
      breaksGroup = true;
    }
    if (
      !breaksGroup &&
      previous &&
      (previous.senderId !== message.senderId ||
        Date.parse(message.createdAt) - Date.parse(previous.createdAt) >= GROUP_GAP_MS)
    ) {
      breaksGroup = true;
    }
    items.push({ type: "message", key: message.id, message, firstOfGroup: breaksGroup });
    previous = message;
  }
  return items;
}
