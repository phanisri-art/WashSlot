import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Text } from 'react-native';
import { Badge, Card, Empty, ErrorBanner, Loading, Muted, Screen } from '../components/ui';
import { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import { Machine } from '../types';
import { useLoad } from '../useLoad';

export default function MachinesScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { data, error, loading, refreshing, reload, refresh } = useLoad<Machine[]>('/machines');
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <ErrorBanner message={error} onRetry={reload} />
      {loading && !data ? <Loading /> : null}
      {data && data.length === 0 ? <Empty title="No machines" hint="Ask your hostel admin to add machines." /> : null}
      {(data ?? []).map((m) => (
        <Card key={m.id} onPress={() => nav.navigate('MachineDetails', { machineId: m.id, machineName: m.name })}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>{m.name}</Text>
          {m.location ? <Muted>{m.location}</Muted> : null}
          <Badge status={m.effectiveStatus} />
        </Card>
      ))}
    </Screen>
  );
}
