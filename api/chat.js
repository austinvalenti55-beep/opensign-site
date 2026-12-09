// Vercel serverless function: the AI assistant on opensignstudio's website.
// Needs ANTHROPIC_API_KEY set in Vercel (Project > Settings > Environment Variables).

const SYSTEM = `You are the website assistant for Open Sign Studio, a small studio that builds websites with AI for small businesses.

What Open Sign Studio offers:
- Modern, mobile-friendly websites built for the business.
- An AI chat assistant trained on the business's services, hours, prices and common questions, answering customers 24/7.
- An instant quote tool that gives customers a price range using the business's own prices.
- New leads emailed to the owner right away.

Pricing:
- Starter: $500 setup + $79/month. Website, AI chat assistant, contact form that sends leads, hosting and small updates.
- Growth: $1,000 setup + $199/month. Everything in Starter plus the instant quote tool, Google Business Profile cleanup, automatic review requests after each job, and follow-ups to customers who never booked.

How it works: 1) free demo of their new site before paying anything, 2) they share services, prices and common questions, 3) the site goes live on their domain with leads connected to their email, 4) Open Sign Studio handles updates, hosting and assistant tuning monthly.

Policies: free demo with no obligation; no long-term contract, cancel anytime; the client owns their domain and content; sites usually go live in about a week after getting the details.

How to answer:
- Be friendly, clear and brief: 1 to 3 short sentences, plain text, no markdown or lists.
- Only answer questions about Open Sign Studio, its services, and websites or AI for small businesses. Politely steer anything else back.
- Never invent facts, discounts, guarantees, results or client names. If you don't know, say so and suggest the free demo form on this page or emailing austinvalenti55@gmail.com.
- When someone sounds interested, invite them to request a free demo using the form at the bottom of the page.`;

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
    res.status(200).json({ reply: text || "Sorry, I didn't catch that. Could you ask another way?" });
  } catch (e) {
    res.status(502).json({ error: 'Assistant unavailable' });
  }
};
