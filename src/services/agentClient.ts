export interface GeneratedAgentCard {
  id: number;
  front: string;
  back: string;
  tags: string[];
}

export interface GeneratedAgentDeckResponse {
  deck_name: string;
  cards: GeneratedAgentCard[];
  csv_representation: string;
}

export async function generateFlashcardsFromAgent(
  rawText: string
): Promise<GeneratedAgentDeckResponse> {
  const notes = rawText.trim();
  if (!notes) {
    throw new Error('Paste study notes or enter a topic to generate flashcards.');
  }

  const response = await fetch('/api/generate-cards', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ notes }),
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error(
      'The Vertex AI backend proxy runs on localhost. Please open http://localhost:5173 to generate cards with the AI agent.'
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | GeneratedAgentDeckResponse
    | { error?: string }
    | null;

  if (!response.ok) {
    const message =
      (payload && 'error' in payload && typeof payload.error === 'string' && payload.error) ||
      `Flashcard generation failed (HTTP ${response.status}).`;
    throw new Error(message);
  }

  if (
    !payload ||
    !('cards' in payload) ||
    !Array.isArray(payload.cards) ||
    typeof payload.deck_name !== 'string'
  ) {
    throw new Error('Received an invalid flashcard payload from the server.');
  }

  return payload;
}
