import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { useAuth } from './AuthContext';
import { Loading } from './components/ui';
import { colors } from './theme';
import BookingDetailsScreen from './screens/BookingDetailsScreen';
import ConfirmBookingScreen from './screens/ConfirmBookingScreen';
import HomeScreen from './screens/HomeScreen';
import LoginScreen from './screens/LoginScreen';
import MachineDetailsScreen from './screens/MachineDetailsScreen';
import MachinesScreen from './screens/MachinesScreen';
import MyBookingsScreen from './screens/MyBookingsScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import ProfileScreen from './screens/ProfileScreen';
import RegisterScreen from './screens/RegisterScreen';
import WaitlistScreen from './screens/WaitlistScreen';

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Main: undefined;
  MachineDetails: { machineId: string; machineName: string };
  ConfirmBooking: { machineId: string; machineName: string; startsAt: string; endsAt: string };
  BookingDetails: { id: string; justBooked?: boolean };
  Waitlist: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator();

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  Home: 'home', Machines: 'water', Bookings: 'calendar', Notifications: 'notifications', Profile: 'person',
};

function MainTabs() {
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => <Ionicons name={ICONS[route.name]} size={size} color={color} />,
        tabBarActiveTintColor: colors.primary,
        headerStyle: { backgroundColor: colors.surface },
      })}
    >
      <Tabs.Screen name="Home" component={HomeScreen} />
      <Tabs.Screen name="Machines" component={MachinesScreen} />
      <Tabs.Screen name="Bookings" component={MyBookingsScreen} options={{ title: 'My bookings' }} />
      <Tabs.Screen name="Notifications" component={NotificationsScreen} />
      <Tabs.Screen name="Profile" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />; // splash while the stored session is verified
  return (
    <NavigationContainer>
      <Stack.Navigator>
        {user ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen name="MachineDetails" component={MachineDetailsScreen} options={({ route }) => ({ title: route.params.machineName })} />
            <Stack.Screen name="ConfirmBooking" component={ConfirmBookingScreen} options={{ title: 'Confirm booking' }} />
            <Stack.Screen name="BookingDetails" component={BookingDetailsScreen} options={{ title: 'Booking' }} />
            <Stack.Screen name="Waitlist" component={WaitlistScreen} options={{ title: 'Waiting list' }} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
