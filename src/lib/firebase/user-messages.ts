import 'server-only';

import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from './admin';
import { MESSAGE_LIMITS, type MessageDraft, type UserMessage } from '@/lib/messages';

function inbox(uid: string) {
  if (!uid || uid.includes('/') || uid === '.' || uid === '..') throw new Error('Invalid UID');
  return adminDb.collection('_userMessages').doc(uid).collection('inbox');
}

export async function getUserMessages(uid: string): Promise<UserMessage[]> {
  const snapshot = await inbox(uid)
    .orderBy('createdAt', 'desc')
    .limit(MESSAGE_LIMITS.history)
    .get();
  return snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      title: data.title,
      body: data.body,
      link: data.link,
      createdAt: data.createdAt.toMillis(),
      confirmed: data.confirmedAt != null,
    };
  });
}

export async function sendUserMessage(uid: string, id: string, draft: MessageDraft) {
  const ref = inbox(uid).doc(id);
  return adminDb.runTransaction(async (transaction) => {
    // A retry after a lost response must not send twice or reset confirmation.
    const existing = (await transaction.get(ref)).data();
    if (existing) {
      return existing.title === draft.title &&
        existing.body === draft.body &&
        existing.link === draft.link
        ? 'duplicate'
        : 'conflict';
    }
    transaction.create(ref, {
      ...draft,
      createdAt: FieldValue.serverTimestamp(),
      confirmedAt: null,
    });
    return 'sent';
  });
}

export async function confirmUserMessage(uid: string, id: string) {
  const ref = inbox(uid).doc(id);
  return adminDb.runTransaction(async (transaction) => {
    const message = await transaction.get(ref);
    if (!message.exists) return false;
    if (!message.get('confirmedAt')) {
      transaction.update(ref, { confirmedAt: FieldValue.serverTimestamp() });
    }
    return true;
  });
}
