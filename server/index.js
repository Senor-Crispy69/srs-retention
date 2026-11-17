import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleAuth } from 'google-auth-library';
import { sanitizeAgentResponse } from './agentParser.js';

const GCP_PROJECT_ID = process.env.GCP_PROJECT_ID || '213020474194';
const GCP_LOCATION = process.env.GCP_LOCATION || 'us-west1';
const REASONING_ENGINE_ID = process.env.REASONING_ENGINE_ID || '790016696743100416';
const PORT = Number(process.env.PORT || 3001);

const VERTEX_QUERY_ENDPOINT = `https://${GCP_LOCATION}-aiplatform.googleapis.com/v1beta1/projects/${GCP_PROJECT_ID}/locations/${GCP_LOCATION}/reasoningEngines/${REASONING_ENGINE_ID}:query`;
const VERTEX_STREAM_ENDPOINT = `https://${GCP_LOCATION}-aiplatform.googleapis.com/v1beta1/projects/${GCP_PROJECT_ID}/locations/${GCP_LOCATION}/reasoningEngines/${REASONING_ENGINE_ID}:streamQuery`;

const auth = new GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/cloud-platform'],
});

async function getAccessToken() {
  const client = await auth.getClient();
  const tokenResponse = await client.getAccessToken();
  const token = typeof tokenResponse === 'string' ? tokenResponse : tokenResponse?.token;
  if (!token) {
    throw new Error(
      'Unable to mint Google Cloud OAuth2 access token. Configure Application Default Credentials (gcloud auth application-default login) or set GOOGLE_APPLICATION_CREDENTIALS.'
    );
  }
  return token;
}

function parseVertexBody(rawBody) {
  if (!rawBody) return null;
  const trimmed = rawBody.trim();
  try {
    return JSON.parse(trimmed);
  } catch {}

  const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    let line = lines[i];
    if (line.startsWith('data:')) {
      line = line.replace(/^data:\s*/, '').trim();
    }
    try {
      const parsed = JSON.parse(line);
      if (parsed && (parsed.content || parsed.output || parsed.response || parsed.cards)) {
        return parsed;
      }
    } catch {}
  }

  return trimmed;
}

async function callVertexEngine(accessToken, notes) {
  // 1. Try google-adk streamQuery endpoint first
  const streamRes = await fetch(VERTEX_STREAM_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      input: {
        user_id: 'recall_user',
        message: notes,
      },
    }),
  });

  const streamText = await streamRes.text();
  if (streamRes.ok) {
    const parsed = parseVertexBody(streamText);
    return { ok: true, body: parsed };
  }

  // 2. Fall back to standard query endpoint
  const queryRes = await fetch(VERTEX_QUERY_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      input: {
        input: notes,
      },
    }),
  });

  const queryText = await queryRes.text();
  const parsed = parseVertexBody(queryText);
  if (queryRes.ok) {
    return { ok: true, body: parsed };
  }

  return {
    ok: false,
    status: streamRes.status || queryRes.status,
    body: parsed || parseVertexBody(streamText),
  };
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    projectId: GCP_PROJECT_ID,
    location: GCP_LOCATION,
    reasoningEngineId: REASONING_ENGINE_ID,
  });
});

app.post('/api/generate-cards', async (req, res) => {
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

  if (!notes) {
    return res.status(400).json({
      error: 'Please enter study notes or a topic before generating flashcards.',
    });
  }

  if (notes.length > 100000) {
    return res.status(400).json({
      error: 'Input exceeds the 100,000-character limit. Split your notes into smaller batches.',
    });
  }

  try {
    const accessToken = await getAccessToken();
    const result = await callVertexEngine(accessToken, notes);

    if (!result.ok) {
      const parsedBody = result.body;
      const upstreamMsg =
        (parsedBody &&
          typeof parsedBody === 'object' &&
          (parsedBody.error?.message || parsedBody.message)) ||
        `Vertex AI returned HTTP ${result.status || 500}.`;
      return res.status((result.status && result.status >= 500) ? 502 : (result.status || 500)).json({
        error: upstreamMsg,
      });
    }

    const sanitized = sanitizeAgentResponse(result.body);
    return res.status(200).json(sanitized);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to generate flashcards from Vertex AI agent.';
    const isCredentialError =
      /Could not load the default credentials|Unable to mint Google Cloud OAuth2|ENOENT/i.test(
        message
      );
    return res.status(isCredentialError ? 503 : 500).json({
      error: isCredentialError
        ? 'Server Google Cloud credentials are not configured. Run "gcloud auth application-default login" or set GOOGLE_APPLICATION_CREDENTIALS in .env.'
        : message,
    });
  }
});

// Serve built SPA assets if dist/ exists when running standalone
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');
if (process.env.NODE_ENV === 'production' && existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(
    `[recall-api] Vertex AI proxy listening on http://127.0.0.1:${PORT} -> ${GCP_LOCATION} engine ${REASONING_ENGINE_ID}`
  );
});
