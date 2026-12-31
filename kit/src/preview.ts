/** A small server on this computer only, for looking at apps the tools were given. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.telos': 'text/plain; charset=utf-8' };
const MAX_APPS = 50;

export class Preview {
  #apps = new Map<string, string>();
  #server?: http.Server;
  #base?: Promise<string>;
  readonly root: string;
  constructor(root: string) {
    this.root = root;
  }

  /** Keep a source under a name and give the address that draws it. The same name replaces it. */
  async show(id: string, source: string, page: string): Promise<string> {
    this.#apps.delete(id);
    this.#apps.set(id, source);
    if (this.#apps.size > MAX_APPS) this.#apps.delete(this.#apps.keys().next().value!);
    return `${await (this.#base ??= this.#listen())}/${page}.html#${id}`;
  }

  close() {
    this.#server?.close();
    this.#server?.closeAllConnections();
  }

  #listen(): Promise<string> {
    return new Promise((resolve, reject) => {
      const server = (this.#server = http.createServer((req, res) => this.#answer(req, res)));
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        server.unref();
        resolve(`http://127.0.0.1:${(server.address() as { port: number }).port}`);
      });
    });
  }

  #answer(req: http.IncomingMessage, res: http.ServerResponse) {
    const send = (status: number, body: string | Buffer, type = 'text/plain; charset=utf-8') => res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(body);
    try {
      const { port } = this.#server!.address() as { port: number };
      // Another site can point its own name at this address; only the real one is answered.
      if (req.headers.host !== `127.0.0.1:${port}`) return void send(403, 'This preview answers only on 127.0.0.1.');
      if (req.method !== 'GET') return void send(405, 'Only GET is answered.');
      const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
      const app = /^\/apps\/([\w-]+)\.telos$/.exec(url.pathname)?.[1];
      if (app) return void (this.#apps.has(app) ? send(200, this.#apps.get(app)!, TYPES['.telos']) : send(404, 'No such app.'));
      const file = path.join(this.root, path.normalize(decodeURIComponent(url.pathname)));
      if (!file.startsWith(this.root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return void send(404, 'Not found.');
      send(200, fs.readFileSync(file), TYPES[path.extname(file)] ?? 'application/octet-stream');
    } catch (error) {
      if (!res.headersSent) send(500, (error as Error).message);
    }
  }
}
