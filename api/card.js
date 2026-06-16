import { supabase } from './_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { chipId } = req.query;

  if (!chipId) {
    return res.status(400).json({ error: 'Missing chip ID.' });
  }

  const { data, error } = await supabase
    .from('orders')
    .select('to_name, from_name, message, youtube_url, status')
    .eq('nfc_chip_id', chipId)
    .eq('status', 'assigned')
    .single();

  if (error || !data) {
    return res.status(404).json({ notFound: true });
  }

  return res.status(200).json(data);
}
