// Offline 3D title-sequence renderer. See README for the two rendering dependencies.
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const tools = path.resolve(process.env.SPLASH_TOOLS || here);
const require = createRequire(path.join(tools,"package.json"));
const { chromium } = require("playwright-core");
const three = path.dirname(path.dirname(require.resolve("three")));
const output = path.resolve(process.argv[2] || "splash-frames");
const preview = process.argv.includes("--preview");
await fs.mkdir(output,{recursive:true});
const html = '<!doctype html><html><head><style>body{margin:0}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script></head><body><script type="module" src="/scene.js"></script></body></html>';
const server = http.createServer(async (req,res) => {
  const url = new URL(req.url,"http://127.0.0.1");
  try {
    if (url.pathname === "/") { res.writeHead(200,{"Content-Type":"text/html"}); res.end(html); return; }
    let file;
    if (url.pathname === "/scene.js") file = path.join(here,"scene.js");
    else if (url.pathname.startsWith("/three/")) {
      file = path.resolve(three, "." + url.pathname.slice("/three".length));
      if (!file.startsWith(three + path.sep)) throw new Error("Invalid path");
    } else throw new Error("Not found");
    res.writeHead(200,{"Content-Type":"text/javascript"}); res.end(await fs.readFile(file));
  } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    headless: true, args: ["--use-angle=swiftshader","--enable-webgl","--enable-unsafe-swiftshader"]
  });
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  page.on("pageerror",e => process.stderr.write(String(e) + "\n"));
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.waitForFunction(() => window.sceneReady, null, {timeout:120000});
  const frames = preview ? [1,25,48,72] : Array.from({length:72},(_,i) => i+1);
  for (const frame of frames) {
    const data = await page.evaluate(f => window.renderFrame(f), frame);
    await fs.writeFile(path.join(output,"frame_"+String(frame).padStart(3,"0")+".png"),Buffer.from(data.split(",")[1],"base64"));
    process.stdout.write("Frame " + frame + "\n");
  }
} finally { await browser?.close(); server.close(); }

