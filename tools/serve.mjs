#!/usr/bin/env node
// Xem site trên máy:  node tools/serve.mjs  → http://localhost:5173
// Server tĩnh tối giản, chỉ nghe trên 127.0.0.1, chỉ phục vụ file trong thư mục repo (không lộ labs/node_modules hay file ẩn).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || process.argv[2] || 5173);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};
const ALLOWED_TOP = new Set(['index.html', 'assets', 'content', 'dist']);

const server = http.createServer((req, res) => {
  let rel;
  try {
    rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  const file = path.resolve(ROOT, rel);
  const top = path.relative(ROOT, file).split(path.sep)[0];
  const hidden = path.relative(ROOT, file).split(path.sep).some((p) => p.startsWith('.'));
  if (!file.startsWith(ROOT + path.sep) || !ALLOWED_TOP.has(top) || hidden) {
    res.writeHead(404).end('Not found');
    return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Không tìm thấy: ' + rel);
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Cổng ${PORT} đang bận. Thử: node tools/serve.mjs 5174` : e.message);
  process.exit(1);
});
server.listen(PORT, '127.0.0.1', () => console.log(`L3+ Companion: http://localhost:${PORT}  (Ctrl+C để dừng)`));
