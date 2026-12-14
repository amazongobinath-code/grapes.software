const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const DEFAULT_PORT = parseInt(process.env.PORT, 10) || 3001;
const BASE_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
  '.bin': 'application/octet-stream',
};

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  // Set permissive CORS and disable caching so updates apply immediately
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Handle /_next/image optimizer endpoint
  if (pathname === '/_next/image') {
    const imgUrl = parsedUrl.searchParams.get('url');
    if (imgUrl) {
      const cleanImgPath = path.join(BASE_DIR, imgUrl.replace(/^\//, ''));
      if (fs.existsSync(cleanImgPath) && fs.statSync(cleanImgPath).isFile()) {
        const ext = path.extname(cleanImgPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'image/png' });
        fs.createReadStream(cleanImgPath).pipe(res);
        return;
      }

      // Fallback to pre-bundled Next.js images
      if (imgUrl.endsWith('.avif')) {
        const avifFallback = path.join(BASE_DIR, 'images', '_next_image.avif');
        if (fs.existsSync(avifFallback)) {
          res.writeHead(200, { 'Content-Type': 'image/avif' });
          fs.createReadStream(avifFallback).pipe(res);
          return;
        }
      }
      
      const pngFallback = path.join(BASE_DIR, 'images', '_next_image.png');
      if (fs.existsSync(pngFallback)) {
        res.writeHead(200, { 'Content-Type': 'image/png' });
        fs.createReadStream(pngFallback).pipe(res);
        return;
      }
    }

    // Default transparent 1x1 gif
    const transparentGif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    res.writeHead(200, { 'Content-Type': 'image/gif' });
    res.end(transparentGif);
    return;
  }

  // Route root and SPA paths to index.html
  if (pathname === '/' || pathname === '/index.html') {
    const indexPath = path.join(BASE_DIR, 'index.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(indexPath).pipe(res);
    return;
  }

  // Normalize file path
  let filePath = path.join(BASE_DIR, pathname.replace(/^\//, ''));

  // If path exists as a file, serve it
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  // Try checking in alternative directories by filename
  const basename = path.basename(pathname);
  const possiblePaths = [
    path.join(BASE_DIR, 'images', basename),
    path.join(BASE_DIR, 'scripts', basename),
    path.join(BASE_DIR, 'styles', basename),
    path.join(BASE_DIR, 'assets', basename),
    path.join(BASE_DIR, '_next', 'static', 'chunks', basename),
    path.join(BASE_DIR, '_next', 'static', 'media', basename),
  ];

  for (const altPath of possiblePaths) {
    if (fs.existsSync(altPath) && fs.statSync(altPath).isFile()) {
      const ext = path.extname(altPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(altPath).pipe(res);
      return;
    }
  }

  // Missing SVG placeholder fallback
  if (pathname.endsWith('.svg')) {
    const fallbackSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>';
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    res.end(fallbackSvg);
    return;
  }

  // Missing image fallback
  if (pathname.endsWith('.png') || pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) {
    const pngFallback = path.join(BASE_DIR, 'images', '_next_image.png');
    if (fs.existsSync(pngFallback)) {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      fs.createReadStream(pngFallback).pipe(res);
      return;
    }
  }

  // If request has no extension (e.g. /work, /services, /pricing, /about), serve index.html (SPA routing)
  if (!path.extname(pathname)) {
    const indexPath = path.join(BASE_DIR, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(indexPath).pipe(res);
      return;
    }
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('404 Not Found');
});

function listenOnPort(p) {
  server.listen(p, '0.0.0.0', () => {
    console.log(`\n==================================================`);
    console.log(`  Engineers Corner running at: http://localhost:${p}`);
    console.log(`  Local IP: http://127.0.0.1:${p}`);
    console.log(`==================================================\n`);
  });
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const nextPort = server.address() ? server.address().port + 1 : DEFAULT_PORT + 1;
    console.log(`Port in use, trying ${nextPort}...`);
    setTimeout(() => listenOnPort(nextPort), 200);
  } else {
    console.error('Server error:', err);
  }
});

listenOnPort(DEFAULT_PORT);
