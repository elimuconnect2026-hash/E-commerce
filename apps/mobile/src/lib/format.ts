import { tr } from './i18n';
const symbols: Record<string, { symbol: string; decimals: number }> = { TZS: { symbol: 'TSh', decimals: 0 } };
export function registerCurrencies(list: { code: string; symbol: string; decimals: number }[]) {
  for (const x of list) symbols[x.code] = { symbol: x.symbol, decimals: x.decimals };
}
export function money(amount: number | string | null | undefined, code: string) {
  if (amount === null || amount === undefined) return '—';
  const s = symbols[code] ?? { symbol: code, decimals: 2 };
  const [i, d] = Number(amount).toFixed(s.decimals).split('.');
  return `${s.symbol} ${i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${d ? '.' + d : ''}`;
}
export const label = (s: string) => tr(s.replace(/_/g, ' ').replace(/^\w/, (m) => m.toUpperCase()));
export const day = (d?: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** A pick-up order is "shipped" when it waits at the shop and "delivered" once collected. */
export const statusLabel = (status: string, pickup?: boolean) =>
  pickup && status === 'shipped' ? tr('Ready for pickup') : pickup && status === 'delivered' ? tr('Collected') : label(status);
