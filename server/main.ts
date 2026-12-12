// Starts Basket's API: `node server/main.ts`. Listens on 127.0.0.1:$PORT, 8787 by default.
import { createServer } from "node:http";
import { createApi } from "./app.ts";

const port = Number(process.env.PORT ?? 8787);
const api = await createApi();

const server = createServer((req, res) => {
  const started = performance.now();
  res.on("finish", () => {
    console.log(`${req.method} ${req.url} ${res.statusCode} ${Math.round(performance.now() - started)}ms`);
  });
  api(req, res);
});

server.on("error", (error: NodeJS.ErrnoException) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. Stop whatever runs there, or set PORT.` : error);
  process.exit(1);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Basket API on http://127.0.0.1:${port}`);
  console.log("Test accounts: maya@basket.test and sam@basket.test. Quick sign-in: /dev/auth/bootstrap?email=maya%40basket.test&redirect=%2Faccount");
});

for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => server.close(() => process.exit(0)));
