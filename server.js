[Running] node "d:\Images\free_image_generator\Frimage2\Frimage-main\Frimage-main\server.js"

const PORT = process.env.PORT || 3000;
const GEMMA_API_URL = process.env.GEMMA_API_URL;

const readJsonBody = (req) => new Promise((resolve, reject) => {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
  });
[Running] node "d:\Images\free_image_generator\Frimage2\Frimage-main\Frimage-main\server.js"
Server running on http://localhost:3000
      resolve({});
      return;
    }
    try {
      resolve(JSON.parse(body));
    } catch (error) {
      reject(error);
    }
  });
});

const sendJson = (res, statusCode, payload) => {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(JSON.stringify(payload));
};

const normalizeImageResponse = (data) => {
  if (!data) {
    return null;
  }
  if (typeof data.imageUrl === 'string') {
    return data.imageUrl;
  }
  if (typeof data.url === 'string') {
    return data.url;
  }
  if (typeof data.image === 'string') {
    return data.image;
  }
  if (data.data && typeof data.data.imageUrl === 'string') {
    return data.data.imageUrl;
  }
  if (Array.isArray(data.data) && data.data.length > 0) {
    return data.data[0].url || data.data[0].imageUrl || data.data[0].image;
  }
  return null;
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/api/generate-image') {
    if (!GEMMA_API_URL) {
      sendJson(res, 500, {
        error: 'GEMMA_API_URL is not configured. Set it to the gemma3:12-cloud endpoint.',
      });
      return;
    }

    try {
      const body = await readJsonBody(req);
      const payload = {
        model: 'gemma3:12-cloud',
        prompt: body.prompt,
        width: body.width,
        height: body.height,
        seed: body.seed,
        enhance: body.enhance,
      };

      const response = await fetch(GEMMA_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const text = await response.text();
        sendJson(res, 502, { error: 'Upstream error', details: text });
        return;
      }

      const data = await response.json();
      const imageUrl = normalizeImageResponse(data);
      if (!imageUrl) {
        sendJson(res, 502, { error: 'No image URL returned from gemma3:12-cloud.' });
        return;
      }

      sendJson(res, 200, { imageUrl });
    } catch (error) {
      sendJson(res, 500, { error: 'Failed to generate image.', details: error.message });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
