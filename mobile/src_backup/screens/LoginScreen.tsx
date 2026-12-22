import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useAuth } from '../AuthContext';
import { Button, ErrorBanner, Screen, TextField } from '../components/ui';
import { RootStackParamList } from '../navigation';
import { colors } from '../theme';

export default function LoginScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Login'>) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const emailErr = touched && !/^\S+@\S+\.\S+$/.test(email) ? 'Enter a valid email' : null;
  const pwErr = touched && password.length === 0 ? 'Enter your password' : null;

  async function submit() {
    setTouched(true);
    if (!/^\S+@\S+\.\S+$/.test(email) || !password) return;
    setBusy(true);
    setError(null);
    try { await login(email, password); }
    catch (e) { setError(e instanceof Error ? e.message : 'Login failed'); }
    finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ alignItems: 'center', marginTop: 56, marginBottom: 16 }}>
          <Text style={{ fontSize: 56 }}>🧺</Text>
          <Text style={{ fontSize: 30, fontWeight: '800', color: colors.text }}>WashSlot</Text>
          <Text style={{ color: colors.muted }}>Book your laundry slot. Skip the queue.</Text>
        </View>
        <ErrorBanner message={error} />
        <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" error={emailErr} />
        <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" error={pwErr} />
        <Button title="Sign in" onPress={submit} loading={busy} />
        <Button title="Create an account" variant="ghost" onPress={() => navigation.navigate('Register')} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
