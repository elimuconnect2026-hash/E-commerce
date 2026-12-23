import { useStore } from '../lib/store';
import { Screen, T } from './ui';

export function Policy({ k, title }: { k: string; title: string }) {
  const { settings } = useStore();
  return (
    <Screen>
      <T v="h1">{title}</T>
      <T>{settings[k] || 'This page has not been published yet. Please contact customer support if you have a question.'}</T>
    </Screen>
  );
}
