require("dotenv").config();
const express = require("express");
const pool = require("./db");
const {
  createToken,
  hashPassword,
  isRole,
  verifyPassword,
  verifyToken,
} = require("./security");

const app = express();
app.use(express.json({ limit: "32kb" }));
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const roles = ["driver", "rider", "admin", "super_admin"];
const permissions = [
  { key: "contacts.read", label: "View contacts", group: "Contacts" },
  { key: "contacts.create", label: "Add contacts", group: "Contacts" },
  { key: "contacts.update", label: "Edit contacts", group: "Contacts" },
  { key: "contacts.delete", label: "Delete contacts", group: "Contacts" },
  { key: "tasks.read", label: "View tasks", group: "Tasks" },
  { key: "tasks.create", label: "Add tasks", group: "Tasks" },
  { key: "tasks.update", label: "Edit tasks", group: "Tasks" },
  { key: "tasks.delete", label: "Delete tasks", group: "Tasks" },
  { key: "users.read", label: "View users", group: "User management" },
  { key: "users.manage", label: "Create users", group: "User management" },
  { key: "access.manage", label: "Manage role and user access", group: "Access control" },
];
const permissionKeys = permissions.map(({ key }) => key);
const defaultRolePermissions = {
  driver: ["contacts.read", "tasks.read", "tasks.update"],
  rider: ["contacts.read", "tasks.read"],
  admin: [
    "contacts.read", "contacts.create", "contacts.update", "contacts.delete",
    "tasks.read", "tasks.create", "tasks.update", "tasks.delete",
    "users.read", "users.manage",
  ],
};

function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user.permissions[permission]) {
      return res.status(403).json({ error: "You do not have permission to perform this action" });
    }
    next();
  };
}

async function authenticate(req, res, next) {
  const token = req.get("cookie")
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("auth_token="))
    ?.slice("auth_token=".length);
  const claims = verifyToken(token, process.env.AUTH_JWT_SECRET);
  if (!claims) return res.status(401).json({ error: "Authentication required" });
  try {
    const [users] = await pool.query(
      "SELECT id, name, email, `role` FROM users WHERE id = ?",
      [claims.userId],
    );
    if (!users.length) return res.status(401).json({ error: "Authentication required" });
    const user = users[0];
    let resolvedPermissions;
    if (user.role === "super_admin") {
      resolvedPermissions = Object.fromEntries(permissionKeys.map((key) => [key, true]));
    } else {
      const roleValues = Object.create(null);
      const overrides = Object.create(null);
      const [roleRows] = await pool.query(
        "SELECT permission, allowed FROM role_permissions WHERE `role` = ?",
        [user.role],
      );
      const [userRows] = await pool.query(
        "SELECT permission, allowed FROM user_permissions WHERE user_id = ?",
        [user.id],
      );
      for (const row of roleRows) roleValues[row.permission] = !!row.allowed;
      for (const row of userRows) overrides[row.permission] = !!row.allowed;
      resolvedPermissions = Object.fromEntries(
        permissionKeys.map((key) => [key, Object.hasOwn(overrides, key) ? overrides[key] : !!roleValues[key]]),
      );
      resolvedPermissions["access.manage"] = false;
    }
    req.user = { ...user, permissions: resolvedPermissions };
    next();
  } catch (error) {
    next(error);
  }
}

function readPermissionMap(body, allowNull = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "permissions must be an object" };
  }
  const entries = Object.entries(body);
  if (!entries.length || entries.some(([key, value]) =>
    !permissionKeys.includes(key) || (value !== true && value !== false && !(allowNull && value === null))
  )) {
    return { error: "Provide valid permission keys with true, false, or null values" };
  }
  return { map: Object.fromEntries(entries) };
}

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "connected" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ status: "error", db: "not connected" });
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !password) return res.status(400).json({ error: "Email and password are required" });
    const [users] = await pool.query(
      "SELECT id, name, email, password_hash FROM users WHERE email = ?",
      [email],
    );
    const user = users[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    res.setHeader(
      "Set-Cookie",
      `auth_token=${createToken(user.id, process.env.AUTH_JWT_SECRET)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=43200${secure}`,
    );
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/logout", (req, res) => {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `auth_token=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${secure}`);
  res.status(204).end();
});

app.use("/api", authenticate);

app.get("/api/auth/me", (req, res) => {
  const { id, name, email, role, permissions: userPermissions } = req.user;
  res.json({ id, name, email, role, permissions: userPermissions });
});

app.get("/api/tasks", requirePermission("tasks.read"), async (req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT * FROM tasks ORDER BY id DESC");
    res.json(rows.map((row) => ({ ...row, done: !!row.done })));
  } catch (error) {
    next(error);
  }
});
app.post("/api/tasks", requirePermission("tasks.create"), async (req, res, next) => {
  try {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title) return res.status(400).json({ error: "title is required" });
    const [result] = await pool.query("INSERT INTO tasks (title) VALUES (?)", [title]);
    const [rows] = await pool.query("SELECT * FROM tasks WHERE id = ?", [result.insertId]);
    res.status(201).json({ ...rows[0], done: !!rows[0].done });
  } catch (error) {
    next(error);
  }
});
app.put("/api/tasks/:id", requirePermission("tasks.update"), async (req, res, next) => {
  try {
    const [existing] = await pool.query("SELECT id FROM tasks WHERE id = ?", [req.params.id]);
    if (!existing.length) return res.status(404).json({ error: "not found" });
    await pool.query("UPDATE tasks SET title = ?, done = ? WHERE id = ?", [
      req.body?.title,
      req.body?.done === true,
      req.params.id,
    ]);
    const [rows] = await pool.query("SELECT * FROM tasks WHERE id = ?", [req.params.id]);
    res.json({ ...rows[0], done: !!rows[0].done });
  } catch (error) {
    next(error);
  }
});
app.delete("/api/tasks/:id", requirePermission("tasks.delete"), async (req, res, next) => {
  try {
    const [result] = await pool.query("DELETE FROM tasks WHERE id = ?", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: "not found" });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

const contactFields = {
  name: { max: 150, required: true },
  email: { max: 190 },
  phone: { max: 50 },
  company: { max: 150 },
  role: { max: 100 },
};
function readContact(body) {
  const contact = {};
  for (const [field, rules] of Object.entries(contactFields)) {
    const value = typeof body[field] === "string" ? body[field].trim() : "";
    if (rules.required && !value) return { error: `${field} is required` };
    if (value.length > rules.max) return { error: `${field} must be ${rules.max} characters or fewer` };
    contact[field] = value || null;
  }
  if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
    return { error: "email must be valid" };
  }
  return { contact };
}
const fixContact = (row) => ({ ...row, favorite: !!row.favorite });

app.get("/api/contacts", requirePermission("contacts.read"), async (req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT * FROM contacts ORDER BY id DESC");
    res.json(rows.map(fixContact));
  } catch (error) {
    next(error);
  }
});
app.post("/api/contacts", requirePermission("contacts.create"), async (req, res, next) => {
  try {
    const { contact, error } = readContact(req.body || {});
    if (error) return res.status(400).json({ error });
    const [result] = await pool.query(
      "INSERT INTO contacts (name, email, phone, company, `role`) VALUES (?, ?, ?, ?, ?)",
      [contact.name, contact.email, contact.phone, contact.company, contact.role],
    );
    const [rows] = await pool.query("SELECT * FROM contacts WHERE id = ?", [result.insertId]);
    res.status(201).json(fixContact(rows[0]));
  } catch (error) {
    next(error);
  }
});
app.put("/api/contacts/:id", requirePermission("contacts.update"), async (req, res, next) => {
  try {
    const { contact, error } = readContact(req.body || {});
    if (error) return res.status(400).json({ error });
    const [result] = await pool.query(
      "UPDATE contacts SET name = ?, email = ?, phone = ?, company = ?, `role` = ?, favorite = ? WHERE id = ?",
      [
        contact.name,
        contact.email,
        contact.phone,
        contact.company,
        contact.role,
        req.body?.favorite === true ? 1 : 0,
        req.params.id,
      ],
    );
    if (!result.affectedRows) {
      const [existing] = await pool.query("SELECT id FROM contacts WHERE id = ?", [req.params.id]);
      if (!existing.length) return res.status(404).json({ error: "not found" });
    }
    const [rows] = await pool.query("SELECT * FROM contacts WHERE id = ?", [req.params.id]);
    res.json(fixContact(rows[0]));
  } catch (error) {
    next(error);
  }
});
app.delete("/api/contacts/:id", requirePermission("contacts.delete"), async (req, res, next) => {
  try {
    const [result] = await pool.query("DELETE FROM contacts WHERE id = ?", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: "not found" });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get("/api/users", requirePermission("users.read"), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, name, email, `role`, created_at FROM users ORDER BY id DESC",
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});
app.post("/api/users", requirePermission("users.manage"), async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = req.body?.password;
    const role = req.body?.role;
    if (!name || name.length > 150) return res.status(400).json({ error: "Name is required (max 150 characters)" });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) {
      return res.status(400).json({ error: "A valid email address is required" });
    }
    if (!isRole(role)) return res.status(400).json({ error: "A valid role is required" });
    if (req.user.role !== "super_admin" && role !== "driver" && role !== "rider") {
      return res.status(403).json({ error: "Only a super admin can create admin accounts" });
    }
    let passwordHash;
    try {
      passwordHash = await hashPassword(password);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    try {
      const [result] = await pool.query(
        "INSERT INTO users (name, email, password_hash, `role`) VALUES (?, ?, ?, ?)",
        [name, email, passwordHash, role],
      );
      const [rows] = await pool.query(
        "SELECT id, name, email, `role`, created_at FROM users WHERE id = ?",
        [result.insertId],
      );
      res.status(201).json(rows[0]);
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "That email is already in use" });
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

app.get("/api/access-control", requirePermission("access.manage"), async (req, res, next) => {
  try {
    const [roleRows] = await pool.query(
      "SELECT `role`, permission, allowed FROM role_permissions",
    );
    const [userRows] = await pool.query(
      "SELECT user_id, permission, allowed FROM user_permissions",
    );
    const rolePermissions = Object.fromEntries(roles.map((role) => [role, {}]));
    const userOverrides = {};
    for (const row of roleRows) rolePermissions[row.role][row.permission] = !!row.allowed;
    for (const row of userRows) {
      userOverrides[row.user_id] ||= {};
      userOverrides[row.user_id][row.permission] = !!row.allowed;
    }
    const [users] = await pool.query(
      "SELECT id, name, email, `role` FROM users ORDER BY name",
    );
    res.json({ roles, permissions, rolePermissions, userOverrides, users });
  } catch (error) {
    next(error);
  }
});

app.put("/api/access-control/roles/:role", requirePermission("access.manage"), async (req, res, next) => {
  try {
    const role = req.params.role;
    if (!isRole(role)) return res.status(404).json({ error: "Role not found" });
    if (role === "super_admin") {
      return res.status(400).json({ error: "Super admin permissions are always enabled" });
    }
    const { map, error } = readPermissionMap(req.body?.permissions);
    if (error) return res.status(400).json({ error });
    if (map["access.manage"] === true) {
      return res.status(400).json({ error: "Access control can only be managed by a super admin" });
    }
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      for (const [permission, allowed] of Object.entries(map)) {
        await connection.query(
          "INSERT INTO role_permissions (`role`, permission, allowed) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE allowed = VALUES(allowed)",
          [role, permission, allowed ? 1 : 0],
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.put("/api/access-control/users/:id", requirePermission("access.manage"), async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    if (!Number.isSafeInteger(userId) || userId < 1) return res.status(400).json({ error: "Invalid user id" });
    const [users] = await pool.query("SELECT `role` FROM users WHERE id = ?", [userId]);
    if (!users.length) return res.status(404).json({ error: "User not found" });
    if (users[0].role === "super_admin") {
      return res.status(400).json({ error: "Super admin access cannot be overridden" });
    }
    const { map, error } = readPermissionMap(req.body?.permissions, true);
    if (error) return res.status(400).json({ error });
    if (map["access.manage"] === true) {
      return res.status(400).json({ error: "Access control can only be managed by a super admin" });
    }
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      for (const [permission, allowed] of Object.entries(map)) {
        if (allowed === null) {
          await connection.query(
            "DELETE FROM user_permissions WHERE user_id = ? AND permission = ?",
            [userId, permission],
          );
        } else {
          await connection.query(
            "INSERT INTO user_permissions (user_id, permission, allowed) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE allowed = VALUES(allowed)",
            [userId, permission, allowed ? 1 : 0],
          );
        }
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  res.status(500).json({ error: "Server error" });
});

async function start() {
  const jwtSecret = process.env.AUTH_JWT_SECRET;
  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32) {
    throw new Error("AUTH_JWT_SECRET must be set to a random secret of at least 32 bytes");
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      done BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS contacts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(190),
      phone VARCHAR(50),
      company VARCHAR(150),
      \`role\` VARCHAR(100),
      favorite BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(190) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      \`role\` VARCHAR(32) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS role_permissions (
      \`role\` VARCHAR(32) NOT NULL,
      permission VARCHAR(64) NOT NULL,
      allowed BOOLEAN NOT NULL,
      PRIMARY KEY (\`role\`, permission)
    )`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_permissions (
      user_id INT NOT NULL,
      permission VARCHAR(64) NOT NULL,
      allowed BOOLEAN NOT NULL,
      PRIMARY KEY (user_id, permission),
      CONSTRAINT fk_user_permissions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);

  for (const role of roles) {
    for (const permission of permissionKeys) {
      const allowed = role === "super_admin" || (defaultRolePermissions[role] || []).includes(permission);
      await pool.query(
        "INSERT IGNORE INTO role_permissions (`role`, permission, allowed) VALUES (?, ?, ?)",
        [role, permission, allowed ? 1 : 0],
      );
    }
  }
  await pool.query(
    "UPDATE role_permissions SET allowed = 1 WHERE `role` = 'super_admin'",
  );
  await pool.query(
    "UPDATE role_permissions SET allowed = 0 WHERE `role` != 'super_admin' AND permission = 'access.manage'",
  );
  await pool.query("DELETE FROM user_permissions WHERE permission = 'access.manage'");

  const [existingSuperAdmin] = await pool.query(
    "SELECT id FROM users WHERE `role` = 'super_admin' LIMIT 1",
  );
  if (!existingSuperAdmin.length) {
    const email = typeof process.env.SUPER_ADMIN_EMAIL === "string"
      ? process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase()
      : "";
    const password = process.env.SUPER_ADMIN_PASSWORD;
    const name = typeof process.env.SUPER_ADMIN_NAME === "string"
      ? process.env.SUPER_ADMIN_NAME.trim()
      : "Super Admin";
    if (!email || email.length > 190 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
      throw new Error("Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD to bootstrap the first super admin");
    }
    if (name.length > 150) throw new Error("SUPER_ADMIN_NAME must be 150 characters or fewer");
    const passwordHash = await hashPassword(password);
    await pool.query(
      "INSERT INTO users (name, email, password_hash, `role`) VALUES (?, ?, ?, 'super_admin')",
      [name.slice(0, 150) || "Super Admin", email, passwordHash],
    );
    console.log(`Bootstrapped super admin account: ${email}`);
  }

  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log("API running on port " + port));
}

start().catch((error) => {
  console.error("Startup failed:", error);
  process.exit(1);
});
