// Builds a static entry document (dist/client/index.html) for the Capacitor app.
// The web build is server-rendered, so no index.html exists; here we generate a
// client-only shell that loads the real hashed client entry + stylesheet.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const clientDir = "dist/client";
const serverDir = "dist/server";

if (!existsSync(clientDir)) {
  console.error("dist/client is missing — run the web build first");
  process.exit(1);
}

const manifestFile = existsSync(serverDir)
  ? readdirSync(serverDir).find((f) => f.startsWith("_tanstack-start-manifest_"))
  : undefined;

let entry;
if (manifestFile) {
  const manifest = readFileSync(join(serverDir, manifestFile), "utf8");
  entry = manifest.match(/src:\s*"(\/assets\/[^"]+\.js)"/)?.[1];
}

if (!entry) {
  const candidates = readdirSync(join(clientDir, "assets")).filter(
    (f) => f.startsWith("index-") && f.endsWith(".js"),
  );
  if (candidates[0]) entry = `/assets/${candidates[0]}`;
}

if (!entry) {
  console.error("Could not find the client entry script in the build output");
  process.exit(1);
}

const css = readdirSync(join(clientDir, "assets"))
  .filter((f) => f.endsWith(".css"))
  .map((f) => `    <link rel="stylesheet" href="/assets/${f}" />`)
  .join("\n");

const html = `<!doctype html>
<html lang="es" class="dark">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#0d1b26" />
    <title>Lexora</title>
    <link rel="icon" href="/favicon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
${css}
    <style>
      html,
      body {
        margin: 0;
        min-height: 100%;
        background: #0d1b26;
        color: #eaf6f7;
        font-family: system-ui, -apple-system, sans-serif;
      }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="${entry}"></script>
  </body>
</html>
`;

writeFileSync(join(clientDir, "index.html"), html);
console.log(`Wrote ${clientDir}/index.html (entry ${entry})`);
