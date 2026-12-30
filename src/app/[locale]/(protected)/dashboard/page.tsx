import { notFound } from 'next/navigation';
import { getSessionUser } from '@/lib/firebase/admin';
import { getVideosAdmin, getCollectionsAdmin } from '@/lib/firebase/admin-firestore';
import { getUserMessages } from '@/lib/firebase/user-messages';
import { DashboardContent } from '@/components/dashboard/DashboardContent';

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) notFound();

  const [videos, collections, messages] = await Promise.all([
    getVideosAdmin(user.uid),
    getCollectionsAdmin(user.uid),
    user.isAnonymous ? [] : getUserMessages(user.uid).catch(() => null),
  ]);

  return (
    <DashboardContent
      initialVideos={videos}
      initialCollections={collections}
      userId={user.uid}
      messages={messages}
    />
  );
}
