import { supabase } from '../_supabase.js';

// Create a new order row (admin pre-creates order before sending gifter link)
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (req.headers['x-admin-secret'] !== process.env.ADMIN_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { order_id } = req.body;

  if (!order_id) {
    return res.status(400).json({ error: 'Missing order_id.' });
  }

  const { error } = await supabase
    .from('orders')
    .insert({
      order_id,
      to_name: '',
      from_name: '',
      youtube_url: '',
      status: 'unsubmitted',
    });

  if (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: `Order ID "${order_id}" already exists.` });
    }
    console.error('Supabase insert error:', error);
    return res.status(500).json({ error: 'Failed to create order.' });
  }

  return res.status(200).json({ success: true });
}
