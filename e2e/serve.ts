import { preview } from "vite";

export default async function serve() {
  const server = await preview({
    configFile: false,
    preview: { host: "127.0.0.1", port: 4179, strictPort: true },
  });
  return () => server.close();
}
