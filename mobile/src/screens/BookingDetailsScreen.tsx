import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import { post } from '../api';
import { Badge, Button, Card, ErrorBanner, H2, Loading, Muted, Screen } from '../components/ui';
import { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import { Booking } from '../types';
import { useLoad } from '../useLoad';
import { fmtRange, fmtTime } from '../utils';

export default function BookingDetailsScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'BookingDetails'>) {
  const { id, justBooked } = route.params;
  const { data: b, error, loading, reload } = useLoad<Booking>(`/bookings/${id}`);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function act(path: string, okMessage: string) {
    setBusy(true);
    setActionError(null);
    try {
      await post(path);
      Alert.alert(okMessage);
      reload();
    } catch (e) { setActionError(e instanceof Error ? e.message : 'Action failed'); }
    finally { setBusy(false); }
  }

  const confirmCancel = () =>
    Alert.alert('Cancel booking?', 'The slot will be released for other students.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel booking', style: 'destructive', onPress: () => void act(`/bookings/${id}/cancel`, 'Booking cancelled') },
    ]);

  return (
    <Screen>
      {justBooked ? (
        <Card style={{ backgroundColor: '#dcfce7', borderColor: '#86efac' }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#166534' }}>✅ Booking confirmed!</Text>
        </Card>
      ) : null}
      <ErrorBanner message={error ?? actionError} onRetry={reload} />
      {loading && !b ? <Loading /> : null}
      {b ? (
        <>
          <Card>
            <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>{b.machine.name}</Text>
            <Text style={{ fontSize: 16, color: colors.text }}>{fmtRange(b.startsAt, b.endsAt)}</Text>
            <Badge status={b.status} />
          </Card>
          {b.status === 'CONFIRMED' && b.checkInWindow ? (
            <Card>
              <H2>Check in</H2>
              <Muted>Check-in is open from {fmtTime(b.checkInWindow.opensAt)} to {fmtTime(b.checkInWindow.closesAt)}. After that the slot is released.</Muted>
              <Button title="I'm at the machine - check in" onPress={() => void act(`/bookings/${id}/check-in`, 'Checked in. Enjoy!')} loading={busy} />
            </Card>
          ) : null}
          {b.status === 'CONFIRMED' ? <Button title="Cancel booking" variant="danger" onPress={confirmCancel} disabled={busy} /> : null}
          {b.status === 'NO_SHOW' ? <Muted>This booking expired because you did not check in on time.</Muted> : null}
          <Button title="Back to bookings" variant="ghost" onPress={() => navigation.navigate('Main')} />
        </>
      ) : null}
    </Screen>
  );
}
