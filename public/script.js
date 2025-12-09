function showMessage(id, text, isError = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text || "";
  el.className = "msg " + (text ? (isError ? "error" : "success") : "");
}

// ---------- REGISTER ----------
function register() {
  const name = document.getElementById("name").value.trim();
  const username = document.getElementById("username").value.trim();
  const pin = document.getElementById("pin").value.trim();

  showMessage("msg", "");

  fetch("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, username, pin }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.error) {
        showMessage("msg", data.error, true);
      } else {
        showMessage(
          "msg",
          `${data.message}. Your account number: ${data.account}`,
          false
        );
      }
    })
    .catch(() => showMessage("msg", "Network error", true));
}

// ---------- LOGIN ----------
function login() {
  const username = document.getElementById("username").value.trim();
  const pin = document.getElementById("pin").value.trim();

  showMessage("msg", "");

  if (!username || !pin) {
    showMessage("msg", "Please enter username and PIN", true);
    return;
  }

  fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, pin }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.error) {
        showMessage("msg", data.error, true);
      } else {
        localStorage.setItem("userId", data.userId);
        window.location = "dashboard.html";
      }
    })
    .catch(() => showMessage("msg", "Network error", true));
}

// ---------- DASHBOARD ----------
function loadDashboard() {
  const userId = localStorage.getItem("userId");
  if (!userId) {
    window.location = "login.html";
    return;
  }

  fetch(`/api/account/${userId}`)
    .then((res) => res.json())
    .then((data) => {
      if (data.error) {
        showMessage("msg", data.error, true);
        return;
      }

      document.getElementById("userLabel").textContent = data.username;
      document.getElementById("info").innerHTML = `
        <div><span class="label">Name:</span> ${data.name}</div>
        <div><span class="label">Account:</span> ${data.accNum}</div>
        <div><span class="label">Balance:</span> ₹${data.balance.toFixed(2)}</div>
      `;
    })
    .catch(() => showMessage("msg", "Error loading dashboard", true));
}

// ---------- OPERATIONS ----------
function deposit() {
  const amount = document.getElementById("depAmount").value;
  const userId = localStorage.getItem("userId");
  showMessage("msg", "");

  fetch("/api/deposit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, amount }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.error) return showMessage("msg", data.error, true);
      showMessage("msg", data.message, false);
      document.getElementById("depAmount").value = "";
      loadDashboard();
      loadHistory();
    })
    .catch(() => showMessage("msg", "Network error", true));
}

function withdraw() {
  const amount = document.getElementById("wdAmount").value;
  const userId = localStorage.getItem("userId");
  showMessage("msg", "");

  fetch("/api/withdraw", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, amount }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.error) return showMessage("msg", data.error, true);
      showMessage("msg", data.message, false);
      document.getElementById("wdAmount").value = "";
      loadDashboard();
      loadHistory();
    })
    .catch(() => showMessage("msg", "Network error", true));
}

function transfer() {
  const toAccNum = document.getElementById("toAcc").value.trim();
  const amount = document.getElementById("trAmount").value;
  const userId = localStorage.getItem("userId");
  showMessage("msg", "");

  fetch("/api/transfer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, toAccNum, amount }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.error) return showMessage("msg", data.error, true);
      showMessage("msg", data.message, false);
      document.getElementById("toAcc").value = "";
      document.getElementById("trAmount").value = "";
      loadDashboard();
      loadHistory();
    })
    .catch(() => showMessage("msg", "Network error", true));
}

// ---------- HISTORY ----------
function loadHistory() {
  const userId = localStorage.getItem("userId");
  if (!userId) return;

  fetch(`/api/history/${userId}`)
    .then((res) => res.json())
    .then((list) => {
      const box = document.getElementById("history");
      if (!list || list.length === 0) {
        box.innerHTML = "No transactions yet.";
        return;
      }

      const header = `
        <div class="history-row header">
          <div>Date</div>
          <div>Type</div>
          <div>Description</div>
          <div>Amount / Balance</div>
        </div>
      `;

      const rows = list
        .map((t) => {
          const dt = new Date(t.date);
          const dateStr =
            dt.toLocaleDateString() +
            " " +
            dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          const cls =
            t.type === "CREDIT" ? "history-type-credit" : "history-type-debit";

          return `
          <div class="history-row">
            <div>${dateStr}</div>
            <div class="${cls}">${t.type}</div>
            <div>${t.description}</div>
            <div>
              ₹${t.amount.toFixed(2)}<br>
              <span class="label">Bal: ₹${t.balanceAfter.toFixed(2)}</span>
            </div>
          </div>`;
        })
        .join("");

      box.innerHTML = header + rows;
    })
    .catch(() => showMessage("msg", "Error loading history", true));
}

// ---------- LOGOUT ----------
function logout() {
  localStorage.removeItem("userId");
  window.location = "login.html";
}

// Auto-run on dashboard
if (location.pathname.endsWith("dashboard.html")) {
  loadDashboard();
  loadHistory();
}
