import { type Href, router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { Delayed, NotebookMessage, NotebookPage } from '@/features/notes/components/notebook-page';
import { PageTree } from '@/features/notes/components/page-tree';
import { ScreenLoader } from '@/components/screen-loader';
import { pageHref, pickStartPage, useNotebookContext } from '@/features/notes/notebook-context';
import { t, useLocale } from '@/i18n';

let phoneListScroll = 0;

export function NotebookScreen({ pageId }: { pageId: string | null }) {
  useLocale();
  const { userId, pages, loadFailed, reload, isDesktop, addPage } = useNotebookContext();
  const startId = !pageId && isDesktop && pages ? pickStartPage(userId, pages) : null;

  useEffect(() => {
    if (startId) router.replace(pageHref(startId) as Href);
  }, [startId]);

  if (pageId) return <NotebookPage key={pageId} pageId={pageId} />;
  if (!pages) {
    return loadFailed ? (
      <NotebookMessage
        text={t('Не удалось загрузить страницы')}
        action={t('Повторить')}
        onAction={() => void reload()}
      />
    ) : (
      <Delayed>
        <ScreenLoader />
      </Delayed>
    );
  }
  if (pages.length === 0) {
    return (
      <NotebookMessage
        text={t('Здесь пока пусто')}
        action={t('Новая страница')}
        onAction={() => addPage(null)}
      />
    );
  }
  return isDesktop ? null : <PhoneList />;
}

function PhoneList() {
  const scrollRef = useRef(phoneListScroll);
  useEffect(
    () => () => {
      phoneListScroll = scrollRef.current;
    },
    [],
  );
  return (
    <View style={{ flex: 1 }}>
      <PageTree scrollRef={scrollRef} />
    </View>
  );
}
