// Kapitel 8: Vier Gletscher. Gleiche Achsen für alle Sparklines; die Fläche schrumpft einmal,
// wenn die Karte ins Bild kommt (die eine Einblendung der Seite, ohne Script sofort im Endzustand).
// Kapitel 9: Liste zum Starten des Chats.

import { svgEl, signed, fmt1 } from './util.js';
import { L, onLang } from './i18n.js';

const CANTON = { VS: ['Wallis', 'Valais'], GL: ['Glarus', 'Glarus'] };
const BLUE_NEWS = 'https://www.bluewin.ch/en/news/switzerland/there-s-nothing-left-of-the-griess-glacier-li.3607111';

// Rollenname aus dem Konzept (die Faktenblätter enthalten ihn nur auf Deutsch)
const ROLE = {
  aletsch: ['der Riese', 'the Giant'],
  clariden: ['der Chronist', 'the Chronicler'],
  gries: ['der Sterbende', 'the Dying One'],
  griessfirn: ['der Geist', 'the Ghost'],
};
export const role = (slug) => L(...ROLE[slug]);

// Redaktionelle Texte pro Gletscher (keine Messwerte), je [Deutsch, Englisch].
// Die Fragen in chips müssen in beiden Sprachen in derselben Reihenfolge stehen.
const PERSONA_UI = {
  aletsch: {
    me: ['Ich bin der Grosse Aletschgletscher', 'I am the Great Aletsch Glacier'],
    talk: ['Mit dem Riesen sprechen', 'Talk to the Giant'],
    short: ['Grosser Aletsch', 'Great Aletsch'],
    chips: [
      ['Wie gross bist du?', 'How big are you?'],
      ['Was war dein schlimmstes Jahr?', 'What was your worst year?'],
      ['Wie warst du 1914?', 'What were you like in 1914?'],
      ['Wie viel verlierst du gerade?', 'How much are you losing right now?'],
    ],
  },
  clariden: {
    me: ['Ich bin der Claridenfirn', 'I am the Claridenfirn'],
    talk: ['Mit dem Chronisten sprechen', 'Talk to the Chronicler'],
    short: ['Claridenfirn', 'Claridenfirn'],
    chips: [
      ['Seit wann wirst du gemessen?', 'How long have you been measured?'],
      ['Was war dein schlimmstes Jahr?', 'What was your worst year?'],
      ['Gab es auch gute Jahre?', 'Were there good years too?'],
      ['Wie warst du 1914?', 'What were you like in 1914?'],
    ],
  },
  gries: {
    me: ['Ich bin der Griesgletscher', 'I am the Gries Glacier'],
    talk: ['Mit dem Sterbenden sprechen', 'Talk to the Dying One'],
    short: ['Griesgletscher', 'Gries Glacier'],
    chips: [
      ['Wie lange hast du noch?', 'How long do you have left?'],
      ['Was war dein schlimmstes Jahr?', 'What was your worst year?'],
      ['Wie viel kürzer bist du geworden?', 'How much shorter have you become?'],
    ],
  },
  griessfirn: {
    me: ['Ich war der Griessfirn', 'I was the Griessfirn'],
    talk: ['Mit dem Geist sprechen', 'Talk to the Ghost'],
    short: ['Griessfirn', 'Griessfirn'],
    chips: [
      ['Was ist mit dir passiert?', 'What happened to you?'],
      ['Wann wurdest du zuletzt gemessen?', 'When were you last measured?'],
      ['Wie gross warst du einmal?', 'How big were you once?'],
    ],
    note: [
      `Massenbilanz nur 1948 bis 1985 gemessen. Im Sommer 2026 ist der Rest verschwunden (<a href="${BLUE_NEWS}" target="_blank" rel="noopener">blue News</a>).`,
      `Mass balance measured only from 1948 to 1985. What was left disappeared in summer 2026 (<a href="${BLUE_NEWS}" target="_blank" rel="noopener">blue News</a>).`,
    ],
  },
};

/** Texte eines Gletschers in der aktuellen Sprache; allChips: jede Frage in beiden Sprachen */
export function persona(slug) {
  const p = PERSONA_UI[slug];
  return {
    me: L(...p.me),
    talk: L(...p.talk),
    short: L(...p.short),
    chips: p.chips.map((c) => L(...c)),
    allChips: p.chips,
    note: p.note && L(...p.note),
  };
}

const km2 = (v) => (v < 1 ? v.toFixed(2) : fmt1(v));
const canton = (c) => (CANTON[c] ? L(...CANTON[c]) : c);

export function initFour(glaciers, openChat, story) {
  const list = document.querySelector('[data-cards]');

  // Gemeinsame Achsen für alle Sparklines
  const all = glaciers.flatMap((g) => g.massbalance.filter((p) => p.annual_mm_we != null));
  const ax = {
    X0: 1914, X1: Math.max(...all.map((p) => p.year)),
    Y0: Math.min(0, ...all.map((p) => p.cumulative_m_we)), Y1: Math.max(0, ...all.map((p) => p.cumulative_m_we)),
  };
  const gries = story.gries_aar0;
  const talk = document.querySelector('[data-talk-list]');
  const seen = new Set(); // Karten, deren Einblendung schon gelaufen ist

  // Einblendung: Fläche schrumpft einmal, wenn die Karten sichtbar werden
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-seen');
      seen.add(e.target.dataset.slug);
      io.unobserve(e.target);
    }
  }, { threshold: 0.45 });

  function card(g) {
    const s = g.summary;
    const ui = persona(g.slug);
    const note = g.slug === 'gries'
      ? L(`Seit ${gries.since} blieb in ${gries.years.length} von ${gries.measured} Sommern nirgends Schnee liegen.`, `In ${gries.years.length} of ${gries.measured} summers since ${gries.since}, no snow survived anywhere.`)
      : ui.note;
    const li = document.createElement('li');
    li.className = seen.has(g.slug) ? 'card is-seen' : 'card';
    li.dataset.slug = g.slug;
    li.innerHTML = `
      <div>
        <h3>${ui.short}</h3>
        <p class="card-role">${role(g.slug)}, ${canton(g.canton)}</p>
      </div>
      <figure class="card-glyph"><svg role="img" aria-label="${L('Fläche', 'Area')} ${s.area_first.year}: ${km2(s.area_first.km2)} km², ${s.area_now.year}: ${km2(s.area_now.km2)} km²"></svg></figure>
      <dl class="stats">
        <div><dt>${L('Fläche seit', 'Area since')} ${s.area_first.year}</dt><dd>${signed(-s.area_loss_percent, 0)}${L('&nbsp;', '')}%</dd></div>
        <div><dt>${L('Zunge', 'Tongue')} ${s.length_first_year} ${L('bis', 'to')} ${s.length_last_year}</dt><dd>${signed(s.length_change_total_m, 0)}&nbsp;m</dd></div>
      </dl>
      <figure class="spark"><figcaption>${L('Massenbilanz seit Messbeginn, m', 'Cumulative mass balance, m')}</figcaption><svg role="img" aria-label="${L('Massenbilanz aufsummiert', 'Cumulative mass balance')} ${s.first_massbalance_year} ${L('bis', 'to')} ${s.last_massbalance_year}: ${signed(s.cumulative_massbalance_m_we)} m"></svg></figure>
      ${note ? `<p class="card-note">${note}</p>` : ''}
      <button class="btn btn--secondary" type="button">${ui.talk}</button>`;
    li.querySelector('button').addEventListener('click', () => openChat(g.slug));
    list.appendChild(li);
    drawGlyph(li.querySelector('.card-glyph svg'), s);
    drawSpark(li.querySelector('.spark svg'), g, ax);
    if (!seen.has(g.slug)) io.observe(li);
  }

  function render() {
    io.disconnect();
    list.innerHTML = '';
    glaciers.forEach(card);
    // Kapitel 9: Gesprächsliste
    talk.innerHTML = glaciers.map((g) => {
      const ui = persona(g.slug);
      return `
    <li class="talk-row">
      <p class="who">${ui.short}<i>${role(g.slug)}</i></p>
      <p class="q">${L('«', '“')}${ui.chips[0]}${L('»', '”')}</p>
      <button class="btn btn--secondary btn--small" type="button" data-slug="${g.slug}" aria-label="${L(`${ui.short} fragen`, `Ask ${ui.short}`)}">${L('Fragen', 'Ask')}</button>
    </li>`;
    }).join('');
  }
  render();
  onLang(render);
  talk.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-slug]');
    if (b) openChat(b.dataset.slug);
  });
}

// Zwei Quadrate: gestrichelt die erste gemessene Fläche, gefüllt die heutige (Fläche ∝ Quadratfläche)
function drawGlyph(svg, s) {
  const W = 240, H = 112, size = 100;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const x = 2, y = H - size - 2;
  svgEl('rect', { class: 'glyph-then', x, y, width: size, height: size }, svg);
  const now = svgEl('rect', { class: 'glyph-now', x, y, width: size, height: size }, svg);
  now.style.setProperty('--ratio', Math.sqrt(s.area_now.km2 / s.area_first.km2).toFixed(3));
  svgEl('text', { class: 'glyph-label', x: x + size + 12, y: y + 10 }, svg).textContent = `${s.area_first.year}: ${km2(s.area_first.km2)} km²`;
  svgEl('text', { class: 'glyph-label', x: x + size + 12, y: H - 4 }, svg).textContent = `${s.area_now.year}: ${km2(s.area_now.km2)} km²`;
}

function drawSpark(svg, g, ax) {
  const W = 240, H = 72, pad = { l: 2, r: 40, t: 6, b: 14 };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const sx = (y) => pad.l + ((y - ax.X0) / (ax.X1 - ax.X0)) * (W - pad.l - pad.r);
  const sy = (v) => pad.t + ((ax.Y1 - v) / (ax.Y1 - ax.Y0)) * (H - pad.t - pad.b);
  svgEl('line', { class: 'spark-zero', x1: pad.l, x2: W - pad.r, y1: sy(0), y2: sy(0), 'vector-effect': 'non-scaling-stroke' }, svg);
  const pts = g.massbalance.filter((p) => p.annual_mm_we != null);
  const d = `M${sx(pts[0].year - 1)},${sy(0)}` + pts.map((p) => `L${sx(p.year).toFixed(1)},${sy(p.cumulative_m_we).toFixed(1)}`).join('');
  svgEl('path', { class: 'spark-line', d, 'vector-effect': 'non-scaling-stroke' }, svg);
  const lastP = pts[pts.length - 1];
  svgEl('text', { class: 'spark-label', x: sx(lastP.year) + 4, y: sy(lastP.cumulative_m_we) + 4 }, svg).textContent = `${signed(lastP.cumulative_m_we, 0)} m`;
  svgEl('text', { class: 'spark-label', x: pad.l, y: H - 2 }, svg).textContent = `${ax.X0}`;
  svgEl('text', { class: 'spark-label', x: W - pad.r, y: H - 2, 'text-anchor': 'end' }, svg).textContent = `${ax.X1}`;
}
