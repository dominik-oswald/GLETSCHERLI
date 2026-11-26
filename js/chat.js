// Kapitel 5: Mit dem Gletscher sprechen. Antworten kommen gestreamt vom Server (/api/chat),
// der den API Schlüssel hält. Der Gletscher kann [[kurve 1990-2025]] schreiben; daraus wird
// hier ein Mini-Chart aus den echten Daten (nicht aus Zahlen des Modells).

import { CHAT_ENDPOINT } from './config.js';
import { persona, role } from './four.js';
import { L, getLang, glacierName } from './i18n.js';
import { onTick } from './ticker.js';
import { fmt, svgEl, signed } from './util.js';

const MAX_QUESTIONS = 12; // pro Gletscher und Besuch
const CHART_RE = /\[\[kurve (\d{4})\s*[-–]\s*(\d{4})\]\]/g;

export function initChat(glaciers) {
  const bySlug = Object.fromEntries(glaciers.map((g) => [g.slug, g]));
  const dlg = document.querySelector('[data-chat]');
  const log = dlg.querySelector('[data-chat-log]');
  const chips = dlg.querySelector('[data-chat-chips]');
  const form = dlg.querySelector('[data-chat-form]');
  const input = form.querySelector('input');
  const submit = form.querySelector('button');
  const tickerEl = dlg.querySelector('[data-chat-ticker]');
  const conversations = {}; // slug -> [{role, content}]
  let current = null;
  let busy = false;
  let lost = 0;

  dlg.querySelector('[data-chat-close]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // Klick auf den Hintergrund

  // Mini-Ticker: anteilig aus der Jahresbilanz der letzten zehn Messjahre dieses Gletschers
  onTick((_, dt) => {
    if (!dlg.open || !current) return;
    const rate = bySlug[current].recent_rate?.ice_m3_per_second;
    if (!rate) return;
    lost += rate * dt;
    tickerEl.innerHTML = lostText(lost);
  });

  function open(slug) {
    const g = bySlug[slug];
    current = slug;
    lost = 0;
    dlg.querySelector('[data-chat-role]').textContent = role(slug);
    dlg.querySelector('[data-chat-name]').textContent = glacierName(g.name);
    tickerEl.innerHTML = g.recent_rate
      ? lostText(0)
      : L('Während wir reden, verliere ich nichts mehr.', 'While we talk, I am no longer losing anything.');
    conversations[slug] ??= [];
    log.innerHTML = '';
    if (!conversations[slug].length) {
      addBubble('bot', greeting(g));
    }
    for (const m of conversations[slug]) addBubble(m.role === 'user' ? 'user' : 'bot', m.content, g);
    renderChips(g);
    dlg.showModal();
    input.focus();
  }

  function renderChips(g) {
    const asked = new Set(conversations[g.slug].filter((m) => m.role === 'user').map((m) => m.content));
    chips.innerHTML = '';
    // Schon gestellte Fragen weglassen, egal in welcher Sprache sie gestellt wurden
    const open = persona(g.slug).allChips.filter((pair) => !pair.some((c) => asked.has(c)));
    for (const q of open.map((pair) => L(...pair))) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = q;
      b.addEventListener('click', () => ask(q));
      chips.appendChild(b);
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (q) ask(q);
  });

  async function ask(q) {
    if (busy || !current) return;
    const g = bySlug[current];
    const convo = conversations[current];
    if (convo.filter((m) => m.role === 'user').length >= MAX_QUESTIONS) {
      const { short } = persona(g.slug);
      addError(L(`Für diesen Besuch sind ${MAX_QUESTIONS} Fragen an ${short} möglich. Sprich doch mit einem der anderen Gletscher.`, `You can ask ${short} ${MAX_QUESTIONS} questions per visit. Why not talk to one of the other glaciers?`));
      return;
    }
    busy = true; submit.disabled = true; input.value = '';
    convo.push({ role: 'user', content: q });
    const userBubble = addBubble('user', q);
    renderChips(g);
    const bubble = addBubble('bot', '');
    bubble.classList.add('typing');

    let text = '';
    try {
      const res = await fetch(CHAT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ glacier: current, lang: getLang(), messages: convo }),
      });
      if (!res.ok || !res.body) throw await toError(res);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        // Während des Tippens: Chart-Marker (auch halbe) ausblenden
        fillText(bubble, text.replace(CHART_RE, '').replace(/\[\[[^\]]*$/, ''));
        log.scrollTop = log.scrollHeight;
      }
      bubble.classList.remove('typing');
      if (!text.trim()) throw new Error(L('Keine Antwort erhalten. Versuch es nochmals.', 'No answer received. Please try again.'));
      fillText(bubble, text, g);
      convo.push({ role: 'assistant', content: text });
    } catch (err) {
      bubble.remove();
      userBubble.remove();
      convo.pop(); // Frage zurücknehmen, damit sie nochmals gestellt werden kann
      input.value = q;
      renderChips(g);
      addError(err.message);
    } finally {
      busy = false; submit.disabled = false;
      log.scrollTop = log.scrollHeight;
      input.focus();
    }
  }

  function addBubble(who, text, g) {
    const div = document.createElement('div');
    div.className = `msg msg-${who}`;
    if (who === 'user') div.textContent = text;
    else fillText(div, text, g);
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  function addError(message) {
    const div = document.createElement('div');
    div.className = 'msg-error';
    div.textContent = message;
    log.appendChild(div);
  }

  return open;
}

const lostText = (m3) => L(
  `Während wir reden, habe ich <strong>${fmt(m3)}&nbsp;m³</strong> Eis verloren.`,
  `While we talk, I have lost <strong>${fmt(m3)}&nbsp;m³</strong> of ice.`,
);

function greeting(g) {
  const s = g.summary;
  const { me } = persona(g.slug);
  if (g.slug === 'griessfirn') return L(`${me}. Frag mich, wie es war.`, `${me}. Ask me what it was like.`);
  const since = s.first_massbalance_start.slice(0, 4);
  return L(`${me}. Seit ${since} wird bei mir gemessen. Was willst du wissen?`, `${me}. I have been measured since ${since}. What would you like to know?`);
}

// Text in Absätze, Marker in Mini-Charts. Kein HTML vom Modell.
function fillText(el, text, g) {
  el.innerHTML = '';
  const clean = text.replace(/\*\*/g, '');
  const parts = g ? clean.split(CHART_RE) : [clean];
  // split mit zwei Gruppen: [text, von, bis, text, von, bis, ...]
  for (let i = 0; i < parts.length; i += 3) {
    for (const para of parts[i].split(/\n{2,}/)) {
      if (!para.trim()) continue;
      const p = document.createElement('p');
      p.textContent = para.trim();
      el.appendChild(p);
    }
    if (g && parts[i + 1]) el.appendChild(miniChart(g, +parts[i + 1], +parts[i + 2]));
  }
}

function miniChart(g, from, to) {
  const pts = g.massbalance.filter((p) => p.annual_mm_we != null && p.year >= Math.min(from, to) && p.year <= Math.max(from, to));
  const fig = document.createElement('figure');
  fig.className = 'msg-chart';
  if (pts.length < 2) return fig;
  const W = 300, H = 70;
  const span = `${L('Jahresbilanz', 'Annual balance')} ${pts[0].year} ${L('bis', 'to')} ${pts[pts.length - 1].year}`;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': span }, fig);
  const vals = pts.map((p) => p.annual_mm_we / 1000);
  const max = Math.max(0.1, ...vals), min = Math.min(-0.1, ...vals);
  const sy = (v) => 4 + ((max - v) / (max - min)) * (H - 8);
  const bw = W / pts.length;
  pts.forEach((p, i) => {
    const v = p.annual_mm_we / 1000;
    const y = Math.min(sy(0), sy(v));
    const rect = svgEl('rect', { x: i * bw + 0.5, y, width: Math.max(1, bw - 1.5), height: Math.max(1, Math.abs(sy(v) - sy(0))), class: v < 0 ? 'bar-minus' : 'bar-plus', rx: Math.min(2, bw / 3) }, svg);
    const t = svgEl('title', {}, rect);
    t.textContent = `${p.year}: ${signed(v, 2)} m`;
  });
  svgEl('line', { class: 'zero', x1: 0, x2: W, y1: sy(0), y2: sy(0) }, svg);
  const cap = document.createElement('figcaption');
  cap.textContent = `${span}, ${L('Meter Wasser', 'metres of water')} (GLAMOS)`;
  fig.appendChild(cap);
  return fig;
}

async function toError(res) {
  if (res.status === 404 || res.status === 405 || res.status === 501) {
    return new Error(L(
      'Der Chat braucht den kleinen Server dieses Projekts. Starte die Seite mit «npm start» statt mit einem reinen Dateiserver (siehe README).',
      'The chat needs this project’s small server. Start the page with “npm start” instead of a plain file server (see README).',
    ));
  }
  try {
    const j = await res.json();
    return new Error(j.error || `${L('Fehler', 'Error')} ${res.status}`);
  } catch {
    return new Error(L(`Der Server antwortet mit Fehler ${res.status}.`, `The server responded with error ${res.status}.`));
  }
}
