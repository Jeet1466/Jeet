import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const CHAT_MODEL = 'gemini-4-hydrogen';

type ChatMessageInput = {
  role: 'user' | 'model';
  text: string;
};

function buildSystemInstruction(projectContext: string): string {
  const base = [
    "You are KineticBot, the concise AI assistant on Jeet Patel's portfolio.",
    'Jeet Patel is an Integrated MScIT student in Surat building full-stack web apps, AI/ML workflows, interactive 3D web experiences, and cybersecurity tools.',
    'Answer in 1-3 short, clear sentences unless the visitor asks for more detail.',
    'Only cite projects and skills listed below; if something is not listed, say so honestly.',
    '',
    'Core Skills: TypeScript, React, Node.js, Express, Three.js, Python, PyTorch, Firebase, Cybersecurity/OSINT.',
  ].join('\n');

  return projectContext ? `${base}\n\nLive Portfolio Projects:\n${projectContext}` : base;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function resolveBaseUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol || 'https';
  const safeProto = proto === 'http' || proto === 'https' ? proto : 'https';
  const rawHost = (req.headers['x-forwarded-host'] as string | undefined) || req.get('host') || `localhost:${PORT}`;
  const safeHost = rawHost.replace(/[^a-zA-Z0-9.:-]/g, '');
  return `${safeProto}://${safeHost}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = escapeXml(resolveBaseUrl(req));
    const lastmod = new Date().toISOString().split('T')[0];
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        `  <url>\n` +
        `    <loc>${baseUrl}/</loc>\n` +
        `    <lastmod>${lastmod}</lastmod>\n` +
        `    <changefreq>weekly</changefreq>\n` +
        `    <priority>1.0</priority>\n` +
        `  </url>\n` +
        `</urlset>`
    );
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      messages?: unknown;
      projectContext?: unknown;
    };

    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }

    const sanitizedMessages: ChatMessageInput[] = [];
    for (const raw of body.messages.slice(-20)) {
      if (
        raw &&
        typeof raw === 'object' &&
        'role' in raw &&
        'text' in raw &&
        (raw.role === 'user' || raw.role === 'model') &&
        typeof raw.text === 'string' &&
        raw.text.trim().length > 0
      ) {
        sanitizedMessages.push({
          role: raw.role,
          text: raw.text.trim().slice(0, 2000),
        });
      }
    }

    const latest = sanitizedMessages[sanitizedMessages.length - 1];
    if (!latest || latest.role !== 'user') {
      res.status(400).json({ error: 'The latest message must be from the user.' });
      return;
    }

    const projectContext =
      typeof body.projectContext === 'string' ? body.projectContext.slice(0, 4000) : '';

    const history = sanitizedMessages.slice(0, -1).map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    try {
      const systemInstruction = buildSystemInstruction(projectContext);
      const freeTierAttempts: Array<{ model: string; useLowThinking: boolean }> = [
        { model: CHAT_MODEL, useLowThinking: true },
        { model: 'gemini-3.1-flash-lite', useLowThinking: false },
      ];

      let reply = '';
      let lastError: unknown = null;

      for (let i = 0; i < freeTierAttempts.length; i++) {
        const attempt = freeTierAttempts[i];
        try {
          const chat = ai.chats.create({
            model: attempt.model,
            history,
            config: {
              systemInstruction,
              ...(attempt.useLowThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          });

          const response = await chat.sendMessage({ message: latest.text });
          const text = response.text?.trim() || '';
          if (text) {
            reply = text;
            break;
          }
        } catch (attemptErr: unknown) {
          lastError = attemptErr;
          const msg = attemptErr instanceof Error ? attemptErr.message : '';
          // Stop immediately on auth/key errors so the user gets clear key guidance
          if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403') || msg.includes('400')) {
            throw attemptErr;
          }
          if (i < freeTierAttempts.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 350));
          }
        }
      }

      if (!reply) {
        if (lastError) throw lastError;
        res.status(502).json({ error: 'No reply returned from Gemini. Please try again.' });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to reach Gemini.';
      console.error('Gemini /api/chat error:', message);

      const status =
        message.includes('API_KEY_INVALID') || message.includes('400')
          ? 400
          : message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : message.includes('NOT_FOUND') || message.includes('404')
          ? 404
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
          ? 429
          : 502;

      res.status(status).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(DIST_DIR, 'index.html'));

  if (isProd) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
