// Edge Function "whatsapp-webhook": Meta calls this when something happens on your WhatsApp bot number.
//   GET  → Meta's one-time verification (hub.verify_token must equal WA_VERIFY_TOKEN)
//   POST → your replies: forwarded live to the visitor's chat window
//          failed deliveries: re-sent with the approved template (WhatsApp's 24-hour rule)
// Secrets: WA_TOKEN, WA_PHONE_NUMBER_ID, WA_OWNER_NUMBER, WA_VERIFY_TOKEN, WA_APP_SECRET,
//          optional WA_TEMPLATE (default "nouveau_message") and WA_TEMPLATE_LANG (default "fr").
// Deploy with "Verify JWT" turned OFF: Meta does not send a Supabase token.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const WA_TOKEN = Deno.env.get('WA_TOKEN') ?? '';
const WA_PHONE_ID = Deno.env.get('WA_PHONE_NUMBER_ID') ?? '';
const OWNER = (Deno.env.get('WA_OWNER_NUMBER') ?? '').replace(/\D/g, '');
const VERIFY_TOKEN = Deno.env.get('WA_VERIFY_TOKEN') ?? '';
const APP_SECRET = Deno.env.get('WA_APP_SECRET') ?? '';
const TEMPLATE = Deno.env.get('WA_TEMPLATE') ?? 'nouveau_message';
const TEMPLATE_LANG = Deno.env.get('WA_TEMPLATE_LANG') ?? 'fr';
const API = `https://graph.facebook.com/${Deno.env.get('WA_API_VERSION') ?? 'v23.0'}`;

// ── helpers ──
async function validSignature(raw, header) {
  if (!APP_SECRET || !header?.startsWith('sha256=')) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(APP_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw)));
  const hex = [...sig].map(b => b.toString(16).padStart(2, '0')).join('');
  const given = header.slice(7);
  if (given.length !== hex.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

async function wa(payload) {
  const r = await fetch(`${API}/${WA_PHONE_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WA_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: OWNER, ...payload }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `WhatsApp API ${r.status}`);
  return j.messages?.[0]?.id;
}
const tell = text => wa({ type: 'text', text: { body: text } }).catch(e => console.error('tell failed:', e.message));
const react = (messageId, emoji) => wa({ type: 'reaction', reaction: { message_id: messageId, emoji } }).catch(() => {});

// push a message to the visitor's open chat window (Supabase Realtime broadcast)
async function broadcast(secret, message) {
  const r = await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ topic: `chat-${secret}`, event: 'message', payload: message, private: false }] }),
  });
  if (!r.ok) console.error('broadcast failed:', r.status, await r.text());
}

// template parameters may not contain line breaks, tabs or long runs of spaces
const param = (s, max) => String(s).replace(/\s+/g, ' ').trim().slice(0, max) || '-';

// ── a delivery to you failed because the 24-hour window is closed: resend as a template ──
async function handleStatus(st) {
  if (st.status !== 'failed') return;
  const outsideWindow = (st.errors ?? []).some(e => [131047, 470].includes(e.code));
  if (!outsideWindow) { console.error('WhatsApp delivery failed:', JSON.stringify(st.errors)); return; }
  const { data: link } = await db.from('chat_wa_links').select('conversation_id, message_id, kind').eq('wa_message_id', st.id).maybeSingle();
  if (!link || link.kind !== 'text') return;
  const [{ data: conv }, { data: msg }] = await Promise.all([
    db.from('chat_conversations').select('visitor_name, short_code').eq('id', link.conversation_id).single(),
    db.from('chat_messages').select('body').eq('id', link.message_id).single(),
  ]);
  if (!conv || !msg) return;
  try {
    const id = await wa({
      type: 'template',
      template: {
        name: TEMPLATE, language: { code: TEMPLATE_LANG },
        components: [{ type: 'body', parameters: [
          { type: 'text', text: param(conv.visitor_name, 60) },
          { type: 'text', text: param(conv.short_code, 10) },
          { type: 'text', text: param(msg.body, 900) },
        ] }],
      },
    });
    if (id) await db.from('chat_wa_links').insert({ wa_message_id: id, conversation_id: link.conversation_id, message_id: link.message_id, kind: 'template' });
  } catch (e) {
    console.error('template send failed:', e.message);
  }
}

// ── you wrote on WhatsApp: find the conversation and pass the reply on ──
async function handleMessage(m) {
  if (String(m.from).replace(/\D/g, '') !== OWNER) return;          // only you can reply through the bot
  if (m.type !== 'text') {
    await tell('⚠️ Only text replies are passed on to the website chat.');
    return;
  }
  let text = m.text.body.trim();
  let convId = null;

  if (m.context?.id) {                                               // swipe-reply on a notification
    const { data } = await db.from('chat_wa_links').select('conversation_id').eq('wa_message_id', m.context.id).maybeSingle();
    convId = data?.conversation_id ?? null;
  }
  const tag = text.match(/^#([A-Z0-9]{4})\b\s*/i);                    // or start with the code: "#K7Q2 hello"
  if (!convId && tag) {
    const { data } = await db.from('chat_conversations').select('id').eq('short_code', tag[1].toUpperCase()).maybeSingle();
    convId = data?.id ?? null;
    if (convId) text = text.slice(tag[0].length).trim();
  }
  let guessed = false;
  if (!convId) {                                                     // otherwise: the latest conversation
    const { data } = await db.from('chat_conversations').select('id').order('last_message_at', { ascending: false }).limit(1).maybeSingle();
    convId = data?.id ?? null;
    guessed = true;
  }
  if (!convId) { await tell('⚠️ No website conversation to reply to yet.'); return; }
  if (!text) return;

  const { data: conv } = await db.from('chat_conversations').select('secret, visitor_name, short_code').eq('id', convId).single();
  const { data: saved, error } = await db.from('chat_messages')
    .insert({ conversation_id: convId, sender: 'owner', body: text.slice(0, 2000) }).select('id, sender, body, created_at').single();
  if (error) { await tell('⚠️ Could not save your reply: ' + error.message); return; }
  await db.from('chat_conversations').update({ last_message_at: new Date().toISOString() }).eq('id', convId);
  await broadcast(conv.secret, saved);

  await react(m.id, '✅');
  if (guessed) await tell(`✅ Sent to *${conv.visitor_name}* (#${conv.short_code}). To answer someone else, swipe-reply on their message or start with their #code.`);
}

Deno.serve(async req => {
  const url = new URL(req.url);
  if (req.method === 'GET') {
    const ok = url.searchParams.get('hub.mode') === 'subscribe' && VERIFY_TOKEN && url.searchParams.get('hub.verify_token') === VERIFY_TOKEN;
    return ok ? new Response(url.searchParams.get('hub.challenge') ?? '', { status: 200 }) : new Response('forbidden', { status: 403 });
  }
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get('x-hub-signature-256')))) return new Response('bad signature', { status: 401 });

  let payload;
  try { payload = JSON.parse(raw); } catch { return new Response('ok'); }
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const v = change.value ?? {};
      for (const st of v.statuses ?? []) await handleStatus(st).catch(e => console.error(e));
      for (const m of v.messages ?? []) await handleMessage(m).catch(e => console.error(e));
    }
  }
  return new Response('ok');   // always 200, or Meta keeps retrying
});
