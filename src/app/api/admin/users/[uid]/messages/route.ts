import { NextRequest, NextResponse } from 'next/server';
import { adminAuth, getSessionUser, isAdmin } from '@/lib/firebase/admin';
import { getUserMessages, sendUserMessage } from '@/lib/firebase/user-messages';
import { isMessageId, parseMessageDraft } from '@/lib/messages';

type Context = { params: Promise<{ uid: string }> };

async function authorize({ params }: Context) {
  const user = await getSessionUser();
  if (!user || !isAdmin(user.uid)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const { uid } = await params;
  if (!uid || uid.length > 128 || uid.includes('/') || uid === '.' || uid === '..') {
    return NextResponse.json({ error: 'Invalid recipient' }, { status: 400 });
  }
  return uid;
}

export async function GET(_request: NextRequest, context: Context) {
  const uid = await authorize(context);
  if (typeof uid !== 'string') return uid;
  try {
    const messages = await getUserMessages(uid);
    return NextResponse.json({ messages }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not load messages' }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: Context) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const uid = await authorize(context);
  if (typeof uid !== 'string') return uid;

  const raw = await request.text();
  if (raw.length > 16_384) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const draft = parseMessageDraft(payload);
  if (!draft || !isMessageId(payload.id)) {
    return NextResponse.json({ error: 'Invalid message' }, { status: 400 });
  }

  try {
    const recipient = await adminAuth.getUser(uid);
    if (!recipient.email || recipient.disabled) {
      return NextResponse.json({ error: 'Unavailable recipient' }, { status: 404 });
    }
    const result = await sendUserMessage(uid, payload.id, draft);
    if (result === 'conflict') {
      return NextResponse.json({ error: 'Message already exists' }, { status: 409 });
    }
    return NextResponse.json({ ok: true }, { status: result === 'sent' ? 201 : 200 });
  } catch (error) {
    if ((error as { code?: string })?.code === 'auth/user-not-found') {
      return NextResponse.json({ error: 'Unavailable recipient' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Could not send message' }, { status: 503 });
  }
}
