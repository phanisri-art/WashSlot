import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../AuthContext';
import { Badge, Button, Card, Empty, ErrorBanner, H1, H2, Muted, Screen } from '../components/ui';
import { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import { Booking, Machine, PublicConfig, Recommended } from '../types';
import { useLoad } from '../useLoad';
import { fmtRange, hostelDate } from '../utils';

export default function HomeScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const cfg = useLoad<PublicConfig>('/config');
  const upcoming = useLoad<Booking[]>('/bookings/mine/upcoming');
  const machines = useLoad<Machine[]>('/machines');
  const tz = cfg.data?.timezoneOffsetMinutes ?? 330;
  const rec = useLoad<Recommended[]>(cfg.data ? `/slots/recommended?date=${hostelDate(1, tz)}` : null);

  const next = upcoming.data?.[0];
  const error = upcoming.error ?? machines.error;

  return (
    <Screen onRefresh={() => { upcoming.refresh(); machines.refresh(); }} refreshing={upcoming.refreshing}>
      <H1>Hi {user?.name.split(' ')[0]} 👋</H1>
      <ErrorBanner message={error} onRetry={() => { upcoming.reload(); machines.reload(); }} />

      <Card>
        <H2>Next booking</H2>
        {next ? (
          <Pressable onPress={() => nav.navigate('BookingDetails', { id: next.id })} style={{ gap: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>{next.machine.name}</Text>
            <Muted>{fmtRange(next.startsAt, next.endsAt)}</Muted>
            <Badge status={next.status} />
          </Pressable>
        ) : (
          <Muted>No upcoming bookings.</Muted>
        )}
      </Card>

      <Button title="Book a slot" onPress={() => (nav as any).navigate('Main', { screen: 'Machines' })} variant="primary" />

      <Card>
        <H2>Machines right now</H2>
        {(machines.data ?? []).map((m) => (
          <Pressable key={m.id} onPress={() => nav.navigate('MachineDetails', { machineId: m.id, machineName: m.name })} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
            <Text style={{ color: colors.text, fontSize: 16 }}>{m.name}</Text>
            <Badge status={m.effectiveStatus} />
          </Pressable>
        ))}
      </Card>

      <Card>
        <H2>Quiet slots tomorrow</H2>
        {rec.data && rec.data.length > 0 ? (
          rec.data.slice(0, 3).map((r) => (
            <Pressable key={r.machineId + r.startsAt} onPress={() => nav.navigate('ConfirmBooking', { machineId: r.machineId, machineName: r.machineName ?? 'Machine', startsAt: r.startsAt, endsAt: r.endsAt })} style={{ paddingVertical: 4 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>{r.machineName} · {fmtRange(r.startsAt, r.endsAt)}</Text>
              <Muted>{r.reason}</Muted>
            </Pressable>
          ))
        ) : rec.loading ? <Muted>Loading suggestions...</Muted> : <Empty title="No suggestions" />}
      </Card>

      <Button title="My waiting list" variant="ghost" onPress={() => nav.navigate('Waitlist')} />
      <View style={{ height: 8 }} />
    </Screen>
  );
}
