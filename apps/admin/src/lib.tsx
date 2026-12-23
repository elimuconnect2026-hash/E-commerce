import { createClient } from '@supabase/supabase-js';
import { createContext, FormEvent, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const configured = Boolean(url && key);
export const supabase = createClient(url || 'http://localhost', key || 'missing');

export async function q<T = any>(p: PromiseLike<{ data: any; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}
export type Access = { permissions: string[]; global: string[] };
export const AccessCtx = createContext<Access>({ permissions: [], global: [] });
export const useAccess = () => useContext(AccessCtx);

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const reload = useCallback(() => fn().then((d) => { setData(d); setError(''); }, (e) => setError(e.message)), deps); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload };
}
export const Status = ({ error, data }: { error: string; data: unknown }) =>
  error ? <p className="error" role="alert">{error}</p> : data === undefined ? <p className="muted">Loading…</p> : null;

/** Runs an action, showing any failure to the user. */
export async function act(fn: () => Promise<unknown>) {
  try { await fn(); return true; } catch (e: any) { window.alert(e.message); return false; }
}
export const money = (n: number | string, c: string) => `${c} ${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
export const nice = (s: string) => s.replace(/_/g, ' ');

export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return window.alert('Nothing to export');
  // prefix formula characters so spreadsheet programs never execute customer-entered text
  const cell = (v: unknown) => `"${String(v ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
  const csv = [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).map(cell).join(','))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href);
}
export async function uploadImage(file: File, folder: string) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Use a JPG, PNG or WebP image');
  if (file.size > 5 * 1024 * 1024) throw new Error('Image must be under 5 MB');
  // downscale large photos so the app loads quickly
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * scale), height: Math.round(bmp.height * scale) });
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/webp', 0.85));
  const path = `${folder}/${crypto.randomUUID()}.webp`;
  await q(supabase.storage.from('images').upload(path, blob, { contentType: blob.type }));
  return supabase.storage.from('images').getPublicUrl(path).data.publicUrl;
}

export type Field = { k: string; label: string; type?: 'text' | 'number' | 'checkbox' | 'select' | 'textarea' | 'datetime' | 'image';
  options?: { value: string; label: string }[]; required?: boolean; def?: unknown; hideInTable?: boolean };

export function FieldInput({ f, value, onChange }: { f: Field; value: any; onChange: (v: any) => void }) {
  const common = { 'aria-label': f.label, required: f.required };
  let input: ReactNode;
  if (f.type === 'select') input = <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">—</option>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
  else if (f.type === 'checkbox') input = <input type="checkbox" aria-label={f.label} checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
  else if (f.type === 'textarea') input = <textarea {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  else if (f.type === 'image') input = <span>{value && <img src={value} alt="" height={40} />} <input type="file" aria-label={f.label} accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; if (file) act(async () => onChange(await uploadImage(file, 'site'))); }} /></span>;
  else input = <input {...common} type={f.type === 'datetime' ? 'datetime-local' : f.type ?? 'text'} step="any" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  return <label className={f.type === 'textarea' ? 'wide' : undefined}>{f.label}{input}</label>;
}
const toLocal = (s: string) => new Date(new Date(s).getTime() - new Date(s).getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function toRow(fields: Field[], form: Record<string, any>) {
  return Object.fromEntries(fields.map((f) => {
    const v = form[f.k];
    if (f.type === 'checkbox') return [f.k, !!v];
    if (v === '' || v === undefined) return [f.k, null];
    if (f.type === 'number') return [f.k, Number(v)];
    if (f.type === 'datetime') return [f.k, new Date(v).toISOString()];
    return [f.k, v];
  }));
}
const blank = (fields: Field[]) => Object.fromEntries(fields.map((f) => [f.k, f.def ?? (f.type === 'checkbox' ? false : '')]));

/** List + add + edit + delete for a simple table. The database enforces who may do each. */
export function Crud({ table, title, fields, order = fields[0].k, keys = ['id'], canDelete = true, transform, filter }: {
  table: string; title: string; fields: Field[]; order?: string; keys?: string[]; canDelete?: boolean;
  transform?: (row: any) => any; filter?: [string, string] }) {
  const [form, setForm] = useState<any>(null);
  const [editing, setEditing] = useState<any>(null);
  const { data, error, reload } = useLoad(() => {
    let query = supabase.from(table).select('*').order(order).limit(500);
    if (filter) query = query.eq(filter[0], filter[1]);
    return q<any[]>(query);
  }, [table, filter?.[1]]);
  const where = (query: any, row: any) => keys.reduce((acc, k) => acc.eq(k, row[k]), query);
  const save = (e: FormEvent) => {
    e.preventDefault();
    act(async () => {
      let row: any = toRow(fields, form);
      // let column defaults apply for blank values on insert
      if (!editing) row = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null));
      if (filter) row[filter[0]] = filter[1];
      if (transform) row = transform(row);
      const res = await q<any[]>(editing ? where(supabase.from(table).update(row), editing).select() : supabase.from(table).insert(row).select());
      if (!res.length) throw new Error('You do not have permission to change this.');
      setForm(null); setEditing(null); await reload();
    });
  };
  const show = (f: Field, v: any) => f.type === 'checkbox' ? (v ? 'Yes' : 'No') : f.type === 'select' ? f.options?.find((o) => o.value === v)?.label ?? v ?? '—'
    : f.type === 'image' ? (v ? <img src={v} alt="" height={32} /> : '—') : f.type === 'datetime' && v ? new Date(v).toLocaleString() : String(v ?? '—').slice(0, 80);
  return (
    <section className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>{title}</h2>
        <button onClick={() => { setEditing(null); setForm(blank(fields)); }}>Add</button></div>
      {form && <form className="grid card" onSubmit={save}>
        {fields.map((f) => <FieldInput key={f.k} f={f} value={form[f.k]} onChange={(v) => setForm((p: any) => ({ ...p, [f.k]: v }))} />)}
        <div className="row" style={{ margin: 0 }}><button type="submit">{editing ? 'Save' : 'Create'}</button><button type="button" className="ghost" onClick={() => setForm(null)}>Cancel</button></div>
      </form>}
      <Status error={error} data={data} />
      {data && (data.length === 0 ? <p className="muted">Nothing here yet.</p> : <div className="scroll"><table>
        <thead><tr>{fields.filter((f) => !f.hideInTable).map((f) => <th key={f.k}>{f.label}</th>)}<th /></tr></thead>
        <tbody>{data.map((r) => <tr key={keys.map((k) => r[k]).join()}>
          {fields.filter((f) => !f.hideInTable).map((f) => <td key={f.k}>{show(f, r[f.k])}</td>)}
          <td style={{ whiteSpace: 'nowrap' }}>
            <button className="ghost" onClick={() => { setEditing(r); setForm(Object.fromEntries(fields.map((f) => [f.k, f.type === 'datetime' && r[f.k] ? toLocal(r[f.k]) : r[f.k] ?? '']))); window.scrollTo(0, 0); }}>Edit</button>{' '}
            {canDelete && <button className="ghost" onClick={() => window.confirm('Delete this record?') && act(async () => {
              const res = await q<any[]>(where(supabase.from(table).delete(), r).select());
              if (!res.length) throw new Error('You do not have permission to delete this.');
              await reload();
            })}>Delete</button>}
          </td>
        </tr>)}</tbody>
      </table></div>)}
    </section>
  );
}
export const options = (rows: any[] | undefined, label = 'name', value = 'id') => (rows ?? []).map((r) => ({ value: String(r[value]), label: String(r[label]) }));
