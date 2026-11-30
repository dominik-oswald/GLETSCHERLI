// POST /api/chat
// { glacier: "aletsch" | "pizol", lang: "de" | "en", messages: [{ role, content }, …],
//   point?: { glacier, series, year },   // Frage an einem Datenpunkt der Story
//   duo?: true,                           // dieselbe Frage geht gleichzeitig an den anderen Gletscher
//   other?: "…" }                         // Antwort des anderen Gletschers (Knopf «Antwortet euch»)
// Antwort: Text, gestreamt (text/plain).
//
// Läuft lokal über server.js und als Serverless Funktion (gleiche Signatur wie V2).
// Der API Schlüssel kommt aus ANTHROPIC_API_KEY und verlässt den Server nie.

import Anthropic from '@anthropic-ai/sdk';
import { buildSystem, datapointTag, GLACIER_SLUGS, NAMES } from './prompt.js';

const MODEL = process.env.CHAT_MODEL || 'claude-opus-5-5';
const MAX_TURNS = 24;          // Nachrichten pro Gespräch (Frage + Antwort)
const MAX_CHARS = 600;         // pro Frage
const MAX_OTHER = 1500;        // Antwort des anderen Gletschers
const LIMIT_PER_HOUR = 40;     // Anfragen pro IP und Stunde

let client;
const hits = new Map(); // ip -> [timestamps]

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > LIMIT_PER_HOUR;
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

/** Spitze Klammern aus Besuchertext entfernen: nur der Server setzt Tags wie <datenpunkt>. */
const plain = (s) => s.replace(/[<>]/g, (c) => (c === '<' ? '‹' : '›'));

function invalid(body, L) {
  if (!body || !GLACIER_SLUGS.includes(body.glacier)) return L('Unbekannter Gletscher.', 'Unknown glacier.');
  const m = body.messages;
  if (!Array.isArray(m) || m.length === 0 || m.length > MAX_TURNS) return L('Das Gespräch ist zu lang. Lade die Seite neu, um neu zu beginnen.', 'This conversation is too long. Reload the page to start again.');
  for (let i = 0; i < m.length; i++) {
    const want = i % 2 === 0 ? 'user' : 'assistant';
    if (m[i]?.role !== want || typeof m[i].content !== 'string' || !m[i].content.trim()) return L('Ungültiger Verlauf.', 'Invalid conversation history.');
    if (m[i].role === 'user' && m[i].content.length > MAX_CHARS) return L(`Fragen dürfen höchstens ${MAX_CHARS} Zeichen lang sein.`, `Questions can be at most ${MAX_CHARS} characters long.`);
  }
  if (m[m.length - 1].role !== 'user') return L('Die letzte Nachricht muss eine Frage sein.', 'The last message must be a question.');
  if (body.point != null && !datapointTag(body.point)) return L('Unbekannter Datenpunkt.', 'Unknown data point.');
  if (body.other != null && (typeof body.other !== 'string' || !body.other.trim())) return L('Ungültige Antwort des anderen Gletschers.', 'Invalid answer from the other glacier.');
  return null;
}

/** Verlauf für das Modell: Besuchertext ohne Tags, die letzte Frage mit den Zusätzen des Servers. */
function buildMessages(body) {
  const msgs = body.messages.map(({ role, content }) => ({ role, content: role === 'user' ? plain(content) : content }));
  const last = msgs[msgs.length - 1];
  const parts = [];
  if (body.duo) parts.push('<modus>duo</modus>');
  if (body.point) parts.push(datapointTag(body.point));
  if (body.other) {
    const other = NAMES[body.glacier === 'aletsch' ? 'pizol' : 'aletsch'];
    parts.push(`<antwort_des_anderen gletscher="${other}">${plain(body.other.slice(0, MAX_OTHER))}</antwort_des_anderen>`);
  }
  if (parts.length) last.content = `${parts.join('\n')}\n${last.content}`;
  return msgs;
}

function errorFor(err, L) {
  if (err instanceof Anthropic.AuthenticationError) return [500, L('Der API Schlüssel auf dem Server ist ungültig.', 'The API key on the server is invalid.')];
  if (err instanceof Anthropic.RateLimitError) return [429, L('Gerade fragen sehr viele gleichzeitig. Versuch es in einer Minute nochmals.', 'A lot of people are asking right now. Try again in a minute.')];
  if (err instanceof Anthropic.BadRequestError) return [400, L('Die Anfrage wurde abgelehnt. Versuch eine andere Frage.', 'The request was rejected. Try a different question.')];
  if (err instanceof Anthropic.APIError) return [502, L(`Der Sprachdienst antwortet nicht (${err.status ?? 'Netzwerk'}). Versuch es gleich nochmals.`, `The language service is not responding (${err.status ?? 'network'}). Try again in a moment.`)];
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return [500, L('Auf dem Server fehlt der API Schlüssel (ANTHROPIC_API_KEY in .env). Siehe README.', 'The server is missing the API key (ANTHROPIC_API_KEY in .env). See README.')];
  }
  return [500, L('Unerwarteter Fehler auf dem Server.', 'Unexpected server error.')];
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Nur POST.' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return send(res, 400, { error: 'Ungültiges JSON.' }); }
  }
  const lang = body?.lang === 'en' ? 'en' : 'de';
  const L = (de, en) => (lang === 'en' ? en : de);
  const problem = invalid(body, L);
  if (problem) return send(res, 400, { error: problem });

  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  if (rateLimited(ip)) return send(res, 429, { error: L('Für diese Stunde sind genug Fragen gestellt. Komm später wieder.', 'That is enough questions for this hour. Come back later.') });

  try {
    client ??= new Anthropic();
  } catch {
    return send(res, 500, { error: L('Auf dem Server fehlt der API Schlüssel (ANTHROPIC_API_KEY). Siehe README.', 'The server is missing the API key (ANTHROPIC_API_KEY). See README.') });
  }

  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
  };

  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 4000,
      // Kurze Chat-Antworten: wenig Denkaufwand genügt
      output_config: { effort: 'low' },
      // Lehnt das Modell eine Anfrage aus Sicherheitsgründen ab, übernimmt serverseitig ein Ersatzmodell
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // Block 1 (Regeln + Daten) ist für beide Gletscher gleich und wird gecacht; Block 2 ist die Persona
      system: buildSystem(body.glacier, lang),
      messages: buildMessages(body),
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        start();
        res.write(event.delta.text);
      }
    }
    const final = await stream.finalMessage();
    start();
    if (final.stop_reason === 'refusal') {
      res.write(`\n\n${L('Darauf antworte ich nicht. Frag mich lieber etwas über mich und mein Eis.', 'I won’t answer that. Ask me about myself and my ice instead.')}`);
    } else if (final.stop_reason === 'max_tokens') {
      res.write(' …');
    }
    res.end();
  } catch (err) {
    console.error('[chat]', err?.status ?? '', err?.message ?? err);
    if (!started) {
      const [status, message] = errorFor(err, L);
      return send(res, status, { error: message });
    }
    res.end(`\n\n${L('(Die Verbindung ist abgebrochen. Frag nochmals.)', '(The connection was lost. Please ask again.)')}`);
  }
}
