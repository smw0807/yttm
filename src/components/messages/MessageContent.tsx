'use client';

import { ExternalLink, Mail, MailOpen } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { isMessageLink, MESSAGE_LIMITS, type MessageDraft, type UserMessage } from '@/lib/messages';

export function MessageContent({ message }: { message: MessageDraft }) {
  const t = useTranslations('inbox');
  return (
    <div className="min-w-0 space-y-4">
      <p className="leading-relaxed wrap-anywhere break-keep whitespace-pre-wrap">{message.body}</p>
      {message.link && isMessageLink(message.link) && (
        <a
          className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted"
          href={message.link}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t('link')}</span>
            <span className="block text-xs wrap-anywhere text-muted-foreground">
              {new URL(message.link).host}
            </span>
          </span>
          <ExternalLink className="size-4 shrink-0" />
        </a>
      )}
    </div>
  );
}

export function MessageList({
  messages,
  onSelect,
}: {
  messages: UserMessage[];
  onSelect: (message: UserMessage) => void;
}) {
  const t = useTranslations('inbox');
  const locale = useLocale();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <ul className="min-w-0 divide-y rounded-lg border">
      {messages.map((message) => (
        <li key={message.id}>
          <button
            className="flex w-full items-center gap-3 rounded-lg p-3 text-left hover:bg-muted"
            onClick={() => onSelect(message)}
          >
            {message.confirmed ? (
              <MailOpen className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <Mail className="size-4 shrink-0 text-red-600" />
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{message.title}</span>
              <span className="text-xs text-muted-foreground">
                {date.format(message.createdAt)}
              </span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {t(message.confirmed ? 'confirmed' : 'pending')}
            </span>
          </button>
        </li>
      ))}
      {messages.length === MESSAGE_LIMITS.history && (
        <li className="p-3 text-center text-xs text-muted-foreground">
          {t('recent', { count: MESSAGE_LIMITS.history })}
        </li>
      )}
    </ul>
  );
}
