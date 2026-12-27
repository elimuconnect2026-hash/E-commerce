import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Platform } from 'react-native';
import { tr } from './i18n';
import { supabase } from './supabase';

let busy = false;
/** Shows each new payment notification once on this device. */
export async function announcePayments() {
  if (busy) return;
  busy = true;
  try {
    const { data } = await supabase.from('notifications').select('id,title,body').eq('type', 'payment').is('read_at', null)
      .order('created_at', { ascending: false }).limit(1);
    const latest = data?.[0];
    if (!latest || (await AsyncStorage.getItem('alerted')) === latest.id) return;
    await AsyncStorage.setItem('alerted', latest.id);
    if (Platform.OS === 'web') window.alert(`${tr(latest.title)}\n${latest.body}`);
    else Alert.alert(tr(latest.title), latest.body);
  } finally { busy = false; }
}
