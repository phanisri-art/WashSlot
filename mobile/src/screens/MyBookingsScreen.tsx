import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge, Card, Empty, ErrorBanner, Loading, Muted, Screen } from '../components/ui';
import { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import { Booking } from '../types';
import { useLoad } from '../useLoad';
import { fmtRange } from '../utils';

export default function MyBookingsScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming');
  const { data, error, loading, refreshing, reload, refresh } = useLoad<Booking[]>(`/bookings/mine/${tab}`);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['upcoming', 'history'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={{ flex: 1, padding: 10, borderRadius: 10, alignItems: 'center', backgroundColor: tab === t ? colors.primary : colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ color: tab === t ? '#fff' : colors.text, fontWeight: '700' }}>{t === 'upcoming' ? 'Upcoming' : 'History'}</Text>
          </Pressable>
        ))}
      </View>
      <ErrorBanner message={error} onRetry={reload} />
      {loading && !data ? <Loading /> : null}
      {data && data.length === 0 ? <Empty title={tab === 'upcoming' ? 'No upcoming bookings' : 'No past bookings'} hint="Pick a machine and book a slot from the Machines tab." /> : null}
      {(data ?? []).map((b) => (
        <Card key={b.id} onPress={() => nav.navigate('BookingDetails', { id: b.id })}>
          <Text style={{ fontWeight: '700', fontSize: 16, color: colors.text }}>{b.machine.name}</Text>
          <Muted>{fmtRange(b.startsAt, b.endsAt)}</Muted>
          <Badge status={b.status} />
        </Card>
      ))}
    </Screen>
  );
}
