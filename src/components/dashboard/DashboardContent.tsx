'use client';

import { useTranslations } from 'next-intl';
import { AddVideoDialog } from '@/components/videos/AddVideoDialog';
import { CollectionDetailDialog } from '@/components/collections/CollectionDetailDialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';
import { AdBanner } from '@/components/ads/AdBanner';
import { DashboardCollectionsSection } from '@/components/dashboard/DashboardCollectionsSection';
import { DashboardVideosSection } from '@/components/dashboard/DashboardVideosSection';
import { useCollectionDialogs } from '@/hooks/useCollectionDialogs';
import { OnboardingGuide } from '@/components/onboarding/OnboardingGuide';
import { MetricsPreference } from '@/components/onboarding/MetricsPreference';
import { MessageInbox } from '@/components/messages/MessageInbox';
import type { UserMessage } from '@/lib/messages';
import type { CollectionWithId, VideoWithId } from '@/types';

interface Props {
  initialVideos: VideoWithId[];
  initialCollections: CollectionWithId[];
  userId: string;
  messages: UserMessage[] | null;
}

export function DashboardContent({ initialVideos, initialCollections, userId, messages }: Props) {
  const t = useTranslations('dashboard');
  const tc = useTranslations('collections');
  const collectionDialogs = useCollectionDialogs();

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <div className="flex items-center gap-2">
          {messages && messages.length > 0 && (
            <MessageInbox key={`${userId}:${messages[0].id}`} userId={userId} messages={messages} />
          )}
          <Button onClick={collectionDialogs.openAdd}>{t('addVideo')}</Button>
        </div>
      </div>
      {messages === null && (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          {t('messagesUnavailable')}
        </p>
      )}

      <OnboardingGuide onAddVideo={collectionDialogs.openAdd} videoId={initialVideos[0]?.id} />

      {(initialVideos.length > 0 || initialCollections.length > 0) && (
        <AdBanner className="mb-6 w-full overflow-hidden" />
      )}

      <DashboardVideosSection
        videos={initialVideos}
        title={t('myVideos')}
        viewAllLabel={t('viewAll')}
        emptyMessage={t('noVideos')}
        addButtonLabel={t('addYouTubeVideo')}
        onAddClick={collectionDialogs.openAdd}
        onChanged={collectionDialogs.refresh}
      />

      <DashboardCollectionsSection
        collections={initialCollections}
        videos={initialVideos}
        title={t('collections')}
        viewAllLabel={t('viewAll')}
        emptyMessage={t('noCollections')}
        createLabel={t('createCollection')}
        onSelect={collectionDialogs.selectCollection}
        onDelete={collectionDialogs.requestDelete}
      />

      <AddVideoDialog
        open={collectionDialogs.addOpen}
        onClose={collectionDialogs.closeAdd}
        onAdded={collectionDialogs.refresh}
      />
      <MetricsPreference />

      {collectionDialogs.selectedCollection && (
        <CollectionDetailDialog
          open={!!collectionDialogs.selectedCollection}
          onClose={collectionDialogs.closeDetail}
          collection={collectionDialogs.selectedCollection}
          allVideos={initialVideos}
        />
      )}

      <ConfirmDialog
        open={!!collectionDialogs.deleteTargetId}
        title={tc('confirmDeleteTitle')}
        description={tc('confirmDeleteDesc')}
        confirmLabel={tc('confirmDeleteTitle')}
        onConfirm={collectionDialogs.confirmDelete}
        onCancel={collectionDialogs.cancelDelete}
      />
    </div>
  );
}
