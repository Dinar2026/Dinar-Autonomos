import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../public/', import.meta.url));
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png'};
const server = http.createServer(async (req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const requested = pathname === '/' ? '/index.html' : pathname;
    const file = normalize(join(root, requested));
    if (!file.startsWith(root)) throw new Error('Ruta no válida');
    const data = await readFile(file);
    res.writeHead(200, {'content-type':types[extname(file)] || 'application/octet-stream','cache-control':'no-store'});
    res.end(data);
  } catch {
    res.writeHead(404, {'content-type':'text/plain; charset=utf-8'}); res.end('No encontrado');
  }
});
const port = Number(process.env.PORT || 4173);
server.listen(port, () => console.log(`DINAR AUTÓNOMOS disponible en http://localhost:${port}`));
