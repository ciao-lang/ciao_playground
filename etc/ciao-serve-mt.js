// (see ciao-serve-mt.pl)

// ---------------------------------------------------------------------------
// Pool of workers (generic)

const os = require('os');
const { Worker } = require('worker_threads');
const THREAD_POOL_SIZE = os.cpus().length;

class WorkerPool {
  constructor(worker_script) {
    this.workers = [];
    this.task_queue = [];
    this.worker_script = worker_script;
    this._create_workers();
  }
  // Create worker pool
  _create_workers() {
    for (let i = 0; i < THREAD_POOL_SIZE; i++) {
      const worker = new Worker(this.worker_script, { eval: true });
      worker.busy = false;
      worker.on('message', (result) => {
        // TODO: do not add custom attributes to Worker builtin!
        worker.busy = false;
        if (worker.curr_callback) {
          worker.curr_callback(result);
          worker.curr_callback = null;
        }
        this._process_queue();
      });
      this.workers.push(worker);
    }
  }
  // Process queued requests (internal)
  _process_queue() {
    if (this.task_queue.length === 0) return;
    const idle_worker = this.workers.find(w => !w.busy);
    if (!idle_worker) return;
    const { data, callback } = this.task_queue.shift();
    idle_worker.busy = true;
    idle_worker.curr_callback = callback;
    idle_worker.postMessage(data);
  }
  // Run a task
  run_task(data, callback) {
    this.task_queue.push({ data: data, callback: callback });
    this._process_queue();
  }
  // TODO: missing a close() method
}

// ---------------------------------------------------------------------------
// A simple multi-threaded HTTP server

const http = require('http');
const fs = require('fs');
const path = require('path');

function worker_code() { /* self-contained code for the worker */
  const { parentPort } = require('worker_threads');
  const fs = require('fs');
  const path = require('path');

  // TODO: incomplete list
  const mime_types = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.wasm': 'application/wasm',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.txt': 'text/plain'
  };

  parentPort.on('message', ({ url, method }) => {
    if (method === 'OPTIONS') {
      parentPort.postMessage({ statusCode: 200, headers: {} });
      return;
    }

    const url_path = decodeURIComponent(url.split('?')[0]);
    let file_path = path.join('.', url_path);

    if (url_path.endsWith('/')) {
      file_path = path.join(file_path, 'index.html');
    }

    fs.stat(file_path, (err, stats) => {
      if (!err && stats.isDirectory()) {
        // Redirect if directory and missing trailing slash
        if (!url_path.endsWith('/')) {
          parentPort.postMessage({ redirect: url_path + '/' });
          return;
        }
        // Serve index.html from directory
        file_path = path.join(file_path, 'index.html');
      }
      fs.stat(file_path, (err, stats) => {
        if (err || !stats.isFile()) {
          parentPort.postMessage({ error: '404 Not Found' });
        } else {
          const ext = path.extname(file_path).toLowerCase();
          const content_type = mime_types[ext] || 'application/octet-stream';
          parentPort.postMessage({ filePath: file_path, contentType: content_type,
                                   size: stats.size, mtimeMs: stats.mtimeMs, lastModified: stats.mtime.toUTCString() });
        }
      });
    });
  });
}

function worker_callback(req, res, result) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  let status_code = 200;

  if (result.error) {
    status_code = 404;
    res.writeHead(status_code, { 'Content-Type': 'text/plain' });
    res.end(result.error);
  } else if (result.redirect) {
    status_code = 301;
    res.writeHead(status_code, { 'Location': result.redirect });
    res.end();
  } else if (req.method === 'OPTIONS') {
    res.writeHead(status_code);
    res.end();
  } else if (req.headers['if-none-match'] === file_etag(result)) {
    status_code = 304; // (unchanged: the browser has it)
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('ETag', file_etag(result));
    res.writeHead(status_code);
    res.end();
  } else {
    // (the browser may keep it, but asks each time whether it changed)
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('ETag', file_etag(result));
    res.setHeader('Last-Modified', result.lastModified);
    res.writeHead(status_code, { 'Content-Type': result.contentType });
    const stream = fs.createReadStream(result.filePath);
    stream.pipe(res);
    stream.on('error', () => {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('500 Internal Server Error');
    });
  }
  // Log // TODO: make it optional
  log_req(status_code, req);
};

// The version of a file: its size and modification time in ms (a
// rebuild may come within the second of Last-Modified)
function file_etag(result) {
  return `W/"${result.size}-${Math.floor(result.mtimeMs)}"`;
}

function log_req(status_code, req) {
  const now = new Date();
  const timestamp = now.toISOString().replace('T', ' ').split('.')[0];
  const remote_addr = req.socket.remoteAddress || '-';
  const http_ver = `HTTP/${req.httpVersion}`;
  console.log(`${remote_addr} - - [${timestamp}] "${req.method} ${req.url} ${http_ver}" ${status_code} -`); 
}

function serve(port) {
  let pool = new WorkerPool(`(${worker_code.toString()})()`);

  const server = http.createServer((req, res) => {
    pool.run_task({ url: req.url, method: req.method }, 
                  (result) => { worker_callback(req, res, result); });
  });

  server.listen(port, () => {
    console.log(`Serving on http://localhost:${port}/ with ${THREAD_POOL_SIZE} worker threads`);
  });
}

// ---------------------------------------------------------------------------
// Main

if (require.main === module) {
  // argv[0] is 'node', argv[1] is script name
  const port = parseInt(process.argv[2], 10) || 8000;
  serve(port);
}

