import type { Plugin } from "vite";
import { resolve } from "node:path";
import { LocalDatabase } from "./database";
export function localDatabase(): Plugin {
  return {
    name: "daraei-local-sqlite",
    apply: "serve",
    configureServer(server) {
      const db = new LocalDatabase(
        resolve(
          process.env.DARAEI_TEST === "1"
            ? ".dev/e2e.sqlite"
            : ".dev/daraei.sqlite",
        ),
      );
      const allowedHost = `127.0.0.1:${server.config.server.port}`;
      server.httpServer?.once("close", () => db.close());
      server.middlewares.use("/__daraei", async (req, res) => {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        try {
          if (
            req.method !== "POST" ||
            req.headers.host !== allowedHost ||
            (req.headers.origin &&
              req.headers.origin !== `http://${allowedHost}`)
          )
            throw new Error("درخواست مجاز نیست.");
          let body = "";
          for await (const chunk of req) {
            body += chunk;
            if (Buffer.byteLength(body) > 20 * 1024 * 1024)
              throw new Error("فایل بیش از حد بزرگ است.");
          }
          const args = JSON.parse(body || "{}");
          if (req.url === "/load_state") res.end(JSON.stringify(db.load()));
          else if (req.url === "/commit_state")
            res.end(
              JSON.stringify(
                db.commit(args.data, args.revision, args.restore === true),
              ),
            );
          else {
            res.statusCode = 404;
            res.end("{}");
          }
        } catch (e) {
          res.statusCode = 400;
          res.end(
            JSON.stringify({
              error: e instanceof Error ? e.message : "خطای پایگاه داده",
            }),
          );
        }
      });
    },
  };
}
