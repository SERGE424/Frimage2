const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { InferenceClient } = require('@huggingface/inference');

const PORT = process.env.PORT || 3000;
const HF_TOKEN = process.env.HF_TOKEN;
const CHAT_MODEL = process.env.HF_CHAT_MODEL || 'openai/gpt-oss-20b';
const IMAGE_MODELS = {
  schnell: 'black-forest-labs/FLUX.1-schnell',
  dev: 'black-forest-labs/FLUX.1-dev',
};
const PAGE = path.join(__dirname, 'Image Generator22.html');
const OUT_DIR = path.join(__dirname, 'generated');
fs.mkdirSync(OUT_DIR, { recursive: true });

const client = new InferenceClient(HF_TOKEN);

const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'Content-Type': type });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};

const readJson = async (req) => {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 100000) throw new Error('Requête trop volumineuse');
  }
  return JSON.parse(raw || '{}');
};

// FLUX attend des dimensions multiples de 16 ; on les borne aussi.
const size = (v) => Math.round(Math.min(1440, Math.max(256, Number(v) || 1024)) / 16) * 16;

async function generateImage(body) {
  const parameters = { width: size(body.width), height: size(body.height) };
  if (Number.isInteger(body.seed)) parameters.seed = body.seed;
  const blob = await client.textToImage({
    model: IMAGE_MODELS[body.model] || IMAGE_MODELS.schnell,
    inputs: body.enhance ? `${body.prompt}, highly detailed, sharp focus` : body.prompt,
    parameters,
  });
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const name = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(OUT_DIR, name), Buffer.from(await blob.arrayBuffer()));
  return { imageUrl: `/generated/${name}` };
}

async function writePrompt(body) {
  const completion = await client.chatCompletion({
    model: CHAT_MODEL,
    messages: [
      { role: 'system', content: 'Write one vivid image-generation prompt. Reply with the prompt only.' },
      { role: 'user', content: `Keywords: ${body.keywords}\nTone: ${body.tone}` },
    ],
    max_tokens: 800,
  });
  return { success: true, data: { data: completion } };
}

const routes = { '/api/generate-image': generateImage, '/api/ai_completion': writePrompt };

http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'GET' && url === '/') {
    return send(res, 200, fs.readFileSync(PAGE), 'text/html; charset=utf-8');
  }
  const image = url.match(/^\/generated\/([\w-]+\.(png|jpg|webp))$/);
  if (req.method === 'GET' && image) {
    const file = path.join(OUT_DIR, image[1]);
    if (!fs.existsSync(file)) return send(res, 404, { error: 'Not found' });
    return send(res, 200, fs.readFileSync(file), `image/${image[2] === 'jpg' ? 'jpeg' : image[2]}`);
  }
  const handler = req.method === 'POST' && routes[url];
  if (!handler) return send(res, 404, { error: 'Not found' });
  // Refuse les appels venant d'un autre site (ils consommeraient votre quota).
  if (!/^application\/json/.test(req.headers['content-type'] || '')) {
    return send(res, 415, { error: 'JSON attendu' });
  }
  if (!HF_TOKEN) return send(res, 500, { error: 'HF_TOKEN non défini.' });
  try {
    send(res, 200, await handler(await readJson(req)));
  } catch (error) {
    console.error(error);
    send(res, 502, { error: error.message });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
