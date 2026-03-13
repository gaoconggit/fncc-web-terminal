# Claude Web Terminal

Web-based terminal for [Claude Code](https://docs.anthropic.com/en/docs/claude-code), with desktop and mobile support.

- **Desktop**: Maximized terminal area, slim header, auto-fit to browser window
- **Mobile**: Chat-app style UI with quick-key bar, bottom input, virtual keyboard handling

## Architecture

```
Browser  ──WebSocket──▶  server.js  ──node-pty──▶  tmux session (claude)
```

Frontend built with [xterm.js](https://xtermjs.org/) + [Vite](https://vitejs.dev/). Backend uses Express + WebSocket + node-pty to attach to a shared tmux session.

## Setup

```bash
# Install dependencies
npm install

# Build frontend
npm run build

# Start server (default port 7681)
npm start
```

The server attaches to (or creates) a tmux session named `claude` and serves the built frontend from `dist/`.

## Development

```bash
# Start Vite dev server with HMR (frontend only)
npm run dev
```

Note: `npm run dev` only serves the frontend. The WebSocket connection requires the backend server running separately (`npm start`).

## Configuration

Environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `7681` | Server port |
| `TMUX_SESSION` | `claude` | tmux session name |
| `WORK_DIR` | `$HOME` | Working directory |
| `STARTUP_CMD` | `claude` | Command to run in new tmux session |

Example:
```bash
PORT=8080 WORK_DIR=/opt/myproject node server.js
```

## Deploy

```bash
# On your server
git clone <repo-url>
cd claude-web-terminal
npm install
npm run build
node server.js  # or use pm2 / systemd
```

Behind a reverse proxy (Nginx / Caddy / Lucky), forward to `127.0.0.1:7681` with WebSocket support enabled.

## License

MIT
