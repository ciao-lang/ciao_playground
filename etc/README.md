# Servers for the Ciao Playground

This directory contains contains server for serving the Ciao
Playground: a concurrent HTTP server (for local development), and a
Y-websocket-server for collaborative edition.

## Collaborative edition

Collaborative edition in the playground is based on Y-websocket (see
https://github.com/yjs/y-websocket for client and
https://github.com/yjs/y-websocket-server for a simple server). That
implements a client-server model, where clients connect to a single
endpoint.

## Local setup (development)

You can setup a local server with persistence (see
https://github.com/yjs/y-websocket-server) with:

```bash
HOST=localhost PORT=1234 YPERSISTENCE=./dbDir ./y-websocket-server.sh
```

## Server configuration (deployment)

Let us assume that the server already has HTTPS set up. We will reuse
that **TLS setup** to expose Yjs WebSocket server securely over
**`wss://`** without adding new certificates.

First you need these Apache modules:

```bash
sudo a2enmod proxy
sudo a2enmod proxy_wstunnel
sudo a2enmod ssl
sudo systemctl restart apache2
```

Assuming your HTTPS site is already running on port 443, add the proxy
connection to Yjs server:

```apache
<VirtualHost *:443>
    ...
    # Proxy WebSocket connections to Yjs server
    ProxyPass /y-websocket ws://localhost:1234/
    ProxyPassReverse /y-websocket ws://localhost:1234/
    ...
</VirtualHost>
```

Then restart Apache:

```bash
sudo systemctl restart apache2
```

It works assumming that:

* `/y-websocket` → path clients use to connect to the Yjs server.
* `ws://localhost:1234/` → your local Yjs server (no SSL needed locally).
* Clients connect via `WebsocketProvider` and `wss://play.ciao-lang.org/y-websocket`

Installation at server:

```bash
cd ~/ciao/yjs
npm install @y/websocket-server
mkdir dbDir # for persistence
```

You can try manually with:
```bash
HOST=localhost PORT=1234 YPERSISTENCE=./dbDir node_modules/.bin/y-websocket-server 
```

Create the following systemd service `/etc/systemd/system/y-websocket.service`:
```
[Unit]
Description=Y WebSocket Server
After=network.target

[Service]
Type=simple
User=ciao
WorkingDirectory=/home/ciao/yjs
ExecStart=/usr/bin/node /home/ciao/yjs/node_modules/.bin/y-websocket-server
Environment=HOST=localhost PORT=1234 YPERSISTENCE=/home/ciao/yjs/dbDir
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Reload with:
```bash
sudo systemctl daemon-reload
sudo systemctl enable y-websocket
sudo systemctl start y-websocket
```

Check status with:
```bash
sudo systemctl status y-websocket
```

Consult logs with:
```bash
journalctl -u y-websocket -f
```
