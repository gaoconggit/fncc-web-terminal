const express = require("express");
const { WebSocketServer } = require("ws");
const pty = require("node-pty");
const http = require("http");
const path = require("path");
const os = require("os");

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static(path.join(__dirname, "dist")));

// --- Configuration ---
var WORK_DIR = process.env.WORK_DIR || os.homedir();
var SHELL = process.env.SHELL || (os.platform() === "win32" ? "powershell.exe" : "bash");
var STARTUP_CMD = process.env.STARTUP_CMD || "";

let sharedPty = null;
const clients = new Set();

function getOrCreatePty() {
  if (sharedPty) return sharedPty;

  var shellArgs = [];
  if (STARTUP_CMD) {
    if (SHELL === "powershell.exe" || SHELL === "pwsh") {
      shellArgs = ["-NoExit", "-Command", STARTUP_CMD];
    } else {
      shellArgs = ["-c", STARTUP_CMD + "; exec " + SHELL];
    }
  }

  sharedPty = pty.spawn(SHELL, shellArgs, {
    name: "xterm-256color",
    cols: 120,
    rows: 40,
    cwd: WORK_DIR,
    env: Object.assign({}, process.env, { TERM: "xterm-256color" }),
  });

  sharedPty.onData(function (data) {
    clients.forEach(function (ws) {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ type: "output", data: data }));
      }
    });
  });

  sharedPty.onExit(function () {
    sharedPty = null;
    clients.forEach(function (ws) {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ type: "exit" }));
      }
    });
  });

  return sharedPty;
}

wss.on("connection", function (ws) {
  var term = getOrCreatePty();
  clients.add(ws);
  console.log("Client connected (total: " + clients.size + ")");

  ws.on("message", function (msg) {
    try {
      var parsed = JSON.parse(msg);
      if (parsed.type === "input" && term) {
        term.write(parsed.data);
      } else if (parsed.type === "resize" && term) {
        term.resize(Math.max(parsed.cols || 80, 10), Math.max(parsed.rows || 24, 5));
      }
    } catch (e) {}
  });

  ws.on("close", function () {
    clients.delete(ws);
    console.log("Client disconnected (total: " + clients.size + ")");
  });
});

var PORT = 7681;
server.listen(PORT, "0.0.0.0", function () {
  console.log("Web terminal running on http://0.0.0.0:" + PORT);
});
