import { supabase } from '../_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (req.headers['x-admin-secret'] !== process.env.ADMIN_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { order_id, nfc_chip_id } = req.body;

  if (!order_id || !nfc_chip_id) {
    return res.status(400).json({ error: 'Missing order_id or nfc_chip_id.' });
  }

  // Check chip ID not already in use on a different order
  const { data: chipCheck } = await supabase
    .from('orders')
    .select('order_id')
    .eq('nfc_chip_id', nfc_chip_id)
    .neq('order_id', order_id)
    .single();

  if (chipCheck) {
    return res.status(409).json({ error: `Chip ID "${nfc_chip_id}" is already assigned to order ${chipCheck.order_id}.` });
  }

  const { error } = await supabase
    .from('orders')
    .update({
      nfc_chip_id,
      status: 'assigned',
      assigned_at: new Date().toISOString(),
    })
    .eq('order_id', order_id)
    .eq('status', 'submitted');

  if (error) {
    console.error('Supabase assign error:', error);
    return res.status(500).json({ error: 'Failed to assign chip.' });
  }

  return res.status(200).json({ success: true });
}
