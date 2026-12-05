import { useEffect, useState } from "react";
import { request } from "./api";

const roleLabels = {
  driver: "Driver",
  rider: "Rider",
  admin: "Admin",
  super_admin: "Super admin",
};

export default function UserManagement({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ name: "", email: "", role: "driver", password: "" });
  const [saving, setSaving] = useState(false);
  const canManageUsers = !!currentUser.permissions["users.manage"];

  async function loadUsers() {
    try {
      setUsers(await request("/users"));
      setError("");
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    request("/users")
      .then((loadedUsers) => {
        if (active) {
          setUsers(loadedUsers);
          setError("");
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function createUser(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await request("/users", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", email: "", role: "driver", password: "" });
      setNotice("User created successfully.");
      await loadUsers();
    } catch (createError) {
      setError(createError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <span className="eyebrow">TEAM DIRECTORY</span>
          <h1>User management<span className="heading-period">.</span></h1>
          <p className="page-subtitle">Create team accounts and assign a starting role.</p>
        </div>
      </section>

      {error && <div className="error-banner" role="alert">{error}<button onClick={loadUsers}>Try again</button></div>}
      {notice && <div className="success-banner" role="status">{notice}</div>}
      {!canManageUsers && <div className="access-user-note">You can view team members, but your role cannot create accounts.</div>}
      {canManageUsers && <section className="contacts-panel management-panel">
        <div className="panel-heading">
          <div><h2>Create a user</h2><p>Passwords must be at least 12 characters.</p></div>
        </div>
        <form className="user-create-form" onSubmit={createUser}>
          <label className="form-field"><span>Full name</span><input maxLength="150" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
          <label className="form-field"><span>Email address</span><input type="email" maxLength="190" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
          <label className="form-field"><span>Role</span>
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
              {(currentUser.role === "super_admin" ? ["driver", "rider", "admin", "super_admin"] : ["driver", "rider"]).map((role) => (
                <option key={role} value={role}>{roleLabels[role]}</option>
              ))}
            </select>
          </label>
          <label className="form-field"><span>Temporary password</span><input type="password" autoComplete="new-password" minLength="12" maxLength="128" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label>
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Creating..." : "Create user"}</button>
        </form>
      </section>}

      <section className="contacts-panel management-panel user-list-panel">
        <div className="panel-heading"><div><h2>Team members <span className="result-count">{users.length}</span></h2><p>Accounts and assigned roles.</p></div></div>
        <div className="table-scroll">
          <table className="contacts-table users-table">
            <thead><tr><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>JOINED</th></tr></thead>
            <tbody>
              {loading ? <tr><td className="table-message" colSpan="4">Loading team members...</td></tr> :
                users.map((member) => (
                  <tr key={member.id}>
                    <td><div className="person-cell"><div className="person-avatar avatar-blue">{member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</div><div className="person-details"><strong>{member.name}</strong><span>Team member</span></div></div></td>
                    <td>{member.email}</td>
                    <td><span className={`role-badge role-${member.role}`}>{roleLabels[member.role]}</span></td>
                    <td>{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(member.created_at))}</td>
                  </tr>
                ))}
              {!loading && !users.length && <tr><td className="table-message" colSpan="4">No team members yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
