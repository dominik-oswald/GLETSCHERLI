// Gespräch als Seitenleiste (überall erreichbar, ohne die Bühne zu verlassen). Antworten kommen
// gestreamt von /api/chat; der Server hält den API-Schlüssel und setzt Datenpunkt, Diagramm und
// Modus in den Prompt.
//
// An: einen der vier Gletscher, den Erklärer (erklärt Diagramme und Messmethoden) oder das Team:
// der gewählte Gletscher, sein Vergleichsgletscher und der Erklärer beantworten dieselbe Frage
// nebeneinander, jeder aus seiner Sicht.
// Marker [[zeige aletsch massenbilanz 2015-2025]] in einer Antwort werden zu einem Mini-Chart aus
// den echten Daten (nicht aus Zahlen des Modells). Logik aus V3 übernommen.

import { L, getLang, onLang } from './i18n.js';
import { h, svgEl, signed } from './util.js';
import { lossBin, ramp, nameOf, ROLE, COLOR, NAME } from './data.js';
import { CHAT_ENDPOINT } from './config.js';

const MAX_QUESTIONS = 12; // pro Stimme und Besuch
const CHAT_FOCUS = { slug: 'aletsch' };
const MARKER = /\[\[zeige\s+(aletsch|silvretta|clariden|pizol|beide)\s+(massenbilanz|laenge|flaeche|schneegrenze)\s+(\d{4})\s*[-–]\s*(\d{4})\]\]/g;
const VOICES = ['aletsch', 'silvretta', 'clariden', 'pizol', 'erklaerer'];
const SERIES_LABEL = {
  massenbilanz: ['Massenbilanz', 'mass balance'], laenge: ['Länge', 'length'],
  schneegrenze: ['Schneegrenze', 'snow line'], flaeche: ['Fläche', 'area'],
};
const CHART_LABEL = {
  areas: ['Vier Flächen im Massstab', 'four areas to scale'], grid: ['Quadrat pro Jahr', 'one square per year'], bars: ['Balken pro Jahr', 'bars per year'],
  split: ['Winter und Sommer', 'winter and summer'], cum: ['Summe seit Messbeginn', 'total since the first year'], snow: ['Schneegrenze', 'snow line'],
  length: ['Länge der Zunge', 'tongue length'], compare: ['Gleiche Sommer', 'same summers'], future: ['Was bleibt', 'what remains'],
};
const chartLabel = (id) => { const [v, s] = id.split('-'); const l = CHART_LABEL[v]; return l ? [`${l[0]} (${NAME[s] || ''})`, `${l[1]} (${NAME[s] || ''})`] : [id, id]; };

const EXAMPLES = {
  aletsch: [['Was war dein schlimmstes Jahr?', 'What was your worst year?'], ['Bekommst du weniger Schnee als früher?', 'Do you get less snow than you used to?'], ['Warum bist du 1948 trotz Rekordplus kürzer geworden?', 'Why did you get shorter in 1948 despite your record gain?']],
  silvretta: [['Warum schwankst du so stark?', 'Why do you swing so much?'], ['Was war 1947 los?', 'What happened in 1947?'], ['Wie oft lag deine Schneegrenze über dem Gipfel?', 'How often was your snow line above the top?']],
  clariden: [['Warum hattest du mehr Plusjahre als die anderen?', 'Why did you have more gain years than the others?'], ['Warum fehlen 1994 und 1995?', 'Why are 1994 and 1995 missing?'], ['Warum wird deine Zunge nicht mehr gemessen?', 'Why is your tongue no longer measured?']],
  pizol: [['Wie ist es, kein Nährgebiet zu haben?', 'What is it like to have no accumulation area?'], ['Warum bist du in den 1960ern gewachsen?', 'Why did you grow in the 1960s?'], ['Warum wirst du nicht mehr gemessen?', 'Why are you no longer measured?']],
  erklaerer: [['Was heisst Massenbilanz?', 'What does mass balance mean?'], ['Wie wird ein Gletscher gemessen?', 'How is a glacier measured?'], ['Warum zählt ein Gletscherjahr von Oktober bis September?', 'Why does a glacier year run from October to September?']],
  team: [['Was war 2022 los?', 'What happened in 2022?'], ['Was könnt ihr voneinander lernen?', 'What can you learn from each other?'], ['Was wisst ihr über die Zukunft?', 'What do you know about the future?']],
};

export function initChat(data) {
  const dlg = document.querySelector('[data-chat]');
  const log = dlg.querySelector('[data-chat-log]');
  const form = dlg.querySelector('[data-chat-form]');
  const input = form.querySelector('textarea');
  const submit = form.querySelector('button[type="submit"]');
  const errorEl = dlg.querySelector('[data-chat-error]');
  const ctxEl = dlg.querySelector('[data-chat-ctx]');
  const toGroup = dlg.querySelector('[data-chat-to]');
  const exEl = dlg.querySelector('[data-chat-examples]');
  const history = Object.fromEntries(VOICES.map((v) => [v, []]));
  let focus = 'aletsch'; // Gletscher der Story: Team = er, sein Vergleich und der Erklärer
  const PARTNER = { aletsch: 'silvretta', silvretta: 'aletsch', clariden: 'silvretta', pizol: 'aletsch' };
  const teamOf = () => [focus, PARTNER[focus], 'erklaerer'];
  let to = 'team';
  let ctx = { point: null, chart: null };
  let busy = false;

  // ---------- Empfänger
  function setFocus(slug) {
    focus = slug;
    CHAT_FOCUS.slug = slug;
    const tb = toGroup.querySelector('[data-to="team"]');
    if (tb) tb.title = teamOf().map(nameOf).join(', ');
    renderTeamNote();
  }
  function renderTeamNote() {
    const n = dlg.querySelector('[data-chat-team]');
    if (n) n.textContent = L(`Team: ${teamOf().map(nameOf).join(', ')}`, `Team: ${teamOf().map(nameOf).join(', ')}`);
  }
  function setTo(next) {
    to = next;
    for (const b of toGroup.querySelectorAll('[data-to]')) b.setAttribute('aria-checked', String(b.dataset.to === to));
    renderExamples();
  }
  toGroup.addEventListener('click', (e) => { const b = e.target.closest('[data-to]'); if (b) setTo(b.dataset.to); });
  toGroup.addEventListener('keydown', (e) => {
    const order = [...VOICES, 'team'];
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setTo(order[(order.indexOf(to) + d + order.length) % order.length]);
    toGroup.querySelector(`[data-to="${to}"]`).focus();
  });

  // ---------- Kontext: Datenpunkt und Diagramm
  function renderCtx() {
    const parts = [];
    if (ctx.point) parts.push(L(`Datenpunkt: ${nameOf(ctx.point.glacier)}, ${SERIES_LABEL[ctx.point.series][0]} ${ctx.point.year}`, `Data point: ${nameOf(ctx.point.glacier)}, ${SERIES_LABEL[ctx.point.series][1]} ${ctx.point.year}`));
    if (ctx.chart) parts.push(L(`Diagramm: ${chartLabel(ctx.chart)[0]}`, `Chart: ${chartLabel(ctx.chart)[1]}`));
    ctxEl.hidden = !parts.length;
    ctxEl.replaceChildren(h('span', {}, parts.join('. ')));
    if (parts.length) {
      const x = h('button', { type: 'button', class: 'link-btn' }, L('entfernen', 'remove'));
      x.addEventListener('click', () => { ctx = { point: null, chart: null }; renderCtx(); });
      ctxEl.append(' ', x);
    }
  }

  function renderExamples() {
    exEl.replaceChildren(...EXAMPLES[to].map(([de, en]) => {
      const b = h('button', { type: 'button', class: 'chip' }, L(de, en));
      b.addEventListener('click', () => ask(L(de, en)));
      return b;
    }));
  }

  /** Von aussen: Gespräch öffnen, optional mit Frage, Empfänger und Kontext */
  function open({ q = '', to: target = null, point = null, chart = null, send = false, glacier = null } = {}) {
    if (glacier) setFocus(glacier);
    if (target) setTo(target === 'both' ? 'team' : target);
    ctx = { point, chart };
    renderCtx();
    input.value = q;
    if (!dlg.open) dlg.showModal();
    document.documentElement.classList.add('chat-open');
    if (send && q) ask(q);
    else input.focus();
  }
  dlg.addEventListener('close', () => document.documentElement.classList.remove('chat-open'));
  dlg.querySelector('[data-chat-close]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (q) ask(q);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });

  async function ask(q) {
    if (busy) return;
    const targets = to === 'team' ? teamOf() : [to];
    for (const t of targets) {
      if (history[t].filter((m) => m.role === 'user').length >= MAX_QUESTIONS) {
        return showError(L(`Für diesen Besuch sind ${MAX_QUESTIONS} Fragen an ${nameOf(t)} möglich.`, `You can ask ${nameOf(t)} ${MAX_QUESTIONS} questions per visit.`));
      }
    }
    showError('');
    busy = true; submit.disabled = true; input.value = '';
    const team = targets.length > 1;
    const you = h('li', { class: 'turn turn--you' });
    you.append(h('span', { class: 'who-line' }, L('Du', 'You')), h('p', {}, q));
    if (ctx.point || ctx.chart) you.append(h('p', { class: 'turn-ctx' }, ctxEl.textContent.replace(/entfernen$|remove$/, '').trim()));
    log.append(you);
    const row = h('li', { class: `turn-row ${team ? 'turn-row--team' : ''}` });
    log.append(row);
    const { point, chart } = ctx;
    ctx = { point: null, chart: null };
    renderCtx();
    await Promise.all(targets.map((t) => stream(t, q, row, {
      team,
      chart: chart || undefined,
      point: point ? { ...point } : undefined,
    })));
    busy = false; submit.disabled = false;
    input.focus();
  }

  async function stream(slug, q, row, extra) {
    const ans = h('div', { class: `turn turn--${slug}` });
    ans.append(h('span', { class: 'who-line' }, nameOf(slug)), h('p', { class: 'wait' }, L('antwortet …', 'answering …')));
    row.append(ans);
    history[slug].push({ role: 'user', content: q });
    let text = '';
    try {
      const res = await fetch(CHAT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice: slug, lang: getLang(), messages: history[slug], ...extra }),
      });
      if (!res.ok || !res.body) throw await toError(res);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        fill(ans, text.replace(MARKER, '').replace(/\[\[[^\]]*$/, ''), null);
        log.scrollTop = log.scrollHeight;
      }
      if (!text.trim()) throw new Error(L('Keine Antwort erhalten. Versuch es nochmals.', 'No answer received. Please try again.'));
      fill(ans, text, data);
      history[slug].push({ role: 'assistant', content: text });
    } catch (err) {
      history[slug].pop();
      ans.replaceChildren(h('span', { class: 'who-line' }, nameOf(slug)), h('p', { class: 'turn-error' }, err.message));
    }
    log.scrollTop = log.scrollHeight;
  }

  function showError(msg) { errorEl.textContent = msg; errorEl.hidden = !msg; }

  function hello() {
    log.replaceChildren(...VOICES.map((s) => {
      const li = h('li', { class: `turn turn--${s}` });
      li.append(h('span', { class: 'who-line' }, `${nameOf(s)} `), h('p', {}, {
        aletsch: L('Frag mich nach einem Jahr, irgendeinem seit 1915. Ich habe es aufgeschrieben.', 'Ask me about a year, any year since 1915. I have written it down.'),
        silvretta: L('Frag mich nach dem Wetter eines Jahres. Ich habe es gespürt.', 'Ask me about the weather of a year. I felt it.'),
        clariden: L('Ich bin auch seit 1915 dabei. Und ich gebe nicht so schnell auf.', 'I have been measured since 1915 too. And I don’t give up easily.'),
        pizol: L('Oder frag mich. Aber schnell.', 'Or ask me. But be quick.'),
        erklaerer: L('Und ich erkläre dir die Diagramme und wie gemessen wird.', 'And I explain the charts and how glaciers are measured.'),
      }[s]));
      li.firstChild.append(h('span', { class: 'who-role' }, ROLE[s]()));
      return li;
    }));
  }
  hello();
  renderExamples();
  onLang(() => { renderExamples(); renderCtx(); renderTeamNote(); if (VOICES.every((v) => !history[v].length)) hello(); });
  setFocus('aletsch');

  return { open, setFocus };
}

/** Text in Absätze, Marker in Mini-Charts. Kein HTML vom Modell. */
function fill(el, text, data) {
  const who = el.querySelector('.who-line');
  el.replaceChildren(who);
  const clean = text.replace(/\*\*/g, '');
  const parts = data ? clean.split(MARKER) : [clean];
  for (let i = 0; i < parts.length; i += 5) {
    for (const para of parts[i].split(/\n{2,}/)) if (para.trim()) el.append(h('p', {}, para.trim()));
    if (data && parts[i + 1]) {
      const fig = miniChart(data, parts[i + 1], parts[i + 2], +parts[i + 3], +parts[i + 4]);
      if (fig) el.append(fig);
    }
  }
}

function miniChart(data, who, series, a, b) {
  const from = Math.min(a, b), to = Math.max(a, b);
  const slugs = who === 'beide' ? [CHAT_FOCUS.slug, { aletsch: 'silvretta', silvretta: 'aletsch', clariden: 'silvretta', pizol: 'aletsch' }[CHAT_FOCUS.slug]] : [who];
  const color = COLOR;
  const rows = slugs.map((s) => {
    const g = data[s];
    if (series === 'laenge') {
      return { s, cells: g.length.filter((o) => o.year >= from && o.year <= to).map((o) => ({ t: `${o.year}: ${signed(o.dL_m, o.dL_m % 1 ? 1 : 0)} m`, fill: o.dL_m < 0 ? color[s] : o.dL_m > 0 ? 'var(--paper-2)' : 'var(--rule)', stroke: o.dL_m > 0 ? 'var(--ink)' : null })) };
    }
    if (series === 'massenbilanz' || series === 'schneegrenze') {
      const cells = [];
      for (let y = from; y <= to; y++) {
        const x = g.mbByYear.get(y);
        if (!x) { cells.push({ t: `${y}: ${L('nicht gemessen', 'not measured')}`, dash: true }); continue; }
        if (series === 'schneegrenze') cells.push({ t: `${y}: ${x.ela_m} m`, fill: ramp(s, x.ela_m > x.h_max_m ? 5 : 1) });
        else {
          const bin = lossBin(x.annual_mm);
          cells.push({ t: `${y}: ${signed(x.annual_mm)} mm`, fill: bin ? ramp(s, bin) : 'var(--paper-2)', stroke: bin ? null : color[s] });
        }
      }
      return { s, cells };
    }
    return { s, cells: [] };
  }).filter((r) => r.cells.length);
  if (!rows.length) return null;
  const C = 12, G = 3, LBL = 52;
  const maxN = Math.max(...rows.map((r) => r.cells.length));
  const W = LBL + maxN * (C + G), H = rows.length * (C + 8);
  const fig = h('figure');
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' }, fig);
  svg.style.maxWidth = `${W}px`;
  rows.forEach((r, ri) => {
    const y0 = ri * (C + 8);
    const t = svgEl('text', { x: 0, y: y0 + C - 2, class: 'mini-label' }, svg);
    t.textContent = NAME[r.s];
    r.cells.forEach((c, i) => {
      const rect = svgEl('rect', { x: LBL + i * (C + G) + 0.75, y: y0 + 0.75, width: C - 1.5, height: C - 1.5 }, svg);
      rect.style.fill = c.fill || 'transparent';
      if (c.stroke) { rect.style.stroke = c.stroke; rect.style.strokeWidth = 1.5; }
      if (c.dash) { rect.style.stroke = 'var(--rule-2)'; rect.style.strokeDasharray = '2 2'; }
      svgEl('title', {}, rect).textContent = c.t;
    });
  });
  const label = L(`${SERIES_LABEL[series][0]} ${from} bis ${to}, ein Quadrat pro Messung (GLAMOS)`, `${SERIES_LABEL[series][1]} ${from} to ${to}, one square per measurement (GLAMOS)`);
  svg.setAttribute('aria-label', label);
  fig.append(h('figcaption', {}, label));
  return fig;
}

async function toError(res) {
  if (res.status === 404 || res.status === 405 || res.status === 501) {
    return new Error(L(
      'Das Gespräch braucht den kleinen Server dieses Projekts. Starte die Seite mit «npm start» statt mit einem reinen Dateiserver (siehe README). Die Antworten der Gletscher im Diagramm funktionieren auch ohne.',
      'The conversation needs this project’s small server. Start the page with “npm start” instead of a plain file server (see README). The glaciers’ answers in the chart work without it.',
    ));
  }
  try {
    const j = await res.json();
    return new Error(j.error || `${L('Fehler', 'Error')} ${res.status}`);
  } catch {
    return new Error(L(`Der Server antwortet mit Fehler ${res.status}.`, `The server responded with error ${res.status}.`));
  }
}
