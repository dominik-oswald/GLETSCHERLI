// Einstieg: Sprache, Ticker und Würfel (aus V2), Daten laden, Bühne mit Diagramm und Antworten,
// Gespräch (KI). Alles, was die Teile miteinander verbindet, steht hier.

import { initLang, L, onLang, getLang } from './i18n.js';
import { initTicker, onTick, tickerState } from './ticker.js';
import { createScene } from './cube.js';
import { loadData } from './data.js';
import { createChart } from './chart.js';
import { createStage } from './stage.js';
import { createPanel } from './panel.js';
import { initChat } from './chat.js';
import { buildRoutes, GUIDE } from './story.js';
import { initHeroScroll } from './hero.js';
import * as ANS from './answers.js';
import { TICKER, CAR_M3, SCENARIO_SOURCE } from './config.js';
import { fmt, signed, h, sourceItems, paragraphs, fmtDate, prefersReducedMotion } from './util.js';
import { HINTERGRUND_EN, BG_TITLES } from './hintergrund_en.js';

initLang();
initTicker();
initHero();
initHeroScroll();
renderSources();
onLang(renderSources);

// ---------- Hero: Würfel wächst mit der Zeit, die du hier liest (aus V2), Mini-Zähler in der Navigation
function initHero() {
  const scene = createScene(document.querySelector('[data-scene="live"]'));
  const visitEl = document.querySelector('[data-visit]');
  const carsEl = document.querySelector('[data-cars]');
  const mini = document.querySelector('[data-mini-visit]');
  let since = 1, heroIn = true, carsShown = 0;
  const carsText = (n) => ` ${L(`So viel passt in ${fmt(n)} ${n === 1 ? 'Auto' : 'Autos'}.`, `That would fill ${fmt(n)} ${n === 1 ? 'car' : 'cars'}.`)}`;
  onTick((s, dt) => {
    since += dt;
    if (since < 0.25) return;
    since = 0;
    mini.textContent = fmt(s.visit);
    if (!heroIn) return;
    visitEl.textContent = fmt(s.visit);
    scene.update(s.visit);
    const cars = Math.floor(s.visit / CAR_M3);
    if (cars >= 1 && cars !== carsShown) { carsShown = cars; carsEl.textContent = carsText(cars); }
  });
  new IntersectionObserver(([e]) => { heroIn = e.isIntersecting; }).observe(document.querySelector('#top'));
  onLang(() => {
    const { visit } = tickerState();
    visitEl.textContent = fmt(visit); mini.textContent = fmt(visit);
    scene.update(visit);
    if (carsShown) carsEl.textContent = carsText(carsShown);
  });
}

function renderSources() {
  const el = document.querySelector('[data-all-sources]');
  el.innerHTML = sourceItems([
    ...TICKER.sources,
    { label: 'GLAMOS Daten, Release 2025 (Massenbilanz, Länge, Volumen)', labelEn: 'GLAMOS data, release 2025 (mass balance, length, volume)', url: 'https://doi.glamos.ch/index.html' },
  ]);
  el.append(h('li', {}, SCENARIO_SOURCE));
}

// ---------- Hintergrund-Dialog (zweite Lesetiefe)
function initBackground(hintergrund) {
  const dlg = document.querySelector('[data-bg-dialog]');
  const title = dlg.querySelector('[data-bg-title]');
  const body = dlg.querySelector('[data-bg-body]');
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  return (id) => {
    const text = getLang() === 'en' ? HINTERGRUND_EN[id] : hintergrund[id];
    if (!text) return;
    title.textContent = BG_TITLES[id] ? L(...BG_TITLES[id]) : id;
    body.replaceChildren(...paragraphs(text));
    dlg.showModal();
  };
}

// ---------- Tabelle: alle Werte ohne Diagramm (barrierefreier Weg)
function initTable(data) {
  const dlg = document.querySelector('[data-table-dialog]');
  const box = dlg.querySelector('[data-table]');
  const table = (head, rows) => {
    const t = h('table');
    const tr = h('tr');
    head.forEach((c) => tr.append(h('th', { scope: 'col' }, c)));
    t.append(h('thead'));
    t.tHead.append(tr);
    const tb = h('tbody');
    for (const r of rows) {
      const row = h('tr');
      r.forEach((c, i) => row.append(h(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row' } : {}, String(c))));
      tb.append(row);
    }
    t.append(tb);
    const wrap = h('div', { class: 'table-wrap', tabindex: '0' });
    wrap.append(t);
    return wrap;
  };
  const render = () => {
    box.replaceChildren(
      h('h3', {}, L('Massenbilanz in mm Wasser', 'Mass balance in mm of water')),
      table([L('Jahr', 'Year'), L('Aletsch Winter', 'Aletsch winter'), L('Aletsch Sommer', 'Aletsch summer'), L('Aletsch Jahr', 'Aletsch year'), L('Aletsch Summe (m)', 'Aletsch total (m)'), L('Schneegrenze (m)', 'Snow line (m)'), L('Pizol Jahr', 'Pizol year'), L('Pizol Schneegrenze (m)', 'Pizol snow line (m)')],
        data.aletsch.massbalance.map((a) => {
          const p = data.pizol.mbByYear.get(a.year);
          return [a.year, signed(a.winter_mm), signed(a.summer_mm), signed(a.annual_mm), signed(a.cumulative_m_we, 1), fmt(a.ela_m), p ? signed(p.annual_mm) : '', p ? fmt(p.ela_m) : ''];
        })),
      ...['aletsch', 'pizol'].flatMap((s) => [
        h('h3', {}, L(`Länge ${s === 'aletsch' ? 'Aletsch' : 'Pizol'} in m`, `Length ${s === 'aletsch' ? 'Aletsch' : 'Pizol'} in m`)),
        table([L('von', 'from'), L('bis', 'to'), L('Änderung', 'change'), L('seit Beginn', 'since start')],
          data[s].length.map((o) => [fmtDate(o.from, o.date_exact), fmtDate(o.to, o.date_exact), signed(o.dL_m, o.dL_m % 1 ? 1 : 0), signed(o.cumulative_m)])),
      ]),
    );
  };
  document.querySelector('[data-table-open]').addEventListener('click', () => { render(); dlg.showModal(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  onLang(() => { if (dlg.open) render(); });
}

// =====================================================================================
// Daten, Bühne, Antworten
// =====================================================================================
try {
  const data = await loadData();
  const routes = buildRoutes(data);
  const openChat = initChat(data);
  const openBg = initBackground(data.hintergrund);
  initTable(data);

  const figure = document.querySelector('[data-figure]');
  const board = document.querySelector('[data-board]');
  const choose = document.querySelector('[data-choose]');
  let stage = null;
  let lastShown = null; // { type: 'pick', p } | { type: 'reveal', guess } – für den Sprachwechsel

  const chart = createChart(figure, data, {
    onPick: (p) => respond(p),
    onReveal: (guess) => { lastShown = { type: 'reveal', guess }; panel.answer(revealAnswer(guess), 'cum', L('deine Schätzung', 'your guess')); },
    onScenario: () => {},
  });

  /** Diagramm-ID für das Gespräch: Ansichten mit Pizol-Messreihe heissen «grid-pizol» usw. */
  const chartId = (view = chart.view) => (chart.slug === 'pizol' && ['grid', 'split', 'cum', 'scenario'].includes(view) ? `${view}-pizol` : view);

  const panel = createPanel(document.querySelector('[data-panel]'), {
    openBg,
    ask: (a) => openChat({ q: a.q, to: a.to, point: a.point || null, chart: chartId(a.chart || chart.view), send: !!a.q && a.to === 'team' }),
    reanswer: () => { if (lastShown?.type === 'pick') respond(lastShown.p, false); else if (lastShown?.type === 'reveal') panel.answer(revealAnswer(lastShown.guess), 'cum', L('deine Schätzung', 'your guess')); },
    route: (slug) => stage?.setRoute(slug),
  });

  document.querySelector('[data-explain]').addEventListener('click', () => panel.explain(chart.view, chart.slug));

  /** Gewählter Wert für den Chip oben in der Antwort (der Gletscher steht schon in der Zeile darunter) */
  function refOf(p) {
    switch (p.kind) {
      case 'mb': case 'cum': case 'pair': return String(p.year);
      case 'ela': return L(`Schneegrenze ${p.year}`, `Snow line ${p.year}`);
      case 'len': return L(`Zunge ${p.year}`, `Tongue ${p.year}`);
      default: return null;
    }
  }

  /** Antwort auf einen gewählten Punkt (Klick im Diagramm, Vorschlag oder Schritt) */
  function respond(p, checkQuiz = true) {
    lastShown = { type: 'pick', p };
    const step = stage?.step;
    const quiz = step?.quiz;
    if (checkQuiz && quiz && p.kind === 'mb' && p.slug === quiz.slug) {
      const plus = quiz.plus && data[quiz.slug].summary.positive_years.includes(p.year);
      const base = ANS.mbAnswer(data, quiz.slug, p.year);
      if (p.year === quiz.year) {
        chart.markTask(p.year, quiz.slug);
        panel.answer({ ...base, voices: [{ slug: quiz.slug, text: L(...quiz.ok) }], ok: true }, chart.view, refOf(p), chart.slug);
      } else {
        panel.answer({ voices: [{ slug: quiz.slug, text: L(...(plus ? quiz.plus : quiz.miss)) }], why: null, bg: null, ask: null, ok: false }, chart.view, refOf(p), chart.slug);
      }
      return;
    }
    panel.answer(answerFor(p), chart.view, refOf(p), chart.slug);
  }

  function answerFor(p) {
    switch (p.kind) {
      case 'mb': return ANS.mbAnswer(data, p.slug, p.year);
      case 'cum': return ANS.cumAnswer(data, p.year, p.slug);
      case 'pair': return ANS.pairAnswer(data, p.year);
      case 'ela': return ANS.elaAnswer(data, p.slug, p.year);
      case 'len': return ANS.lenAnswer(data, p.slug, p.obs || data[p.slug].lenByYear.get(p.year));
      case 'intro': {
        const a = ANS.introAnswer(data, p.slug);
        // Wer gerade den anderen Weg hört, kann von hier aus wechseln
        if (stage && stage.route !== p.slug) a.go = { slug: p.slug, label: L(`${p.slug === 'pizol' ? 'Pizol' : 'Aletsch'}: seine Geschichte hören`, `${p.slug === 'pizol' ? 'Pizol' : 'Aletsch'}: hear his story`) };
        return a;
      }
      case 'scenario':
        if (p.slug === 'pizol') return ANS.areaAnswer(data);
        return { voices: [{ slug: 'erklaerer', text: L(...GUIDE.scenario) }], why: { kind: 'note', text: L('Das Modell rechnet mit den Schweizer Klimaszenarien CH2018. Es ist eine Rechnung, keine Messung. Für den Pizol gibt es keine solche Rechnung.', 'The model uses the Swiss CH2018 climate scenarios. It is a calculation, not a measurement. There is no such calculation for the Pizol.') }, bg: null, ask: { point: null, q: L('Was heissen diese Szenarien für dich?', 'What do these scenarios mean for you?'), to: 'aletsch' } };
      default: return null;
    }
  }

  /** Reaktion des Aletsch auf die gezeichnete Schätzung */
  function revealAnswer(guess) {
    const real = data.aletsch.summary.cumulative_m_we;
    const base = ANS.cumAnswer(data, 2025);
    let text;
    if (guess == null) text = L(`So sieht es aus: ${signed(real, 1)} Meter bis 2025.`, `That is how it looks: ${signed(real, 1)} metres by 2025.`);
    else if (guess > real + 8) text = L(`Du hast ${signed(guess)} Meter geschätzt. Gemessen sind ${signed(real, 1)}. Du hast mich unterschätzt; das tun die meisten. Die zweite Hälfte ging viel schneller als die erste.`, `You guessed ${signed(guess)} metres. The measurement is ${signed(real, 1)}. You underestimated me; most people do. The second half went much faster than the first.`);
    else if (guess < real - 8) text = L(`Du hast ${signed(guess)} Meter geschätzt. Gemessen sind ${signed(real, 1)}. Du hast mehr erwartet. Schlimm genug ist es trotzdem.`, `You guessed ${signed(guess)} metres. The measurement is ${signed(real, 1)}. You expected more. It is bad enough as it is.`);
    else text = L(`Gut geschätzt: ${signed(guess)} statt ${signed(real, 1)} Meter. Die zweite Hälfte meines Verlusts kam in ${data.aletsch.stats.last - data.aletsch.halfYear} Jahren.`, `Good guess: ${signed(guess)} instead of ${signed(real, 1)} metres. The second half of my loss came in ${data.aletsch.stats.last - data.aletsch.halfYear} years.`);
    return { ...base, voices: [{ slug: 'aletsch', text }], ok: guess != null && Math.abs(guess - real) <= 8 };
  }

  stage = createStage(document.querySelector('#story'), routes, (i, s) => {
    // Schritt 0: statt Diagramm und Antwort die zwei Fotos
    const isChoose = s.view === 'choose';
    board.classList.toggle('is-choose', isChoose);
    choose.hidden = !isChoose;
    if (isChoose) { lastShown = null; panel.close(); return; }
    const slug = s.params?.slug || stage?.route || 'aletsch';
    chart.show(s.view, s.params || {});
    if (s.view === 'cum' && s.params?.mode === 'reveal' && !chart.revealed) chart.reveal();
    if (s.focus) {
      chart.highlight(s.focus);
      lastShown = { type: 'pick', p: s.focus };
      panel.answer(answerFor(s.focus), s.view, refOf(s.focus), chart.slug);
    } else {
      lastShown = null;
      panel.idle(s, { slug, onChip: (pk) => { chart.highlight(pk); respond(pk); } });
    }
  });

  // Bildwahl: Die Fotos bleiben, wie sie sind, und blenden nur ruhig aus. Animiert wird die Seite, auf
  // der man landet: Text, Diagramm und Antwort kommen gestaffelt an ihren Platz (wie «Auto-Animate»).
  // Während des Übergangs keine weiteren Klicks. Bei «weniger Bewegung» nur ein kurzer Fade.
  let choosing = false;
  const story = document.querySelector('#story');
  function pickRoute(card) {
    if (choosing) return;
    choosing = true;
    const still = prefersReducedMotion();
    choose.inert = true;
    choose.classList.add('is-leaving');
    setTimeout(() => {
      story.classList.add('is-arriving');
      stage.setRoute(card.dataset.chooseRoute);
      setTimeout(() => {
        story.classList.remove('is-arriving');
        choose.classList.remove('is-leaving');
        choose.inert = false;
        choosing = false;
      }, still ? 260 : 1250);
    }, still ? 200 : 300);
  }
  for (const b of choose.querySelectorAll('[data-choose-route]')) b.addEventListener('click', () => pickRoute(b));

  // Knöpfe «… fragen» überall auf der Seite
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open-chat]');
    if (!b) return;
    openChat({ to: b.dataset.openChat, chart: b.closest('#story') && !board.classList.contains('is-choose') ? chartId() : null });
  });
} catch (err) {
  console.error(err);
  const p = h('p', { class: 'load-error', role: 'alert' }, L(
    'Die Messdaten konnten nicht geladen werden. Öffne die Seite über «npm start» (siehe README).',
    'The measurement data could not be loaded. Open the page via “npm start” (see README).',
  ));
  document.querySelector('#story').prepend(p);
}
