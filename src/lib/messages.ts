export const MESSAGE_LIMITS = { title: 80, body: 2000, link: 2048, history: 20 } as const;

export type MessageDraft = {
  title: string;
  body: string;
  link: string;
};

export type UserMessage = MessageDraft & {
  id: string;
  createdAt: number;
  confirmed: boolean;
};

export function isMessageId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
}

export function isMessageLink(value: string): boolean {
  if (!value) return true;
  if (value.length > MESSAGE_LIMITS.link || !/^https:\/\//i.test(value) || /[\s\\]/.test(value)) {
    return false;
  }
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

export function parseMessageDraft(value: unknown): MessageDraft | null {
  if (!value || typeof value !== 'object') return null;
  const { title, body, link = '' } = value as Record<string, unknown>;
  if (typeof title !== 'string' || typeof body !== 'string' || typeof link !== 'string')
    return null;
  const draft = { title: title.trim(), body: body.trim(), link: link.trim() };
  if (
    !draft.title ||
    draft.title.length > MESSAGE_LIMITS.title ||
    /[\r\n]/.test(draft.title) ||
    !draft.body ||
    draft.body.length > MESSAGE_LIMITS.body ||
    !isMessageLink(draft.link)
  )
    return null;
  return draft;
}
