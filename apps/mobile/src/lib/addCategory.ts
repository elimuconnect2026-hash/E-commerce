import { q, supabase } from './supabase';

/** The database only lets staff with catalog permission do this. */
export async function addCategory(name: string) {
  const clean = name.trim();
  if (clean.length < 2 || clean.length > 40) throw new Error('Enter a category name (2 to 40 letters).');
  const { data, error } = await supabase.from('categories').insert({ name: clean, sort: 100 }).select('id').single();
  if (error) throw new Error(error.code === '23505' ? 'That category already exists.' : error.message);
  return data.id as string;
}
