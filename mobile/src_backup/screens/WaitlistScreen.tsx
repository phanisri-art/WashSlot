import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import { api } from '../api';
import { Button, Card, Empty, ErrorBanner, Loading, Muted, Screen } from '../components/ui';
import { colors } from '../theme';
import { WaitlistItem } from '../types';
import { useLoad } from '../useLoad';
import { fmtRange } from '../utils';

export default function WaitlistScreen() {
  const { data, error, loading, refreshing, reload, refresh } = useLoad<WaitlistItem[]>('/waitlist/mine');
  const [actionError, setActionError] = useState<string | null>(null);

  const leave = (id: string) =>
    Alert.alert('Leave waiting list?', undefined, [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Leave', style: 'destructive',
        onPress: async () => {
          try { await api(`/waitlist/${id}`, { method: 'DELETE' }); reload(); }
          catch (e) { setActionError(e instanceof Error ? e.message : 'Could not leave'); }
        },
      },
    ]);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <ErrorBanner message={error ?? actionError} onRetry={reload} />
      {loading && !data ? <Loading /> : null}
      {data && data.length === 0 ? <Empty title="You are not on any waiting list" hint="If a slot is taken, tap it on the machine screen to join the queue." /> : null}
      {(data ?? []).map((w) => (
        <Card key={w.id}>
          <Text style={{ fontWeight: '700', fontSize: 16, color: colors.text }}>{w.machine?.name}</Text>
          <Muted>{fmtRange(w.startsAt, w.endsAt)}</Muted>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Position in queue: {w.position}</Text>
          <Button title="Leave waiting list" variant="ghost" onPress={() => leave(w.id)} />
        </Card>
      ))}
    </Screen>
  );
}
