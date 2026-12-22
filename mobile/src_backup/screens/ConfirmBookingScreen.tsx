import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { post } from '../api';
import { Button, Card, ErrorBanner, H2, Muted, Screen } from '../components/ui';
import { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import { Booking, PublicConfig } from '../types';
import { useLoad } from '../useLoad';
import { fmtRange } from '../utils';

export default function ConfirmBookingScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'ConfirmBooking'>) {
  const { machineId, machineName, startsAt, endsAt } = route.params;
  const cfg = useLoad<PublicConfig>('/config');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const b = await post<Booking>('/bookings', { machineId, startsAt });
      navigation.replace('BookingDetails', { id: b.id, justBooked: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Booking failed');
    } finally { setBusy(false); }
  }

  return (
    <Screen>
      <Card>
        <H2>Review your booking</H2>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>{machineName}</Text>
        <Text style={{ fontSize: 16, color: colors.text }}>{fmtRange(startsAt, endsAt)}</Text>
        {cfg.data ? <Muted>Check in within {cfg.data.checkinGraceMinutes} minutes of the start time, otherwise the slot is released.</Muted> : null}
      </Card>
      <ErrorBanner message={error} />
      <Button title="Confirm booking" onPress={confirm} loading={busy} />
      <Button title="Back" variant="ghost" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
