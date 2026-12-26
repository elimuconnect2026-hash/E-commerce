import { useWindowDimensions } from 'react-native';

/** As many product cards per row as the screen holds (never fewer than two). */
export function useGrid() {
  const inner = useWindowDimensions().width - 32;
  const columns = Math.max(2, Math.floor((inner + 10) / 210));
  return { columns, card: Math.floor((inner - 10 * (columns - 1)) / columns) };
}
