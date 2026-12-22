import React, { useState } from 'react';
import { useAuth } from '../AuthContext';
import { Button, ErrorBanner, Screen, TextField } from '../components/ui';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [room, setRoom] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const errs = {
    name: touched && name.trim().length < 2 ? 'Enter your name' : null,
    email: touched && !/^\S+@\S+\.\S+$/.test(email) ? 'Enter a valid email' : null,
    password: touched && !(password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password)) ? 'At least 8 characters with a letter and a number' : null,
  };

  async function submit() {
    setTouched(true);
    if (name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email) || !(password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password))) return;
    setBusy(true);
    setError(null);
    try { await register(name, email, password, room); }
    catch (e) { setError(e instanceof Error ? e.message : 'Registration failed'); }
    finally { setBusy(false); }
  }

  return (
    <Screen>
      <ErrorBanner message={error} />
      <TextField label="Full name" value={name} onChangeText={setName} autoCapitalize="words" error={errs.name} />
      <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" error={errs.email} />
      <TextField label="Room number (optional)" value={room} onChangeText={setRoom} />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry error={errs.password} />
      <Button title="Create account" onPress={submit} loading={busy} />
    </Screen>
  );
}
