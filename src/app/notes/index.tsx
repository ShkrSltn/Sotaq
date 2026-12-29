import { useLocalSearchParams } from 'expo-router';

import { NotebookScreen } from '@/features/notes/components/notebook-screen';

export default function NotesScreen() {
  const { page } = useLocalSearchParams<{ page?: string }>();
  return <NotebookScreen pageId={typeof page === 'string' ? page : null} />;
}
