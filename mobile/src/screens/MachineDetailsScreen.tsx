import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { post } from '../api';
import { Card, Empty, ErrorBanner, H2, Loading, Muted, Screen } from '../components/ui';
import { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import { PublicConfig, Slot } from '../types';
import { useLoad } from '../useLoad';
import { dayChip, fmtTime, hostelDate } from '../utils';

type Props = NativeStackScreenProps<RootStackParamList, 'MachineDetails'>;

export default function MachineDetailsScreen({ route, navigation }: Props) {
  const { machineId, machineName } = route.params;
  const cfg = useLoad<PublicConfig>('/config');
  const tz = cfg.data?.timezoneOffsetMinutes ?? 330;
  const horizon = cfg.data?.bookingHorizonDays ?? 7;
  const [offset, setOffset] = useState(0);
  const date = hostelDate(offset, tz);
  const slots = useLoad<Slot[]>(cfg.data ? `/machines/${machineId}/slots?date=${date}` : null);
  const [error, setError] = useState<string | null>(null);

  async function joinWaitlist(slot: Slot) {
    try {
      await post('/waitlist', { machineId, startsAt: slot.startsAt });
      Alert.alert('You are on the waiting list', "We'll notify you and book it automatically if the slot is released.");
      slots.reload();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not join the waiting list'); }
  }

  function onSlot(slot: Slot) {
    setError(null);
    if (slot.bookedByMe && slot.myBookingId) return navigation.navigate('BookingDetails', { id: slot.myBookingId });
    if (slot.status === 'AVAILABLE') return navigation.navigate('ConfirmBooking', { machineId, machineName, startsAt: slot.startsAt, endsAt: slot.endsAt });
    if (slot.status === 'BOOKED') {
      if (slot.myWaitlistEntryId) return Alert.alert('Already waiting', 'You are on the waiting list for this slot. Manage it under Waiting list.');
      return Alert.alert('Slot taken', 'Join the waiting list? If the booking is cancelled you will get the slot automatically.', [
        { text: 'Not now', style: 'cancel' }, { text: 'Join waiting list', onPress: () => void joinWaitlist(slot) },
      ]);
    }
    Alert.alert(slot.status === 'UNAVAILABLE' ? 'Machine unavailable' : 'Past slot', slot.status === 'UNAVAILABLE' ? 'This machine is under maintenance for this time.' : 'This slot has already started.');
  }

  const colorFor = (s: Slot) => (s.bookedByMe ? colors.teal : s.status === 'AVAILABLE' ? colors.green : s.status === 'BOOKED' ? colors.primary : colors.gray);

  return (
    <Screen onRefresh={slots.refresh} refreshing={slots.refreshing}>
      <H2>Select a date</H2>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {Array.from({ length: horizon + 1 }, (_, i) => i).map((i) => {
          const chip = dayChip(hostelDate(i, tz));
          const active = i === offset;
          return (
            <Pressable key={i} onPress={() => setOffset(i)} style={{ width: 56, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: active ? colors.primary : colors.surface, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ color: active ? '#fff' : colors.muted, fontSize: 12 }}>{chip.top}</Text>
              <Text style={{ color: active ? '#fff' : colors.text, fontSize: 18, fontWeight: '700' }}>{chip.bottom}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <H2>Available slots</H2>
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <Muted>🟩 free</Muted><Muted>🟦 booked</Muted><Muted>🟦 mine (teal)</Muted><Muted>⬜ unavailable</Muted>
      </View>
      <ErrorBanner message={error ?? slots.error} onRetry={slots.reload} />
      {slots.loading && !slots.data ? <Loading /> : null}
      {slots.data && slots.data.length === 0 ? <Empty title="No slots for this day" /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(slots.data ?? []).map((slot) => (
          <Pressable key={slot.startsAt} onPress={() => onSlot(slot)} style={{ width: '31%', opacity: slot.status === 'PAST' ? 0.4 : 1 }}>
            <Card style={{ alignItems: 'center', paddingVertical: 12, borderColor: colorFor(slot), borderWidth: 2 }}>
              <Text style={{ fontWeight: '700', color: colors.text }}>{fmtTime(slot.startsAt)}</Text>
              <Text style={{ fontSize: 11, color: colorFor(slot), fontWeight: '700' }}>
                {slot.bookedByMe ? 'YOURS' : slot.status === 'AVAILABLE' ? 'FREE' : slot.status === 'BOOKED' ? (slot.waitlistCount ? `WAIT ${slot.waitlistCount}` : 'BOOKED') : slot.status === 'PAST' ? 'PAST' : 'N/A'}
              </Text>
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}
