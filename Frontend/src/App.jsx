import { useEffect, useState } from "react";
const API = "/api/tasks";
const JSON_HEADERS = { "Content-Type": "application/json" };
export default function App() {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  async function load() {
    try {
      const res = await fetch(API);
      if (!res.ok) throw new Error("Tasks load nahi hue");
      setTasks(await res.json());
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function addTask(e) {
    e.preventDefault();
    if (!title.trim()) return;
    await fetch(API, {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ title }),
    });
    setTitle("");
    load();
  }
  async function toggle(t) {
    await fetch(`${API}/${t.id}`, {
      method: "PUT",
      headers: JSON_HEADERS,
      body: JSON.stringify({ title: t.title, done: !t.done }),
    });
    load();
  }
  async function remove(id) {
    await fetch(`${API}/${id}`, { method: "DELETE" });
    load();
  }
  return (
    <div
      style={{ maxWidth: 480, margin: "40px auto", fontFamily: "sans-serif" }}
    >
      <h1>My Tasks sdfsafsdaf</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}
      <form onSubmit={addTask}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Naya task..."
        />
        <button type="submit">Add</button>
      </form>
      <ul>
        {tasks.map((t) => (
          <li key={t.id}>
            <input
              type="checkbox"
              checked={t.done}
              onChange={() => toggle(t)}
            />
            <span style={{ textDecoration: t.done ? "line-through" : "none" }}>
              {t.title}
            </span>
            <button onClick={() => remove(t.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
