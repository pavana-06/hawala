const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

const DB_FILE = path.join(__dirname, "data.json");

// ---------- Load & Save "Database" ----------
function loadDB() {
  try {
    const data = fs.readFileSync(DB_FILE, "utf8");
    return JSON.parse(data);
  } catch (e) {
    const initial = {
      users: [],
      accounts: [],
      txns: [],
      nextUser: 1,
      nextAcc: 1,
      nextTxn: 1,
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE + ".tmp", JSON.stringify(db, null, 2));
  fs.renameSync(DB_FILE + ".tmp", DB_FILE);
}

// ---------- Register ----------
app.post("/api/register", (req, res) => {
  let db = loadDB();
  const { name, username, pin } = req.body;

  if (!name || !username || !pin) {
    return res.json({ error: "All fields are required" });
  }
  if (pin.length !== 4 || !/^[0-9]+$/.test(pin)) {
    return res.json({ error: "PIN must be 4 digits" });
  }
  if (db.users.find((u) => u.username === username)) {
    return res.json({ error: "Username already exists" });
  }

  const userId = db.nextUser++;
  const accId = db.nextAcc++;
  const accNum = "AC" + (10000000 + accId);

  db.users.push({ id: userId, name, username, pin });
  db.accounts.push({ id: accId, userId, accNum, balance: 0 });

  saveDB(db);
  res.json({
    message: "Registration successful",
    account: accNum,
  });
});

// ---------- Login ----------
app.post("/api/login", (req, res) => {
  let db = loadDB();
  const { username, pin } = req.body;

  if (!username || !pin) {
    return res.json({ error: "Username and PIN are required" });
  }

  const user = db.users.find((u) => u.username === username && u.pin === pin);
  if (!user) {
    return res.json({ error: "Invalid username or PIN" });
  }

  res.json({ message: "Login successful", userId: user.id });
});

// ---------- Account Overview ----------
app.get("/api/account/:id", (req, res) => {
  let db = loadDB();
  const id = Number(req.params.id);

  const user = db.users.find((u) => u.id === id);
  const acc = db.accounts.find((a) => a.userId === id);

  if (!user || !acc) return res.json({ error: "Account not found" });

  res.json({
    name: user.name,
    username: user.username,
    accNum: acc.accNum,
    balance: acc.balance,
  });
});

// ---------- Deposit ----------
app.post("/api/deposit", (req, res) => {
  let db = loadDB();
  const { userId, amount } = req.body;

  const amt = Number(amount);
  if (isNaN(amt) || amt <= 0) {
    return res.json({ error: "Invalid amount" });
  }

  const acc = db.accounts.find((a) => a.userId == userId);
  if (!acc) return res.json({ error: "Account not found" });

  acc.balance += amt;

  db.txns.push({
    id: db.nextTxn++,
    accountId: acc.id,
    type: "CREDIT",
    amount: amt,
    balanceAfter: acc.balance,
    description: "Cash deposit",
    date: new Date().toISOString(),
  });

  saveDB(db);
  res.json({ message: "Deposit successful", newBalance: acc.balance });
});

// ---------- Withdraw ----------
app.post("/api/withdraw", (req, res) => {
  let db = loadDB();
  const { userId, amount } = req.body;

  const amt = Number(amount);
  if (isNaN(amt) || amt <= 0) {
    return res.json({ error: "Invalid amount" });
  }

  const acc = db.accounts.find((a) => a.userId == userId);
  if (!acc) return res.json({ error: "Account not found" });

  if (acc.balance < amt) return res.json({ error: "Insufficient balance" });

  acc.balance -= amt;

  db.txns.push({
    id: db.nextTxn++,
    accountId: acc.id,
    type: "DEBIT",
    amount: amt,
    balanceAfter: acc.balance,
    description: "Cash withdrawal",
    date: new Date().toISOString(),
  });

  saveDB(db);
  res.json({ message: "Withdrawal successful", newBalance: acc.balance });
});

// ---------- Transfer ----------
app.post("/api/transfer", (req, res) => {
  let db = loadDB();
  const { userId, toAccNum, amount } = req.body;

  const amt = Number(amount);
  if (isNaN(amt) || amt <= 0) {
    return res.json({ error: "Invalid amount" });
  }

  const fromAcc = db.accounts.find((a) => a.userId == userId);
  const toAcc = db.accounts.find((a) => a.accNum === toAccNum);

  if (!fromAcc) return res.json({ error: "Sender account not found" });
  if (!toAcc) return res.json({ error: "Receiver account not found" });
  if (fromAcc.id === toAcc.id) {
    return res.json({ error: "Cannot transfer to same account" });
  }
  if (fromAcc.balance < amt) {
    return res.json({ error: "Insufficient balance" });
  }

  fromAcc.balance -= amt;
  toAcc.balance += amt;

  db.txns.push({
    id: db.nextTxn++,
    accountId: fromAcc.id,
    type: "DEBIT",
    amount: amt,
    balanceAfter: fromAcc.balance,
    description: `Transfer to ${toAcc.accNum}`,
    date: new Date().toISOString(),
  });

  db.txns.push({
    id: db.nextTxn++,
    accountId: toAcc.id,
    type: "CREDIT",
    amount: amt,
    balanceAfter: toAcc.balance,
    description: `Transfer from ${fromAcc.accNum}`,
    date: new Date().toISOString(),
  });

  saveDB(db);
  res.json({ message: "Transfer successful" });
});

// ---------- History ----------
app.get("/api/history/:id", (req, res) => {
  let db = loadDB();
  const userId = Number(req.params.id);
  const acc = db.accounts.find((a) => a.userId == userId);
  if (!acc) return res.json({ error: "Account not found" });

  const list = db.txns
    .filter((t) => t.accountId === acc.id)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  res.json(list);
});

// ---------- Start Server ----------
app.listen(3000, () =>
  console.log("Server running at http://localhost:3000")
);
