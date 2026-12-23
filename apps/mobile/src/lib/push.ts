import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

/** Asks for permission and stores this device's push token. Needs a real device and an EAS project. */
export async function enablePush(userId: string): Promise<string> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (Platform.OS === 'web' || !Device.isDevice) return 'Push notifications need a phone.';
  if (!projectId) return 'Push notifications are not configured for this build yet.';
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Orders and offers', importance: Notifications.AndroidImportance.DEFAULT });
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return 'Permission was not granted.';
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.from('profiles').update({ push_token: data }).eq('id', userId);
  return error ? error.message : 'Push notifications are on.';
}
