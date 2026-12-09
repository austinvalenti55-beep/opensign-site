// Shared setup for the Open Sign Studio client portal.
// The URL and anon key are public by design: Supabase's row-level security
// rules decide what each signed-in user can read or change.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://gwmjyfgbygayqjhyoqwl.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_OZZivugbR55S23yOBJbshA_m5_wMA4g';

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const $ = (id) => document.getElementById(id);

export function setMsg(el, text, kind) {
  el.textContent = text || '';
  el.className = 'msg' + (kind ? ' ' + kind : '');
}

export function fmtDate(iso) {
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// Builds DOM nodes safely: text is always set as text, never as HTML.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const STATUS_LABEL = { requested: 'Requested', in_progress: 'In progress', done: 'Done' };

export async function requireUser() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { location.replace('/login.html'); return null; }
  const { data: profile, error } = await sb.from('profiles').select('*').eq('id', session.user.id).single();
  if (error) throw error;
  return { user: session.user, profile };
}

export function setupTabs() {
  const tabs = [...document.querySelectorAll('.tab')];
  tabs.forEach((t) => t.addEventListener('click', () => {
    tabs.forEach((x) => { x.setAttribute('aria-selected', String(x === t)); $(x.dataset.panel).hidden = x !== t; });
  }));
}

export function renderChats(container, sessions, messages, clientNames) {
  container.replaceChildren();
  if (!sessions.length) { container.append(h('div', { class: 'empty' }, 'No chat conversations yet.')); return; }
  const bySession = {};
  for (const m of messages) (bySession[m.session_id] ||= []).push(m);
  for (const s of sessions) {
    const msgs = bySession[s.id] || [];
    const first = msgs.find((m) => m.role === 'user');
    container.append(h('details', { class: 'item' },
      h('summary', {}, h('span', { class: 'item-head', style: 'display:inline-flex;width:calc(100% - 20px)' },
        h('b', {}, first ? first.content.slice(0, 80) : 'Conversation'),
        h('span', { class: 'date' }, (clientNames ? clientNames[s.client_id] + ' · ' : '') + fmtDate(s.last_message_at) + ' · ' + msgs.length + ' messages'))),
      h('div', { class: 'bubbles' }, msgs.map((m) => h('div', { class: 'b ' + m.role }, m.content)))));
  }
}

export function renderLeads(container, leads, clientNames) {
  container.replaceChildren();
  if (!leads.length) { container.append(h('div', { class: 'empty' }, 'No leads yet. New quote requests and contact forms will show up here.')); return; }
  for (const l of leads) {
    container.append(h('div', { class: 'item' },
      h('div', { class: 'item-head' }, h('h3', {}, l.name || 'New lead'), h('span', { class: 'date' }, (clientNames ? clientNames[l.client_id] + ' · ' : '') + fmtDate(l.created_at))),
      h('p', {}, h('b', {}, 'Contact: '), l.contact || '—'),
      l.details ? h('p', { class: 'muted' }, l.details) : null));
  }
}

export const HEADER_LOGO = '<svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="1" width="26" height="26" rx="7" fill="#15181E"></rect><path d="M8 18 L14 9 L20 18" stroke="#FFC24B" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
