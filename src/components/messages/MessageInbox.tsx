'use client';

import { useRef, useState } from 'react';
import { Mail, MailOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { UserMessage } from '@/lib/messages';
import { MessageContent, MessageList } from './MessageContent';

export function MessageInbox({ userId, messages }: { userId: string; messages: UserMessage[] }) {
  const t = useTranslations('inbox');
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [confirmedIds, setConfirmedIds] = useState<string[]>([]);
  const items = messages.map((message) =>
    confirmedIds.includes(message.id) ? { ...message, confirmed: true } : message,
  );
  const pending = items.filter((message) => !message.confirmed);
  const [view, setView] = useState<string | null>(() => pending[0]?.id ?? null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const selected = items.find((message) => message.id === view);

  function show(next: string | null) {
    setFailed(false);
    setView(next);
  }

  async function confirm() {
    if (!selected || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      const response = await fetch(`/api/messages/${selected.id}`, {
        method: 'PATCH',
        headers: { 'x-message-user': userId },
      });
      if (!response.ok) throw new Error();
      setConfirmedIds((ids) => [...ids, selected.id]);
      show(null);
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button
        variant="outline"
        aria-label={t('title')}
        onClick={() => show(items.length === 1 ? items[0].id : 'list')}
      >
        <Mail />
        <span className="hidden sm:inline">{t('title')}</span>
        {pending.length > 0 && (
          <span className="rounded-full bg-red-600 px-1.5 text-xs text-white">
            {pending.length}
          </span>
        )}
      </Button>
      <Dialog open={view !== null} onOpenChange={(open) => !open && !saving && show(null)}>
        <DialogContent
          className="max-h-[90dvh] grid-rows-[auto_minmax(4rem,1fr)_auto] overflow-y-auto sm:max-w-md"
          initialFocus={heading}
          showCloseButton={!saving}
        >
          <DialogHeader className="min-w-0 gap-3 pr-6">
            <DialogDescription className="flex items-center gap-2">
              <MailOpen className="size-4 text-red-600" />
              {t('sender')}
            </DialogDescription>
            <DialogTitle
              ref={heading}
              tabIndex={-1}
              className="text-xl leading-snug font-semibold wrap-anywhere break-keep outline-none"
            >
              {selected?.title ?? t('title')}
            </DialogTitle>
          </DialogHeader>
          <div key={view} className="min-w-0 overflow-y-auto overscroll-contain">
            {selected ? (
              <MessageContent message={selected} />
            ) : (
              <MessageList messages={items} onSelect={(message) => show(message.id)} />
            )}
          </div>
          <div className="space-y-4">
            {selected && !selected.confirmed && (
              <p className="text-xs text-muted-foreground">{t('confirmHint')}</p>
            )}
            {failed && (
              <p role="alert" className="text-destructive">
                {t('confirmError')}
              </p>
            )}
            <DialogFooter>
              {selected && items.length > 1 && (
                <Button variant="outline" disabled={saving} onClick={() => show('list')}>
                  {t('list')}
                </Button>
              )}
              {selected && !selected.confirmed ? (
                <>
                  <Button variant="ghost" disabled={saving} onClick={() => show(null)}>
                    {t('later')}
                  </Button>
                  <Button disabled={saving} onClick={confirm}>
                    {t(saving ? 'saving' : 'confirm')}
                  </Button>
                </>
              ) : (
                <Button onClick={() => show(null)}>{t('close')}</Button>
              )}
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
