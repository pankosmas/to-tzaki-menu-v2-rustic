import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { port: { type: "string", default: "4321" } } });
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Specify a valid port");
const dist = new URL("../dist/", import.meta.url);
const rules = (await readFile(new URL("_headers", dist), "utf8")).trim().split(/\r?\n(?=\S)/).map((block) => {
  const [path, ...lines] = block.split(/\r?\n/);
  const headers = Object.fromEntries(lines.map((line) => {
    const colon = line.indexOf(":");
    return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
  }));
  return { path, headers };
});
const types = {
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8",
  svg: "image/svg+xml", txt: "text/plain; charset=utf-8", xml: "application/xml; charset=utf-8",
  webp: "image/webp", avif: "image/avif", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
} as const;

createServer(async (request, response) => {
  const path = request.url?.split("?")[0] ?? "/";
  if (path === "/en") {
    response.writeHead(308, { Location: "/en/" }).end();
    return;
  }
  if (!/^\/(?:|en\/|(?:en\/)?index\.html|favicon\.svg|robots\.txt|sitemap\.xml|_astro\/[\w.-]+\.(?:css|js)|menu-assets\/[a-z0-9-]+\.(?:avif|webp|jpe?g|png))$/.test(path)) {
    response.writeHead(404).end();
    return;
  }
  const file = path.endsWith("/") ? path + "index.html" : path;
  const extension = file.split(".").at(-1) as keyof typeof types;
  try {
    const body = await readFile(new URL(file.slice(1), dist));
    for (const rule of rules) {
      if (rule.path === path || (rule.path.endsWith("*") && path.startsWith(rule.path.slice(0, -1)))) {
        for (const [key, value] of Object.entries(rule.headers)) response.setHeader(key, value);
      }
    }
    response.writeHead(200, { "Content-Type": types[extension], "Content-Length": body.length });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () => console.log(`Local static preview · http://127.0.0.1:${port}/`));
