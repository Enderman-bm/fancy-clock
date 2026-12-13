import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);

function readArg(name, fallback) {
    const equals = args.find((arg) => arg.startsWith(`--${name}=`));
    if (equals) return equals.slice(name.length + 3);
    const index = args.indexOf(`--${name}`);
    return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const port = Number(readArg('port', process.env.PORT || 7100));
const host = readArg('host', '0.0.0.0');
const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.glb': 'model/gltf-binary',
    '.woff2': 'font/woff2',
};

const server = http.createServer(async (request, response) => {
    try {
        const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
        let filePath = path.resolve(root, `.${pathname}`);
        if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
            response.writeHead(403).end('Forbidden');
            return;
        }

        let info = await stat(filePath);
        if (info.isDirectory()) {
            filePath = path.join(filePath, 'index.html');
            info = await stat(filePath);
        }
        if (!info.isFile()) throw new Error('Not a file');

        response.writeHead(200, {
            'Content-Type': mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
            'Content-Length': info.size,
            'Cache-Control': 'no-cache',
        });
        if (request.method === 'HEAD') response.end();
        else createReadStream(filePath).pipe(response);
    } catch {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('404 Not Found');
    }
});

server.listen(port, host, () => {
    console.log(`Clock preview: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`);
});
