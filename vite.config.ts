import { defineConfig } from "vitest/config";
import fs from "node:fs";
import path from "node:path";

const STATIC_ASSET_DIRS = ["audio", "castle", "character", "dungeon", "graveyard", "meadow"];
const IGNORED_SEGMENTS = new Set([
  ".DS_Store",
  "vector",
  "gif",
  "single",
  "single_pot",
  "atlas_pot",
  "classic",
  "bodyonly",
  "256",
]);

function copyFilteredDir(srcDir: string, destDir: string): void {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (IGNORED_SEGMENTS.has(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyFilteredDir(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function copyStaticAssetsPlugin() {
  return {
    name: "oakhaven-copy-static-assets",
    closeBundle() {
      const root = process.cwd();
      const outDir = path.join(root, "dist");
      for (const dir of STATIC_ASSET_DIRS) {
        copyFilteredDir(path.join(root, dir), path.join(outDir, dir));
      }
      // Copy Forge workbench weapon/shield sprites (stored under warrior_free/bodyonly/items/)
      copyFilteredDir(
        path.join(root, "character", "warrior_free", "bodyonly", "items"),
        path.join(outDir, "character", "warrior_free", "bodyonly", "items"),
      );
    },
  };
}

function mindLogDevPlugin() {
  let activeRunPath: string | null = null;

  const ensureLogDir = () => {
    const dir = path.join(process.cwd(), "logs");
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  };

  const readBody = (req: NodeJS.ReadableStream): Promise<string> =>
    new Promise((resolve, reject) => {
      let data = "";
      req.on("data", (chunk) => {
        data += String(chunk);
      });
      req.on("end", () => resolve(data));
      req.on("error", reject);
    });

  return {
    name: "oakhaven-mind-dev-logger",
    configureServer(server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) {
      server.middlewares.use(async (req, res, next) => {
        if (req.method !== "POST" || (!req.url?.startsWith("/__mind-log/"))) {
          return next();
        }
        try {
          const raw = await readBody(req);
          const dir = ensureLogDir();
          const latestPath = path.join(dir, "latest-run.jsonl");

          if (req.url === "/__mind-log/start") {
            const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
            activeRunPath = path.join(dir, `run-${stamp}.jsonl`);
            const line = `${raw.trim()}\n`;
            fs.writeFileSync(latestPath, line, "utf8");
            fs.writeFileSync(activeRunPath, line, "utf8");
          } else if (req.url === "/__mind-log/append") {
            const line = `${raw.trim()}\n`;
            fs.appendFileSync(latestPath, line, "utf8");
            if (activeRunPath) fs.appendFileSync(activeRunPath, line, "utf8");
          } else {
            return next();
          }

          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: true, latestPath: "logs/latest-run.jsonl" }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: String(err) }));
        }
      });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [copyStaticAssetsPlugin(), mindLogDevPlugin()],
  test: {
    include: ["src/tests/**/*.test.ts"],
  },
  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        main: path.resolve(process.cwd(), "index.html"),
        sandbox: path.resolve(process.cwd(), "sandbox.html"),
      },
    },
  },
});
