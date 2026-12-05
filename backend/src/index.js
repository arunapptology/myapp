require("dotenv").config();
const express = require("express");
const pool = require("./db");
const app = express();
app.use(express.json());
// MySQL boolean ko 0/1 deta hai, ise true/false me badalte hain
const fix = (row) => ({ ...row, done: !!row.done });
// Health check: backend + DB dono check karta hai
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "connected" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", db: "not connected" });
  }
});
// READ all
app.get("/api/tasks", async (req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT * FROM tasks ORDER BY id DESC");
    res.json(rows.map(fix));
  } catch (err) {
    next(err);
  }
});
// CREATE
app.post("/api/tasks", async (req, res, next) => {
  try {
    const title = (req.body.title || "").trim();
    if (!title) return res.status(400).json({ error: "title is required" });
    const [result] = await pool.query("INSERT INTO tasks (title) VALUES (?)", [
      title,
    ]);
    const [rows] = await pool.query("SELECT * FROM tasks WHERE id = ?", [
      result.insertId,
    ]);
    res.status(201).json(fix(rows[0]));
  } catch (err) {
    next(err);
  }
});
// UPDATE
app.put("/api/tasks/:id", async (req, res, next) => {
  try {
    const { title, done } = req.body;
    await pool.query("UPDATE tasks SET title = ?, done = ? WHERE id = ?", [
      title,
      !!done,
      req.params.id,
    ]);
    const [rows] = await pool.query("SELECT * FROM tasks WHERE id = ?", [
      req.params.id,
    ]);
    if (!rows.length) return res.status(404).json({ error: "not found" });
    res.json(fix(rows[0]));
  } catch (err) {
    next(err);
  }
});
// DELETE
app.delete("/api/tasks/:id", async (req, res, next) => {
  try {
    await pool.query("DELETE FROM tasks WHERE id = ?", [req.params.id]);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
// Global error handler weverver bed
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

async function start() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      done BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log("API running on port " + port));
}
start().catch((err) => {
  console.error("Startup failed:", err);
  process.exit(1);
});
