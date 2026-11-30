// Kapitel 6: Gespräch mit Aletsch und Pizol. Antworten kommen gestreamt von /api/chat
// (der Server hält den API-Schlüssel und setzt Datenpunkt und Duo-Modus in den Prompt).
//
// - «An»: Aletsch, Pizol oder beide. Beide = zwei getrennte Anfragen, Antworten nebeneinander.
// - «Frag nach» in der Story (Ereignis glacier:ask) setzt den Datenpunkt und füllt die Frage vor.
// - Der Gletscher kann [[zeige aletsch massenbilanz 2015-2025]] schreiben; daraus wird hier
//   ein kleines Einheiten-Chart aus den echten Daten (nicht aus Zahlen des Modells).

import { L, getLang, onLang } from './i18n.js';
import { h, svgEl, signed } from './util.js';
import { lossBin, ramp, NAME, COLOR } from './data.js';

const ENDPOINT = '/api/chat';
const MAX_QUESTIONS = 12; // pro Gletscher und Besuch
const MARKER = /\[\[zeige\s+(aletsch|pizol|beide)\s+(massenbilanz|laenge|flaeche|schneegrenze)\s+(\d{4})\s*[-–]\s*(\d{4})\]\]/g;
const SERIES_LABEL = {
  massenbilanz: ['Massenbilanz', 'mass balance'], laenge: ['Länge', 'length'],
  schneegrenze: ['Schneegrenze', 'snow line'], flaeche: ['Fläche', 'area'],
};

// Kurz auf dem Knopf (kein Umbruch), vollständig als Frage an den Gletscher: [an, kurz DE, kurz EN, Frage DE, Frage EN]
const EXAMPLES = [
  ['aletsch', 'Dein schlimmstes Jahr?', 'Your worst year?', 'Was war dein schlimmstes Jahr?', 'What was your worst year?'],
  ['aletsch', 'Warum 1948 kürzer, trotz Plus?', 'Why shorter in 1948, despite the gain?', 'Warum bist du 1948 trotz Rekordplus kürzer geworden?', 'Why did you get shorter in 1948 despite your record gain?'],
  ['aletsch', 'Wie viel Eis seit 1927?', 'How much ice since 1927?', 'Wie viel Eis hast du seit 1927 verloren?', 'How much ice have you lost since 1927?'],
  ['aletsch', 'Weniger Schnee als früher?', 'Less snow than before?', 'Bekommst du weniger Schnee als früher?', 'Do you get less snow than you used to?'],
  ['pizol', 'Wie ist es ohne Nährgebiet?', 'Life with no accumulation area?', 'Wie ist es, kein Nährgebiet zu haben?', 'What is it like to have no accumulation area?'],
  ['pizol', 'Warum in den 60ern gewachsen?', 'Why did you grow in the 60s?', 'Warum bist du in den 1960ern gewachsen?', 'Why did you grow in the 1960s?'],
  ['pizol', 'Warum nicht mehr gemessen?', 'Why are you no longer measured?', 'Warum wirst du nicht mehr gemessen?', 'Why are you no longer measured?'],
  ['pizol', 'Was ist von dir übrig?', 'What is left of you?', 'Was ist von dir noch übrig?', 'What is left of you?'],
  ['both', 'Was war 2022 los?', 'What happened in 2022?', 'Was war 2022 bei euch los?', 'What happened to you in 2022?'],
  ['both', 'Wer verlor 2009 mehr?', 'Who lost more in 2009?', 'Wer von euch hat 2009 mehr verloren, und warum?', 'Which of you lost more in 2009, and why?'],
  ['both', 'Was lernt ihr voneinander?', 'What do you learn from each other?', 'Was könnt ihr voneinander lernen?', 'What can you learn from each other?'],
  ['both', 'Was wisst ihr über die Zukunft?', 'What about your future?', 'Was wisst ihr über eure Zukunft?', 'What do you know about your future?'],
];

export function initChat(data) {
  const root = document.querySelector('#gespraech');
  const form = root.querySelector('[data-ask-form]');
  const input = form.querySelector('textarea');
  const submit = form.querySelector('button[type="submit"]');
  const errorEl = form.querySelector('[data-ask-error]');
  const pointEl = form.querySelector('[data-ask-point]');
  const pointText = form.querySelector('[data-ask-point-text]');
  const toGroup = form.querySelector('.ask-to');
  const replyRow = root.querySelector('[data-reply-row]');
  const logs = { aletsch: root.querySelector('[data-log="aletsch"]'), pizol: root.querySelector('[data-log="pizol"]') };
  const history = { aletsch: [], pizol: [] };
  let to = 'both';
  let pending = null;          // { point, label }
  let lastDuo = null;          // { aletsch: text, pizol: text }
  let busy = false;

  // ---------- Empfänger
  function setTo(next) {
    to = next;
    for (const b of toGroup.querySelectorAll('[data-to]')) b.setAttribute('aria-checked', String(b.dataset.to === to));
  }
  toGroup.addEventListener('click', (e) => { const b = e.target.closest('[data-to]'); if (b) setTo(b.dataset.to); });
  toGroup.addEventListener('keydown', (e) => {
    const order = ['aletsch', 'pizol', 'both'];
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setTo(order[(order.indexOf(to) + d + 3) % 3]);
    toGroup.querySelector(`[data-to="${to}"]`).focus();
  });

  // ---------- Datenpunkt aus der Story
  function setPoint(point) {
    pending = point ? { point } : null;
    pointEl.hidden = !pending;
    renderPoint();
  }
  function renderPoint() {
    if (!pending) return;
    const p = pending.point;
    pointText.textContent = L(
      `Datenpunkt: ${NAME[p.glacier]}, ${SERIES_LABEL[p.series][0]} ${p.year}`,
      `Data point: ${NAME[p.glacier]}, ${SERIES_LABEL[p.series][1]} ${p.year}`,
    );
  }
  form.querySelector('[data-ask-point-clear]').addEventListener('click', () => setPoint(null));

  document.addEventListener('glacier:ask', (e) => {
    const { point, q, duo } = e.detail;
    setTo(duo ? 'both' : point.glacier);
    setPoint(point);
    input.value = q;
    document.dispatchEvent(new CustomEvent('page:goto', { detail: { id: 'gespraech-log', then: () => input.focus({ preventScroll: true }) } }));
  });
  // Knöpfe «Frag nach» in den Ereignis-Karten
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ask]');
    if (!b) return;
    document.dispatchEvent(new CustomEvent('glacier:ask', {
      detail: { point: JSON.parse(b.dataset.ask), q: b.dataset.q, duo: b.dataset.duo === '1' },
    }));
  });

  // ---------- Beispiele
  const exList = root.querySelector('[data-examples]');
  function renderExamples() {
    // Eine Zeile pro Empfänger, der Empfänger steht einmal davor
    exList.replaceChildren(...['aletsch', 'pizol', 'both'].map((target) => {
      const li = h('li');
      li.append(h('p', { class: 'to' }, target === 'both' ? L('An beide', 'To both') : L(`An ${NAME[target]}`, `To ${NAME[target]}`)));
      const qs = h('ul', { class: 'example-qs' });
      for (const [t, de, en, qDe, qEn] of EXAMPLES) {
        if (t !== target) continue;
        const item = h('li');
        const btn = h('button', { type: 'button', 'aria-label': L(qDe, qEn) }, L(de, en));
        btn.addEventListener('click', () => { setTo(target); setPoint(null); ask(L(qDe, qEn)); });
        item.append(btn);
        qs.append(item);
      }
      li.append(qs);
      return li;
    }));
  }
  renderExamples();
  onLang(() => { renderExamples(); renderPoint(); });

  // ---------- Fragen
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (q) ask(q);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });

  async function ask(q, { other = null, shown = q } = {}) {
    if (busy) return;
    const targets = to === 'both' ? ['aletsch', 'pizol'] : [to];
    for (const t of targets) {
      if (history[t].filter((m) => m.role === 'user').length >= MAX_QUESTIONS) {
        return showError(L(`Für diesen Besuch sind ${MAX_QUESTIONS} Fragen an ${NAME[t]} möglich.`, `You can ask ${NAME[t]} ${MAX_QUESTIONS} questions per visit.`));
      }
    }
    showError('');
    busy = true; submit.disabled = true; input.value = '';
    replyRow.hidden = true;
    const duo = targets.length > 1;
    const point = pending?.point;
    setPoint(null);
    const results = await Promise.all(targets.map((t) => stream(t, q, shown, {
      duo,
      point: point ? { ...point, glacier: t } : undefined,
      other: other?.[t],
    })));
    busy = false; submit.disabled = false;
    if (point && results.some((r) => r === null)) setPoint(point); // Frage samt Datenpunkt nochmals stellbar
    if (duo && !other && results.every(Boolean)) {
      lastDuo = { aletsch: results[0], pizol: results[1] };
      replyRow.hidden = false;
    }
  }

  replyRow.querySelector('[data-reply]').addEventListener('click', () => {
    if (!lastDuo) return;
    setTo('both');
    const other = { aletsch: lastDuo.pizol, pizol: lastDuo.aletsch };
    lastDuo = null;
    ask(L('Was sagst du zur Antwort des anderen?', 'What do you make of the other one’s answer?'), {
      other, shown: L('Antwortet euch.', 'Answer each other.'),
    });
  });

  /** Eine Anfrage an einen Gletscher, Antwort gestreamt in seine Spalte. Gibt den Text zurück oder null. */
  async function stream(slug, q, shown, extra) {
    const log = logs[slug];
    const you = turn(log, 'you', L('Du', 'You'));
    you.append(h('p', {}, shown));
    const ans = turn(log, slug, NAME[slug]);
    const wait = h('p', { class: 'wait' }, L('antwortet …', 'answering …'));
    ans.append(wait);
    history[slug].push({ role: 'user', content: q });
    let text = '';
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ glacier: slug, lang: getLang(), messages: history[slug], ...extra }),
      });
      if (!res.ok || !res.body) throw await toError(res);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        // Während des Schreibens Marker (auch halbe) ausblenden
        fill(ans, text.replace(MARKER, '').replace(/\[\[[^\]]*$/, ''), null);
      }
      if (!text.trim()) throw new Error(L('Keine Antwort erhalten. Versuch es nochmals.', 'No answer received. Please try again.'));
      fill(ans, text, data);
      history[slug].push({ role: 'assistant', content: text });
      return text;
    } catch (err) {
      history[slug].pop();
      ans.replaceChildren(h('span', { class: 'who' }, NAME[slug]), h('p', { class: 'turn-error' }, err.message));
      if (!input.value) input.value = q === shown ? q : '';
      return null;
    }
  }

  function turn(log, who, name) {
    const li = h('li', { class: `turn turn--${who}` });
    li.append(h('span', { class: 'who' }, name));
    log.append(li);
    return li;
  }

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = !msg;
  }
}

/** Text in Absätze, Marker in Mini-Charts. Kein HTML vom Modell. */
function fill(li, text, data) {
  const who = li.querySelector('.who');
  li.replaceChildren(who);
  const clean = text.replace(/\*\*/g, '');
  const parts = data ? clean.split(MARKER) : [clean];
  // split mit vier Gruppen: [text, gletscher, reihe, von, bis, text, …]
  for (let i = 0; i < parts.length; i += 5) {
    for (const para of parts[i].split(/\n{2,}/)) {
      if (para.trim()) li.append(h('p', {}, para.trim()));
    }
    if (data && parts[i + 1]) {
      const fig = miniChart(data, parts[i + 1], parts[i + 2], +parts[i + 3], +parts[i + 4]);
      if (fig) li.append(fig);
    }
  }
}

function miniChart(data, who, series, a, b) {
  const from = Math.min(a, b), to = Math.max(a, b);
  const slugs = who === 'beide' ? ['aletsch', 'pizol'] : [who];
  const rows = slugs.map((s) => {
    const g = data[s];
    if (series === 'laenge') {
      return { s, cells: g.length.filter((o) => o.year >= from && o.year <= to).map((o) => ({ t: `${o.year}: ${signed(o.dL_m, o.dL_m % 1 ? 1 : 0)} m`, fill: o.dL_m < 0 ? COLOR[s] : o.dL_m > 0 ? 'var(--paper-2)' : 'var(--rule)', stroke: o.dL_m > 0 ? 'var(--ink)' : null })) };
    }
    if (series === 'massenbilanz' || series === 'schneegrenze') {
      const cells = [];
      for (let y = from; y <= to; y++) {
        const x = g.mbByYear.get(y);
        if (!x) { cells.push({ t: `${y}: ${L('nicht gemessen', 'not measured')}`, dash: true }); continue; }
        if (series === 'schneegrenze') {
          const above = x.ela_m > x.h_max_m;
          cells.push({ t: `${y}: ${x.ela_m} m`, fill: ramp(s, above ? 5 : 1) });
        } else {
          const bin = lossBin(x.annual_mm);
          cells.push({ t: `${y}: ${signed(x.annual_mm)} mm`, fill: bin ? ramp(s, bin) : 'var(--paper-2)', stroke: bin ? null : COLOR[s] });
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
    const t = svgEl('text', { x: 0, y: y0 + C - 2, class: 'u-label u-label--strong' }, svg);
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
