import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const mime = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
  json: "application/json",
  webmanifest: "application/manifest+json",
  woff2: "font/woff2",
  woff: "font/woff",
  avif: "image/avif",
  xml: "application/xml; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  ico: "image/x-icon",
  csv: "text/csv; charset=utf-8",
  map: "application/json; charset=utf-8",
  webm: "video/webm",
  mp4: "video/mp4",
  pdf: "application/pdf",
};
http
  .createServer((req, res) => {
    let url;
    try {
      url = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    } catch {
      return res.writeHead(400).end();
    }
    if (/(?:^|\/)\.|[\\:\0]|^\/(src|tools|node_modules|work|apps-script|worker|server)\//i.test(url))
      return res.writeHead(403).end();
    let file = path.join(root, url);
    if (fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) {
      if (!fs.existsSync(path.join(root,"404.html"))) return res.writeHead(404).end();
      file = path.join(root, "404.html");
      res.statusCode = 404;
    }
    const type = mime[file.split(".").pop()];
    if (!type) return res.writeHead(403).end();
    res.setHeader("Content-Type", type);
    res.setHeader("Cache-Control", "no-store");
    fs.createReadStream(file).pipe(res);
  })
  .listen(Number(process.argv[2] || 4190), "127.0.0.1");
