import "./style.css";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";

var isMobile =
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (window.matchMedia("(pointer: coarse)").matches && window.innerWidth <= 768);

// --- Terminal ---
var term = new Terminal({
  cursorBlink: true,
  fontSize: isMobile ? 12 : 14,
  fontFamily:
    "'Cascadia Code','Fira Code','JetBrains Mono','Menlo','Consolas',monospace",
  lineHeight: isMobile ? 1.1 : 1.15,
  theme: {
    background: "#1a1a2e",
    foreground: "#e0e0e0",
    cursor: "#e94560",
    cursorAccent: "#1a1a2e",
    selectionBackground: "rgba(233,69,96,0.25)",
    selectionForeground: "#fff",
    black: "#1a1a2e",
    red: "#e94560",
    green: "#4ade80",
    yellow: "#fbbf24",
    blue: "#60a5fa",
    magenta: "#c084fc",
    cyan: "#22d3ee",
    white: "#e0e0e0",
    brightBlack: "#4a4a6a",
    brightRed: "#ff6b81",
    brightGreen: "#6aff96",
    brightYellow: "#ffe066",
    brightBlue: "#82bdff",
    brightMagenta: "#d8a8ff",
    brightCyan: "#5aeaea",
    brightWhite: "#ffffff",
  },
  scrollback: 10000,
  allowProposedApi: true,
  convertEol: true,
});

var fitAddon = new FitAddon();
term.loadAddon(fitAddon);
term.loadAddon(new WebLinksAddon());
term.open(document.getElementById("terminal"));

function doFit() {
  try {
    fitAddon.fit();
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
    }
  } catch (e) {}
}

doFit();
requestAnimationFrame(doFit);
setTimeout(doFit, 100);
setTimeout(doFit, 500);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(doFit);
}

// Desktop keyboard
if (!isMobile) {
  term.onData(function (data) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: "input", data: data }));
    }
  });
}

// --- WebSocket ---
var ws = null;
var dotEl = document.getElementById("status-dot");
var textEl = document.getElementById("status-text");
var overlayEl = document.getElementById("overlay");
var reconnectAttempts = 0;
var maxReconnect = 5;
var reconnectTimer = null;

function setStatus(connected) {
  if (connected) {
    dotEl.classList.add("on");
    textEl.classList.add("on");
    textEl.textContent = "Connected";
  } else {
    dotEl.classList.remove("on");
    textEl.classList.remove("on");
    textEl.textContent = "Disconnected";
  }
}

function connect() {
  var proto = location.protocol === "https:" ? "wss:" : "ws:";
  ws = new WebSocket(proto + "//" + location.host);
  textEl.textContent = "Connecting";

  ws.onopen = function () {
    setStatus(true);
    overlayEl.classList.remove("show");
    reconnectAttempts = 0;
    doFit();
  };

  ws.onmessage = function (e) {
    try {
      var msg = JSON.parse(e.data);
      if (msg.type === "output") {
        term.write(msg.data);
      } else if (msg.type === "exit") {
        term.write("\r\n\x1b[31m[Session ended]\x1b[0m\r\n");
        overlayEl.classList.add("show");
      }
    } catch (err) {}
  };

  ws.onclose = function () {
    setStatus(false);
    if (reconnectAttempts < maxReconnect) {
      reconnectAttempts++;
      reconnectTimer = setTimeout(connect, 3000);
    } else {
      overlayEl.classList.add("show");
    }
  };

  ws.onerror = function () {};
}

window.reconnect = function () {
  clearTimeout(reconnectTimer);
  reconnectAttempts = 0;
  if (ws) {
    try { ws.close(); } catch (e) {}
  }
  connect();
};

connect();

// --- Resize ---
var resizeTimer;
window.addEventListener("resize", function () {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(doFit, 150);
});

// --- Mobile keyboard ---
if (isMobile && window.visualViewport) {
  var appEl = document.getElementById("app");

  function adjustForKeyboard() {
    appEl.style.height = window.visualViewport.height + "px";
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(doFit, 100);
  }

  window.visualViewport.addEventListener("resize", adjustForKeyboard);
  window.visualViewport.addEventListener("scroll", function () {
    window.scrollTo(0, 0);
  });
}

// --- Mobile input ---
if (isMobile) {
  var input = document.getElementById("mobile-input");
  var sendBtn = document.getElementById("send-btn");
  var qkContainer = document.getElementById("quick-keys");

  var quickKeys = [
    { label: "Ctrl+C", data: "\x03" },
    { label: "Enter", data: "\r" },
    { label: "Tab", data: "\t" },
    { label: "Esc", data: "\x1b" },
    "sep",
    { label: "\u2191", data: "\x1b[A" },
    { label: "\u2193", data: "\x1b[B" },
    "sep",
    { label: "y", data: "y" },
    { label: "n", data: "n" },
    { label: "Ctrl+Z", data: "\x1a" },
    { label: "Ctrl+D", data: "\x04" },
    { label: "Ctrl+L", data: "\x0c" },
    { label: "/exit", data: "/exit\r" },
  ];

  quickKeys.forEach(function (k) {
    if (k === "sep") {
      var sep = document.createElement("div");
      sep.className = "qk-sep";
      qkContainer.appendChild(sep);
      return;
    }
    var btn = document.createElement("button");
    btn.className = "qk";
    btn.textContent = k.label;
    btn.addEventListener(
      "click",
      function (e) {
        e.preventDefault();
        if (ws && ws.readyState === 1) {
          ws.send(JSON.stringify({ type: "input", data: k.data }));
        }
      },
      { passive: false }
    );
    qkContainer.appendChild(btn);
  });

  function sendInput() {
    var text = input.value;
    if (!text) return;
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: "input", data: text + "\r" }));
    }
    input.value = "";
    autoResizeInput();
  }

  sendBtn.addEventListener("click", function (e) {
    e.preventDefault();
    sendInput();
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendInput();
    }
  });

  function autoResizeInput() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  }
  input.addEventListener("input", autoResizeInput);

  term.element.addEventListener("touchstart", function () {}, { passive: true });
}

// Desktop focus
if (!isMobile) {
  term.focus();
  document.addEventListener("click", function (e) {
    if (!e.target.closest("button")) term.focus();
  });
}
