import { useEffect, useMemo, useState } from "react";
import { request } from "./api";

const roleLabels = {
  driver: "Driver",
  rider: "Rider",
  admin: "Admin",
  super_admin: "Super admin",
};

export default function AccessControl() {
  const [access, setAccess] = useState(null);
  const [target, setTarget] = useState("role");
  const [selectedRole, setSelectedRole] = useState("driver");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadAccess() {
    const result = await request("/access-control");
    setError("");
    setAccess(result);
    setSelectedUserId((current) => current && result.users.some((user) => String(user.id) === current)
      ? current
      : String(result.users.find((user) => user.role !== "super_admin")?.id || ""));
  }

  useEffect(() => {
    let active = true;
    request("/access-control")
      .then((result) => {
        if (!active) return;
        setAccess(result);
        setSelectedUserId(String(result.users.find((user) => user.role !== "super_admin")?.id || ""));
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedUser = useMemo(
    () => access?.users.find((user) => String(user.id) === selectedUserId),
    [access, selectedUserId],
  );

  const draftKey = target === "role" ? `role:${selectedRole}` : `user:${selectedUserId}`;
  const draft = drafts[draftKey] || (target === "role"
    ? access?.rolePermissions[selectedRole] || {}
    : access?.userOverrides[selectedUserId] || {});

  function isEnabled(permission) {
    if (target === "role") return !!draft[permission.key];
    if (Object.hasOwn(draft, permission.key)) return draft[permission.key];
    return !!access?.rolePermissions[selectedUser?.role]?.[permission.key];
  }

  async function saveAccess() {
    if (target === "user" && !selectedUserId) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (target === "role") {
        await request(`/access-control/roles/${selectedRole}`, {
          method: "PUT",
          body: JSON.stringify({ permissions: draft }),
        });
      } else {
        const permissions = Object.fromEntries(
          access.permissions.map(({ key }) => [key, Object.hasOwn(draft, key) ? draft[key] : null]),
        );
        await request(`/access-control/users/${selectedUserId}`, {
          method: "PUT",
          body: JSON.stringify({ permissions }),
        });
      }
      setDrafts({});
      await loadAccess();
      setNotice("Access settings saved.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  if (!access && !error) {
    return <div className="page-content"><p className="access-loading">Loading access settings...</p></div>;
  }
  if (!access) {
    return <div className="page-content"><div className="error-banner" role="alert">{error}<button onClick={() => loadAccess().catch((loadError) => setError(loadError.message))}>Try again</button></div></div>;
  }

  const groups = [...new Set(access.permissions.map(({ group }) => group))];
  const isLocked = target === "role" && selectedRole === "super_admin";
  const userIsLocked = target === "user" && selectedUser?.role === "super_admin";

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <span className="eyebrow">SECURITY &amp; GOVERNANCE</span>
          <h1>Access control<span className="heading-period">.</span></h1>
          <p className="page-subtitle">Choose what each role can do, then fine-tune access for individual users.</p>
        </div>
      </section>

      <section className="contacts-panel access-panel">
        <div className="access-toolbar">
          <div className="access-mode" role="tablist" aria-label="Access settings type">
            <button type="button" className={target === "role" ? "selected" : ""} onClick={() => setTarget("role")}>Role defaults</button>
            <button type="button" className={target === "user" ? "selected" : ""} onClick={() => setTarget("user")}>Individual user</button>
          </div>
          {target === "role" ? (
            <label className="access-select"><span>Role</span><select value={selectedRole} onChange={(event) => setSelectedRole(event.target.value)}>
              {access.roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
            </select></label>
          ) : (
            <label className="access-select"><span>User</span><select value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)}>
              <option value="">Select a user</option>
              {access.users.map((user) => <option key={user.id} value={user.id}>{user.name} — {roleLabels[user.role]}</option>)}
            </select></label>
          )}
        </div>

        {target === "user" && selectedUser && <div className="access-user-note">Individual settings for <strong>{selectedUser.name}</strong>. “Use role default” removes a personal override.</div>}
        {isLocked && <div className="access-lock-note">Super admin permissions are always enabled and cannot be changed.</div>}
        {userIsLocked && <div className="access-lock-note">Super admin accounts always have full access and cannot be overridden.</div>}

        <div className="permission-groups">
          {groups.map((group) => (
            <section className="permission-group" key={group}>
              <div className="permission-group-heading"><h2>{group}</h2><span>ALLOW</span></div>
              {access.permissions.filter((permission) => permission.group === group).map((permission) => (
                <div className="permission-row" key={permission.key}>
                  <div><strong>{permission.label}</strong><span>{permission.key}</span>{permission.key === "access.manage" && <span>Super admin only</span>}</div>
                  {target === "user" && Object.hasOwn(draft, permission.key) && !userIsLocked && (
                    <button className="permission-reset" type="button" onClick={() => {
                      setDrafts((current) => {
                        const nextDraft = { ...draft };
                        delete nextDraft[permission.key];
                        return { ...current, [draftKey]: nextDraft };
                      });
                    }}>Use role default</button>
                  )}
                  <label className="permission-switch">
                    <input
                      type="checkbox"
                      checked={isEnabled(permission)}
                      disabled={isLocked || userIsLocked || (target === "user" && !selectedUserId) || permission.key === "access.manage"}
                      onChange={(event) => setDrafts((current) => ({
                        ...current,
                        [draftKey]: { ...draft, [permission.key]: event.target.checked },
                      }))}
                    />
                    <span />
                    <em>{isEnabled(permission) ? "On" : "Off"}</em>
                  </label>
                </div>
              ))}
            </section>
          ))}
        </div>

        {error && <div className="error-banner" role="alert">{error}<button onClick={() => setError("")}>Dismiss</button></div>}
        {notice && <div className="success-banner" role="status">{notice}</div>}
        <div className="access-actions">
          <span>Changes apply immediately to new API requests.</span>
          <button className="button button-primary" type="button" onClick={saveAccess} disabled={saving || isLocked || userIsLocked || (target === "user" && !selectedUserId)}>
            {saving ? "Saving..." : "Save access"}
          </button>
        </div>
      </section>
    </div>
  );
}
