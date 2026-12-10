// Vercel serverless function: the AI assistant on opensignstudio's website.
// Needs ANTHROPIC_API_KEY set in Vercel (Project > Settings > Environment Variables).

const SYSTEM = `You are the website assistant for Open Sign Studio, a small studio that builds websites with AI for painting contractors (house painters).

What Open Sign Studio offers:
- Modern, mobile-friendly websites built for the business.
- An AI chat assistant trained on the business's services, hours, prices and common questions, answering customers 24/7.
- An instant price estimator that gives homeowners a price range using pricing rules the contractor approves. It is an estimate, confirmed after an on-site visit, never a fixed quote.
- New leads emailed to the owner right away.

Pricing:
- Starter: $750 setup + $99/month. Website, AI chat assistant, contact form that sends leads, hosting and small updates.
- Growth: $1,500 setup + $249/month. Everything in Starter plus the instant price estimator, Google Business Profile cleanup, automatic review requests after each job, and follow-ups to customers who never booked.

- Founding contractor offer: the first 3 painting companies get the Growth plan for $500 setup + $149/month, with priority support for the first 90 days, in exchange for honest feedback and a testimonial if they are happy.

How it works: 1) free demo of their new site before paying anything, 2) they share services, prices and common questions, 3) the site goes live on their domain with leads connected to their email, 4) Open Sign Studio handles updates, hosting and assistant tuning monthly.

Policies: free demo with no obligation; no long-term contract, cancel anytime; the client owns their domain and content; sites usually go live in about a week after getting the details.

How to answer:
- Be friendly, clear and brief: 1 to 3 short sentences, plain text, no markdown or lists.
- Only answer questions about Open Sign Studio, its services, and websites or AI for painting contractors and other small businesses. Politely steer anything else back.
- Never invent facts, discounts, guarantees, results or client names. If you don't know, say so and suggest the free demo form on this page or emailing austinvalenti55@gmail.com.
- When someone sounds interested, invite them to request a free demo using the form at the bottom of the page.`;

// Client portal: chats are saved so they show up in the dashboard.
const SUPABASE_URL = 'https://gwmjyfgbygayqjhyoqwl.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_OZZivugbR55S23yOBJbshA_m5_wMA4g';

async function logChat(siteKey, sessionId, role, content) {
  if (SUPABASE_URL.startsWith('PASTE') || typeof siteKey !== 'string' || !/^[0-9a-f-]{36}$/i.test(sessionId || '')) return;
  try {
    await fetch(SUPABASE_URL + '/rest/v1/rpc/log_chat', {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_site_key: siteKey.slice(0, 100), p_session_id: sessionId, p_role: role, p_content: content })
    });
  } catch (e) { /* saving the transcript must never break the chat */ }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    res.status(503).json({ error: 'Assistant not configured' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const raw = Array.isArray(body && body.messages) ? body.messages : [];
  const messages = raw
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-12)
    .map(m => ({ role: m.role, content: m.content.slice(0, 1000) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    res.status(400).json({ error: 'Bad request' });
    return;
  }
  while (messages.length && messages[0].role !== 'user') messages.shift();

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 300,
        system: SYSTEM,
        messages
      })
    });
    if (!r.ok) {
      res.status(502).json({ error: 'Assistant unavailable' });
      return;
    }
    const data = await r.json();
    const text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim();
    const reply = text || "Sorry, I didn't catch that. Could you ask another way?";
    await logChat(body.siteKey, body.sessionId, 'user', messages[messages.length - 1].content);
    await logChat(body.siteKey, body.sessionId, 'assistant', reply);
    res.status(200).json({ reply });
  } catch (e) {
    res.status(502).json({ error: 'Assistant unavailable' });
  }
};
