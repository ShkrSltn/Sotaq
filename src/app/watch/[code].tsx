import { Redirect, useLocalSearchParams } from 'expo-router';

import { CinemaRoomScreen } from '@/features/cinema/components/cinema-room-screen';

export default function WatchRoomRoute() {
  const params = useLocalSearchParams<{ code?: string; k?: string; key?: string }>();
  const code = typeof params.code === 'string' ? params.code.trim() : '';
  const inviteKey =
    typeof params.k === 'string'
      ? params.k
      : typeof params.key === 'string'
        ? params.key
        : '';

  if (!code || code === '[code]') {
    return <Redirect href="/" />;
  }

  return <CinemaRoomScreen code={code} inviteKey={inviteKey} />;
}
