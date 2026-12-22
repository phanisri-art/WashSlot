import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { post } from './api';

/**
 * Registers the device's native push token (FCM on Android) with the backend.
 * Requires a development build with google-services.json; in Expo Go this silently
 * does nothing and the in-app Notifications screen (polled) still works.
 */
export async function registerForPush(): Promise<void> {
  try {
    if (!Device.isDevice) return;
    const perm = await Notifications.requestPermissionsAsync();
    if (perm.status !== 'granted') return;
    const token = await Notifications.getDevicePushTokenAsync();
    if (typeof token.data === 'string' && token.data.length > 10) await post('/notifications/devices', { token: token.data });
  } catch {
    /* push is optional */
  }
}
