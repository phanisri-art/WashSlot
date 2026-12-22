import React, { useEffect } from 'react';
import { Pressable, Text } from 'react-native';
import { api, post } from '../api';
import { Button, Card, Empty, ErrorBanner, Loading, Muted, Screen } from '../components/ui';
import { colors } from '../theme';
import { AppNotification } from '../types';
import { useLoad } from '../useLoad';
import { fmtDay, fmtTime } from '../utils';

export default function NotificationsScreen() {
  const { data, error, loading, refreshing, reload, refresh } = useLoad<AppNotification[]>('/notifications');

  // Light polling keeps in-app notifications fresh even without push credentials.
  useEffect(() => {
    const t = setInterval(() => reload(), 20_000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const unread = (data ?? []).filter((n) => !n.readAt).length;
  const markRead = async (n: AppNotification) => {
    if (n.readAt) return;
    try { await api(`/notifications/${n.id}/read`, { method: 'PATCH' }); reload(); } catch { /* ignore */ }
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <ErrorBanner message={error} onRetry={reload} />
      {unread > 0 ? <Button title={`Mark all ${unread} as read`} variant="ghost" onPress={async () => { await post('/notifications/read-all'); reload(); }} /> : null}
      {loading && !data ? <Loading /> : null}
      {data && data.length === 0 ? <Empty title="No notifications yet" hint="Booking confirmations, reminders and waiting-list updates appear here." /> : null}
      {(data ?? []).map((n) => (
        <Pressable key={n.id} onPress={() => markRead(n)}>
          <Card style={n.readAt ? undefined : { borderColor: colors.primary, borderWidth: 2 }}>
            <Text style={{ fontWeight: '700', color: colors.text }}>{n.title}</Text>
            <Text style={{ color: colors.text }}>{n.body}</Text>
            <Muted>{fmtDay(n.createdAt)} {fmtTime(n.createdAt)}</Muted>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
