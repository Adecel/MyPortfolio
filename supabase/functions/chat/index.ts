// Edge Function "chat": what the website's chat widget talks to.
//   POST {action:'send', secret?, name?, text}  → saves the visitor's message and forwards it to your WhatsApp
//   POST {action:'history', secret}             → the conversation so far
// Secrets (Supabase → Edge Functions → Secrets): WA_TOKEN, WA_PHONE_NUMBER_ID, WA_OWNER_NUMBER.
// Deploy with "Verify JWT" turned OFF: visitors are not logged in.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const WA_TOKEN = Deno.env.get('WA_TOKEN') ?? '';
const WA_PHONE_ID = Deno.env.get('WA_PHONE_NUMBER_ID') ?? '';
const OWNER = (Deno.env.get('WA_OWNER_NUMBER') ?? '').replace(/\D/g, '');
const API = `https://graph.facebook.com/${Deno.env.get('WA_API_VERSION') ?? 'v23.0'}`;

const MAX_LEN = 1000;
const PER_MINUTE = 5;            // messages a visitor can send per minute
const NEW_CHATS_PER_HOUR = 5;    // new conversations per visitor IP per hour

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const isUuid = s => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function shortCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), b => abc[b % abc.length]).join('');
}

async function sendWhatsApp(text) {
  const r = await fetch(`${API}/${WA_PHONE_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WA_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: OWNER, type: 'text', text: { body: text, preview_url: false } }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `WhatsApp API ${r.status}`);
  return j.messages?.[0]?.id;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }

  // ── history ──
  if (body.action === 'history') {
    if (!isUuid(body.secret)) return json({ error: 'not found' }, 404);
    const { data: conv } = await db.from('chat_conversations').select('id, visitor_name').eq('secret', body.secret).maybeSingle();
    if (!conv) return json({ error: 'not found' }, 404);
    const { data: messages } = await db.from('chat_messages').select('id, sender, body, created_at')
      .eq('conversation_id', conv.id).order('id').limit(500);
    return json({ name: conv.visitor_name, messages: messages ?? [] });
  }

  // ── send ──
  if (body.action !== 'send') return json({ error: 'unknown action' }, 400);
  if (body.website) return json({ ok: true });                         // honeypot field filled → a bot
  const text = String(body.text ?? '').trim().slice(0, MAX_LEN);
  if (!text) return json({ error: 'empty message' }, 400);

  let conv;
  if (body.secret) {
    if (!isUuid(body.secret)) return json({ error: 'not found' }, 404);
    ({ data: conv } = await db.from('chat_conversations').select('*').eq('secret', body.secret).maybeSingle());
    if (!conv) return json({ error: 'not found' }, 404);
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await db.from('chat_messages').select('id', { count: 'exact', head: true })
      .eq('conversation_id', conv.id).eq('sender', 'visitor').gte('created_at', since);
    if ((count ?? 0) >= PER_MINUTE) return json({ error: 'rate limited' }, 429);
  } else {
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
    const ipHash = await sha256(ip + (Deno.env.get('SUPABASE_URL') ?? ''));
    const since = new Date(Date.now() - 3_600_000).toISOString();
    const { count } = await db.from('chat_conversations').select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash).gte('created_at', since);
    if ((count ?? 0) >= NEW_CHATS_PER_HOUR) return json({ error: 'rate limited' }, 429);
    const name = String(body.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Anonymous';
    for (let i = 0; i < 5 && !conv; i++) {
      const { data, error } = await db.from('chat_conversations').insert({ visitor_name: name, short_code: shortCode(), ip_hash: ipHash }).select().single();
      if (data) conv = data; else if (error && error.code !== '23505') return json({ error: 'could not start chat' }, 500);
    }
    if (!conv) return json({ error: 'could not start chat' }, 500);
  }

  const { data: message, error } = await db.from('chat_messages')
    .insert({ conversation_id: conv.id, sender: 'visitor', body: text }).select('id, sender, body, created_at').single();
  if (error) return json({ error: 'could not save message' }, 500);
  await db.from('chat_conversations').update({ last_message_at: new Date().toISOString() }).eq('id', conv.id);

  // forward to WhatsApp; the visitor's message is saved even if this fails
  let delivered = false;
  try {
    const waId = await sendWhatsApp(`💬 *${conv.visitor_name}* · #${conv.short_code}\n\n${text}\n\n↩️ _Swipe this message to reply._`);
    if (waId) {
      await db.from('chat_wa_links').insert({ wa_message_id: waId, conversation_id: conv.id, message_id: message.id, kind: 'text' });
      delivered = true;
    }
  } catch (e) {
    console.error('WhatsApp send failed:', e.message);
  }
  return json({ secret: conv.secret, name: conv.visitor_name, message, delivered });
});
