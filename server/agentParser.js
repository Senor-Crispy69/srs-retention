/**
 * Deterministic sanitization, JSON parsing, schema validation, and RFC 4180 CSV
 * synthesis for Vertex AI Reasoning Engine responses.
 */

function escapeCsvCell(value) {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Synthesizes an RFC 4180 compliant CSV string from normalized card items.
 */
export function buildCsvRepresentation(cards) {
  const header = 'Front,Back,Tags';
  const rows = cards.map((card) => {
    const tags = Array.isArray(card.tags)
      ? card.tags.map((t) => String(t).trim()).filter(Boolean).join(';')
      : '';
    return `${escapeCsvCell(card.front)},${escapeCsvCell(card.back)},${escapeCsvCell(tags)}`;
  });
  return [header, ...rows].join('\n');
}

function extractCandidatePayload(rawData) {
  if (rawData == null) {
    throw new Error('Empty response received from Vertex AI Reasoning Engine.');
  }
  if (typeof rawData === 'string') {
    return rawData;
  }
  if (typeof rawData === 'object') {
    const candidate =
      rawData.output ??
      rawData.response ??
      rawData.result ??
      rawData.content?.parts?.[0]?.text ??
      rawData.candidates?.[0]?.content?.parts?.[0]?.text ??
      rawData;

    if (typeof candidate === 'string') {
      return candidate;
    }
    if (candidate && typeof candidate === 'object') {
      if (typeof candidate.text === 'string') return candidate.text;
      if (typeof candidate.content === 'string') return candidate.content;
      if (Array.isArray(candidate.parts) && typeof candidate.parts[0]?.text === 'string') {
        return candidate.parts[0].text;
      }
      return candidate;
    }
  }
  throw new Error('Unexpected response structure from Vertex AI Reasoning Engine.');
}

function stripFencesAndExtractJson(rawText) {
  let cleaned = String(rawText).trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace < firstBrace) {
    throw new Error('Agent output did not contain a valid JSON object.');
  }
  const slice = cleaned.slice(firstBrace, lastBrace + 1);
  return JSON.parse(slice);
}

/**
 * Validates and normalizes the Reasoning Engine response into the strict
 * { deck_name, cards, csv_representation } contract.
 */
export function sanitizeAgentResponse(rawData) {
  const candidate = extractCandidatePayload(rawData);
  const parsed =
    typeof candidate === 'string' ? stripFencesAndExtractJson(candidate) : candidate;

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Parsed agent output must be a JSON object.');
  }

  if (!Array.isArray(parsed.cards)) {
    throw new Error('Agent output is missing a valid "cards" array.');
  }

  const normalizedCards = parsed.cards
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const front = typeof item.front === 'string' ? item.front.trim() : '';
      const back = typeof item.back === 'string' ? item.back.trim() : '';
      if (!front) return null;
      const numericId =
        typeof item.id === 'number' && Number.isFinite(item.id) ? Math.round(item.id) : idx + 1;
      const tags = Array.isArray(item.tags)
        ? item.tags.map((t) => String(t).trim()).filter(Boolean)
        : [];
      return {
        id: numericId,
        front,
        back: back || '—',
        tags,
      };
    })
    .filter(Boolean);

  if (normalizedCards.length === 0) {
    throw new Error('Agent output contained no usable flashcards.');
  }

  const deckName =
    typeof parsed.deck_name === 'string' && parsed.deck_name.trim()
      ? parsed.deck_name.trim().slice(0, 120)
      : 'Study Deck';

  const csvRepresentation =
    typeof parsed.csv_representation === 'string' && parsed.csv_representation.trim()
      ? parsed.csv_representation.trim()
      : buildCsvRepresentation(normalizedCards);

  return {
    deck_name: deckName,
    cards: normalizedCards,
    csv_representation: csvRepresentation,
  };
}
