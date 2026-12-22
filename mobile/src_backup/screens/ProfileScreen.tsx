import React, { useState } from 'react';
import { Alert } from 'react-native';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { Button, Card, ErrorBanner, H2, Muted, Screen, TextField } from '../components/ui';
import { User } from '../types';

export default function ProfileScreen() {
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [room, setRoom] = useState(user?.roomNumber ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (name.trim().length < 2) return setError('Name must be at least 2 characters');
    setBusy(true);
    setError(null);
    try {
      setUser(await api<User>('/auth/me', { method: 'PATCH', body: JSON.stringify({ name, roomNumber: room }) }));
      Alert.alert('Profile updated');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save'); }
    finally { setBusy(false); }
  }

  return (
    <Screen>
      <Card><H2>{user?.email}</H2><Muted>Role: {user?.role}</Muted></Card>
      <ErrorBanner message={error} />
      <TextField label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
      <TextField label="Room number" value={room} onChangeText={setRoom} />
      <Button title="Save changes" onPress={save} loading={busy} />
      <Button title="Log out" variant="danger" onPress={() => Alert.alert('Log out?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', style: 'destructive', onPress: () => void logout() }])} />
    </Screen>
  );
}
