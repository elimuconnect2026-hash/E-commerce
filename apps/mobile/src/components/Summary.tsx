import { tr } from '../lib/i18n';
import { money } from '../lib/format';
import { Card, Row, T } from './ui';

export function Summary({ q }: { q: { currency: string; subtotal: number; discount: number; delivery_fee: number | null; total: number; savings?: number } }) {
  const line = (k: string, v: string, bold = false) => <Row><T v={bold ? 'h2' : undefined}>{k}</T><T v={bold ? 'h2' : undefined}>{v}</T></Row>;
  return (
    <Card>
      {line('Subtotal', money(q.subtotal, q.currency))}
      {Number(q.discount) > 0 && line('Coupon discount', `− ${money(q.discount, q.currency)}`)}
      {line('Delivery', q.delivery_fee === null ? 'Calculated at checkout' : Number(q.delivery_fee) === 0 ? 'Free' : money(q.delivery_fee, q.currency))}
      {line('Total', money(q.total, q.currency), true)}
      {Number(q.savings) > 0 && <T v="gold">{tr('You save {amount} on sale prices', { amount: money(q.savings, q.currency) })}</T>}
    </Card>
  );
}
