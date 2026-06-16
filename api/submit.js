import { supabase } from './_supabase.js';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

function isValidYouTubeUrl(url) {
  try {
    const u = new URL(url);
    return (
      (u.hostname === 'www.youtube.com' || u.hostname === 'youtube.com') && u.pathname === '/watch' ||
      u.hostname === 'youtu.be' ||
      (u.hostname === 'www.youtube.com' && u.pathname.startsWith('/shorts/'))
    );
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { order_id, to_name, from_name, message, youtube_url } = req.body;

  if (!order_id || !to_name || !from_name || !youtube_url) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  if (!isValidYouTubeUrl(youtube_url)) {
    return res.status(400).json({ error: 'Please enter a valid YouTube URL.' });
  }

  if (message && message.length > 300) {
    return res.status(400).json({ error: 'Message must be 300 characters or fewer.' });
  }

  // Check order exists and is not already submitted/assigned
  const { data: existing, error: fetchError } = await supabase
    .from('orders')
    .select('id, status')
    .eq('order_id', order_id)
    .single();

  if (fetchError || !existing) {
    return res.status(404).json({ error: 'Order not found. Please check your link and try again.' });
  }

  if (existing.status === 'assigned') {
    return res.status(409).json({ error: 'This order has already been shipped. The message cannot be changed.' });
  }

  if (existing.status === 'submitted') {
    return res.status(409).json({ error: 'A message has already been submitted for this order.' });
  }

  // Update the order row with submission data
  const { error: updateError } = await supabase
    .from('orders')
    .update({
      to_name,
      from_name,
      message: message || null,
      youtube_url,
      status: 'submitted',
      created_at: new Date().toISOString(),
    })
    .eq('order_id', order_id);

  if (updateError) {
    console.error('Supabase update error:', updateError);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }

  // Send email notification to CrochetSG team
  try {
    await resend.emails.send({
      from: 'CrochetSG Gift Platform <noreply@gift.crochetsg.com>',
      to: process.env.NOTIFY_EMAIL,
      subject: `New video message submitted — Order ${order_id}`,
      html: `
        <h2>New Gift Message Submission</h2>
        <table style="border-collapse:collapse;font-family:sans-serif;font-size:14px;">
          <tr><td style="padding:6px 12px;font-weight:bold;">Order ID</td><td style="padding:6px 12px;">${order_id}</td></tr>
          <tr><td style="padding:6px 12px;font-weight:bold;">To</td><td style="padding:6px 12px;">${to_name}</td></tr>
          <tr><td style="padding:6px 12px;font-weight:bold;">From</td><td style="padding:6px 12px;">${from_name}</td></tr>
          <tr><td style="padding:6px 12px;font-weight:bold;">Message</td><td style="padding:6px 12px;">${message || '(none)'}</td></tr>
          <tr><td style="padding:6px 12px;font-weight:bold;">YouTube Link</td><td style="padding:6px 12px;"><a href="${youtube_url}">${youtube_url}</a></td></tr>
          <tr><td style="padding:6px 12px;font-weight:bold;">Submitted At</td><td style="padding:6px 12px;">${new Date().toLocaleString('en-SG', { timeZone: 'Asia/Singapore' })} SGT</td></tr>
        </table>
        <p style="margin-top:20px;"><a href="https://gift.crochetsg.com/admin" style="background:#e85d7a;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">Open Admin Dashboard</a></p>
      `,
    });
  } catch (emailErr) {
    console.error('Email send failed:', emailErr);
    // Don't fail the submission if email fails
  }

  return res.status(200).json({ success: true });
}
