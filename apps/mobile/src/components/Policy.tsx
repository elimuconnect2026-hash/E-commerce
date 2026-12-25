import { tr } from '../lib/i18n';
import { useStore } from '../lib/store';
import { Screen, T } from './ui';

export function Policy({ k, title }: { k: string; title: string }) {
  const { settings, lang } = useStore();
  return (
    <Screen>
      <T v="h1">{title}</T>
      <T>{(lang === 'sw' && settings[`${k}_sw`]) || settings[k] || 'This page has not been published yet. Please contact customer support if you have a question.'}</T>
      {k === 'about' && !!settings.business_address && <T v="bold">{tr('Shop: {address}', { address: settings.business_address })}</T>}
    </Screen>
  );
}
