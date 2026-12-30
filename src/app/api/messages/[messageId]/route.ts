import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/firebase/admin';
import { confirmUserMessage } from '@/lib/firebase/user-messages';
import { isMessageId } from '@/lib/messages';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ messageId: string }> },
) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.isAnonymous || request.headers.get('x-message-user') !== user.uid) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const { messageId } = await params;
  if (!isMessageId(messageId)) {
    return NextResponse.json({ error: 'Invalid message ID' }, { status: 400 });
  }

  try {
    const found = await confirmUserMessage(user.uid, messageId);
    if (!found) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Could not confirm message' }, { status: 503 });
  }
}
