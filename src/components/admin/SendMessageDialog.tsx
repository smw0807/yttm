'use client';

import { useEffect, useState } from 'react';
import { CheckCircle, History, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { MessageContent, MessageList } from '@/components/messages/MessageContent';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { AdminUserRow } from '@/lib/firebase/admin-stats';
import { isMessageLink, MESSAGE_LIMITS, parseMessageDraft, type UserMessage } from '@/lib/messages';

type Screen = 'compose' | 'preview' | 'sent' | 'history';

function SentMessages({ endpoint, onBack }: { endpoint: string; onBack: () => void }) {
  const t = useTranslations('admin.messages');
  const [messages, setMessages] = useState<UserMessage[] | null>(null);
  const [selected, setSelected] = useState<UserMessage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error();
        setMessages((await response.json()).messages);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [endpoint]);

  return (
    <>
      {failed && (
        <p role="alert" className="text-destructive">
          {t('historyError')}
        </p>
      )}
      {!failed && !messages && <p role="status">{t('loading')}</p>}
      {messages?.length === 0 && <p>{t('empty')}</p>}
      {selected && (
        <div className="min-w-0 space-y-3">
          <h3 className="text-base font-semibold wrap-anywhere">{selected.title}</h3>
          <MessageContent message={selected} />
        </div>
      )}
      {!selected && messages && messages.length > 0 && (
        <MessageList messages={messages} onSelect={setSelected} />
      )}
      <DialogFooter>
        <Button variant="outline" onClick={() => (selected ? setSelected(null) : onBack())}>
          {t(selected ? 'history' : 'compose')}
        </Button>
      </DialogFooter>
    </>
  );
}

export function SendMessageDialog({
  recipient,
  onClose,
}: {
  recipient: AdminUserRow;
  onClose: () => void;
}) {
  const t = useTranslations('admin.messages');
  const [screen, setScreen] = useState<Screen>('compose');
  const [draft, setDraft] = useState({ title: '', body: '', link: '' });
  const [id, setId] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endpoint = `/api/admin/users/${encodeURIComponent(recipient.uid)}/messages`;
  const message = parseMessageDraft(draft);
  const invalidLink = !isMessageLink(draft.link.trim());

  async function send() {
    if (!message || sending || !id) return;
    setSending(true);
    setError('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...message }),
      });
      if (!response.ok) {
        setError(t(response.status === 404 ? 'unavailable' : 'sendError'));
        return;
      }
      setScreen('sent');
    } catch {
      setError(t('sendError'));
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !sending && onClose()}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        showCloseButton={!sending}
      >
        <DialogHeader className="min-w-0 pr-6">
          <DialogTitle className="flex items-center gap-2 text-lg">
            {screen === 'sent' && <CheckCircle className="size-5 text-green-600" />}
            {t(screen)}
          </DialogTitle>
          <DialogDescription className="flex flex-wrap items-baseline gap-x-1.5 wrap-anywhere">
            {recipient.name && (
              <span className="font-medium text-foreground">{recipient.name}</span>
            )}
            <span>{recipient.email}</span>
          </DialogDescription>
        </DialogHeader>

        {screen === 'compose' && (
          <>
            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span className="break-keep">{t('delivery')}</span>
              <Button variant="outline" size="sm" onClick={() => setScreen('history')}>
                <History />
                {t('history')}
              </Button>
            </div>
            <label className="grid gap-1.5">
              {t('title')}
              <Input
                value={draft.title}
                maxLength={MESSAGE_LIMITS.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="flex justify-between">
                {t('body')}
                <span className="text-xs text-muted-foreground" aria-hidden="true">
                  {draft.body.length} / {MESSAGE_LIMITS.body}
                </span>
              </span>
              <Textarea
                className="max-h-60 min-h-36 resize-y"
                value={draft.body}
                maxLength={MESSAGE_LIMITS.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              />
            </label>
            <label className="grid gap-1.5">
              {t('link')}
              <Input
                type="url"
                inputMode="url"
                placeholder="https://"
                value={draft.link}
                maxLength={MESSAGE_LIMITS.link}
                aria-invalid={invalidLink}
                onChange={(e) => setDraft({ ...draft, link: e.target.value })}
              />
            </label>
            {invalidLink && (
              <p role="alert" className="text-destructive">
                {t('invalidLink')}
              </p>
            )}
          </>
        )}

        {screen === 'preview' && message && (
          <>
            <p className="break-keep text-muted-foreground">{t('review')}</p>
            <div className="min-w-0 space-y-3 rounded-xl border p-4">
              <h3 className="text-base font-semibold wrap-anywhere">{message.title}</h3>
              <MessageContent message={message} />
            </div>
          </>
        )}
        {screen === 'sent' && <p role="status">{t('sentHint')}</p>}
        {screen === 'history' && (
          <SentMessages endpoint={endpoint} onBack={() => setScreen('compose')} />
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}

        {screen !== 'history' && (
          <DialogFooter>
            {screen === 'compose' && (
              <>
                <Button variant="outline" onClick={onClose}>
                  {t('cancel')}
                </Button>
                <Button
                  disabled={!message}
                  onClick={() => {
                    setId(crypto.randomUUID());
                    setScreen('preview');
                  }}
                >
                  {t('preview')}
                </Button>
              </>
            )}
            {screen === 'preview' && (
              <>
                <Button
                  variant="outline"
                  disabled={sending}
                  onClick={() => {
                    setScreen('compose');
                    setError('');
                  }}
                >
                  {t('edit')}
                </Button>
                <Button onClick={send} disabled={sending}>
                  <Send />
                  {t(sending ? 'sending' : 'send')}
                </Button>
              </>
            )}
            {screen === 'sent' && <Button onClick={onClose}>{t('close')}</Button>}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
