// Saves bandwidth on the hosting plan: gzip for API JSON and for the built site's scripts and styles,
// and long browser caching for the built files whose names change on every build.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import express from 'express';

const acceptsGzip = req => /\bgzip\b/i.test(req.headers['accept-encoding'] || '');

// Gzip JSON replies larger than 1 KB.
export function gzipJson(req, res, next) {
  if (!acceptsGzip(req)) return next();
  const sendJson = res.json.bind(res);
  res.json = body => {
    const text = JSON.stringify(body);
    if (text === undefined || text.length < 1024 || res.headersSent) return sendJson(body);
    res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    return res.send(zlib.gzipSync(text));
  };
  next();
}

const TYPES = { '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8' };
const cache = new Map();

// Serve the built site's .js/.css/.svg/.json gzipped (compressed once, then kept in memory).
export function gzipStatic(root) {
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const type = TYPES[path.extname(req.path).toLowerCase()];
    if (!type || !acceptsGzip(req)) return next();
    let file;
    try { file = path.join(root, path.normalize(decodeURIComponent(req.path))); } catch { return next(); }
    if (!file.startsWith(root + path.sep)) return next();
    let entry = cache.get(file);
    if (!entry) {
      let raw;
      try { raw = fs.readFileSync(file); } catch { return next(); }
      entry = { body: zlib.gzipSync(raw, { level: 9 }) };
      cache.set(file, entry);
    }
    res.set({
      'Content-Type': type,
      'Content-Encoding': 'gzip',
      Vary: 'Accept-Encoding',
      'Cache-Control': req.path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
    });
    res.end(req.method === 'HEAD' ? undefined : entry.body);
  };
}

// Built files in /assets have a content hash in their name, so browsers can keep them for a year.
export function staticCacheHeaders(res, filePath) {
  if (filePath.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  else if (/\.(png|jpe?g|webp|gif|ico|woff2?)$/i.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=604800');
}

// The public website (plain HTML/CSS/JS, file names don't change between versions): pages, scripts and styles are
// sent gzipped with an ETag, and browsers check back each time (a 304 reply costs almost nothing), so a new version
// shows straight away. Pictures and fonts are kept for a day. Pages may not be shown inside other websites' frames.
const SITE_TYPES = { ...TYPES, '.html': 'text/html; charset=utf-8' };
const siteCache = new Map();
export function siteStatic(root) {
  const files = express_static_fallback(root);
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    let rel;
    try { rel = path.normalize(decodeURIComponent(req.path)); } catch { return next(); }
    if (rel.endsWith(path.sep) || rel === '.') rel = path.join(rel, 'index.html');
    const file = path.join(root, rel);
    if (!file.startsWith(root + path.sep)) return next();
    const ext = path.extname(file).toLowerCase();
    if (ext === '.py' || /(^|[\\/])\./.test(rel)) return next(); // build scripts and hidden files are not part of the site
    if (ext === '.html') res.set({ 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "frame-ancestors 'self'" });
    const type = SITE_TYPES[ext];
    if (!type) return files(req, res, next);
    let stat;
    try { stat = fs.statSync(file); } catch { return next(); }
    if (!stat.isFile()) return next();
    let entry = siteCache.get(file);
    if (!entry || entry.mtime !== stat.mtimeMs) {
      const raw = fs.readFileSync(file);
      entry = { mtime: stat.mtimeMs, raw, gz: zlib.gzipSync(raw, { level: 9 }), etag: '"' + crypto.createHash('sha1').update(raw).digest('base64url') + '"' };
      siteCache.set(file, entry);
    }
    res.set({ 'Content-Type': type, 'Cache-Control': 'no-cache', ETag: entry.etag, Vary: 'Accept-Encoding' });
    if (req.headers['if-none-match'] === entry.etag) return res.status(304).end();
    const gz = acceptsGzip(req);
    if (gz) res.set('Content-Encoding', 'gzip');
    res.end(req.method === 'HEAD' ? undefined : (gz ? entry.gz : entry.raw));
  };
}

// Everything else in the website folder (pictures, fonts, video): plain static files, kept by browsers for a day.
function express_static_fallback(root) {
  return express.static(root, { index: false, redirect: false, setHeaders: res => res.setHeader('Cache-Control', 'public, max-age=86400') });
}
