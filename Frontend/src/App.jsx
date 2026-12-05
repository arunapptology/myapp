import { useEffect, useMemo, useState } from "react";
import { request } from "./api";
import AccessControl from "./AccessControl";
import LoginPage from "./LoginPage";
import UserManagement from "./UserManagement";
import logo from "./assets/super-ready-logo.webp";
import "./App.css";

const EMPTY_CONTACT = {
  name: "",
  email: "",
  phone: "",
  company: "",
  role: "",
};

function Icon({ name, size = 20, ...props }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    star: <path d="m12 3 2.75 5.57 6.15.89-4.45 4.34 1.05 6.13L12 17.04l-5.5 2.89 1.05-6.13L3.1 9.46l6.15-.89L12 3Z" />,
    building: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M9 21V8h6v13M7 8h.01M7 12h.01M7 16h.01M17 8h.01M17 12h.01M17 16h.01" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L8.1 9.89a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.58 2.8.7A2 2 0 0 1 22 16.92Z" />,
    more: <><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v7m6-7v7" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    contact: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M6 16c.7-1.3 1.7-2 3-2s2.3.7 3 2m3-5h3m-3 4h3" /></>,
    filter: <><path d="M4 7h16M7 12h10m-7 5h4" /><circle cx="9" cy="7" r="2" /><circle cx="15" cy="12" r="2" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    sparkles: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2ZM5 2l.8 1.7L8 4.5l-2.2.8L5 7l-.8-1.7L2 4.5l2.2-.8L5 2Z" /></>,
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function avatarColor(name = "") {
  const colors = ["lilac", "peach", "mint", "blue", "rose", "gold"];
  const hash = [...name].reduce((total, character) => total + character.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

function ContactModal({ contact, onClose, onSave, saving }) {
  const [form, setForm] = useState(contact || EMPTY_CONTACT);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Please enter a name.");
      return;
    }
    setError("");
    try {
      await onSave({ ...form, name: form.name.trim() });
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="contact-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <div>
            <span className="eyebrow">{contact ? "YOUR ADDRESS BOOK" : "GROW YOUR NETWORK"}</span>
            <h2 id="modal-title">{contact ? "Edit contact" : "Add a new contact"}</h2>
            <p>Keep the people who matter, all in one place.</p>
          </div>
          <button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></button>
        </div>
        <form className="contact-form" onSubmit={handleSubmit}>
          <label className="form-field form-field-wide">
            <span>Full name <b>*</b></span>
            <input autoFocus name="name" value={form.name} onChange={updateField} placeholder="e.g. Maya Chen" maxLength="150" required />
          </label>
          <label className="form-field">
            <span>Email address</span>
            <input name="email" type="email" value={form.email || ""} onChange={updateField} placeholder="maya@company.com" maxLength="190" />
          </label>
          <label className="form-field">
            <span>Phone number</span>
            <input name="phone" type="tel" value={form.phone || ""} onChange={updateField} placeholder="+1 (555) 000-0000" maxLength="50" />
          </label>
          <label className="form-field">
            <span>Company</span>
            <input name="company" value={form.company || ""} onChange={updateField} placeholder="Company name" maxLength="150" />
          </label>
          <label className="form-field">
            <span>Job title</span>
            <input name="role" value={form.role || ""} onChange={updateField} placeholder="e.g. Product designer" maxLength="100" />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>
              <Icon name="check" size={17} /> {saving ? "Saving..." : contact ? "Save changes" : "Add contact"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authMessage, setAuthMessage] = useState("");
  const [activePage, setActivePage] = useState("contacts");
  const [contacts, setContacts] = useState([]);
  const [query, setQuery] = useState("");
  const [view, setView] = useState("all");
  const [companyFilter, setCompanyFilter] = useState("");
  const [modalContact, setModalContact] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canReadContacts = !!user?.permissions["contacts.read"];

  async function loadContacts() {
    try {
      const loadedContacts = await request("/contacts");
      setContacts(loadedContacts);
      setError("");
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    const expireSession = () => {
      setUser(null);
      setAuthMessage("Your session has expired. Please sign in again.");
      setAuthChecking(false);
    };
    window.addEventListener("auth-expired", expireSession);
    request("/auth/me")
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((authError) => {
        if (active && authError.status !== 401) setAuthMessage(authError.message);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
      window.removeEventListener("auth-expired", expireSession);
    };
  }, []);

  useEffect(() => {
    if (!canReadContacts) return undefined;
    let active = true;
    request("/contacts")
      .then((loadedContacts) => {
        if (active) {
          setContacts(loadedContacts);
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
  }, [user?.id, canReadContacts]);

  const companies = useMemo(
    () => [...new Set(contacts.map((contact) => contact.company).filter(Boolean))].sort(),
    [contacts],
  );

  const filteredContacts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return contacts.filter((contact) => {
      const matchesSearch = !normalizedQuery || [contact.name, contact.email, contact.phone, contact.company, contact.role]
        .some((value) => value?.toLowerCase().includes(normalizedQuery));
      const matchesView = view !== "favorites" || contact.favorite;
      const matchesCompany = !companyFilter || contact.company === companyFilter;
      return matchesSearch && matchesView && matchesCompany;
    });
  }, [contacts, query, view, companyFilter]);

  const recentContacts = useMemo(
    () => [...contacts].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5),
    [contacts],
  );

  async function saveContact(form) {
    setSaving(true);
    try {
      const saved = modalContact
        ? await request(`/contacts/${modalContact.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...form, favorite: modalContact.favorite }),
          })
        : await request("/contacts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(form),
          });
      setContacts((current) => modalContact
        ? current.map((item) => item.id === saved.id ? saved : item)
        : [saved, ...current]);
      setModalOpen(false);
      setNotice(modalContact ? "Contact updated successfully." : "Contact added to your list.");
      window.setTimeout(() => setNotice(""), 3000);
    } finally {
      setSaving(false);
    }
  }

  async function deleteContact(contact) {
    if (!window.confirm(`Delete ${contact.name} from your contacts?`)) return;
    try {
      await request(`/contacts/${contact.id}`, { method: "DELETE" });
      setContacts((current) => current.filter((item) => item.id !== contact.id));
      setNotice("Contact deleted.");
      window.setTimeout(() => setNotice(""), 3000);
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  async function toggleFavorite(contact) {
    try {
      const updated = await request(`/contacts/${contact.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...contact, favorite: !contact.favorite }),
      });
      setContacts((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (favoriteError) {
      setError(favoriteError.message);
    }
  }

  function openCreate() {
    setModalContact(null);
    setModalOpen(true);
  }

  function openEdit(contact) {
    setModalContact(contact);
    setModalOpen(true);
  }

  const title = companyFilter || (view === "favorites" ? "Your favorites" : "All contacts");
  const pageTitle = activePage === "users" ? "User management" : activePage === "access" ? "Access control" : "Contacts";

  async function finishLogin() {
    const currentUser = await request("/auth/me");
    setLoading(true);
    setError("");
    setNotice("");
    setUser(currentUser);
    setAuthMessage("");
    setActivePage("contacts");
  }

  async function signOut() {
    try {
      await request("/auth/logout", { method: "POST" });
      setAuthMessage("");
    } catch (logoutError) {
      setAuthMessage(logoutError.message);
    } finally {
      setUser(null);
      setContacts([]);
      setError("");
      setNotice("");
    }
  }

  if (authChecking) {
    return <main className="auth-page"><p className="access-loading">Checking your secure session...</p></main>;
  }
  if (!user) return <LoginPage onLogin={finishLogin} message={authMessage} />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Super Ready home" onClick={(event) => { event.preventDefault(); setActivePage("contacts"); setView("all"); setCompanyFilter(""); }}>
          <img className="brand-logo" src={logo} alt="" />
          <span>Super Ready<span className="brand-period">.</span></span>
        </a>
        <div className="workspace-label">OPERATIONS</div>
        {canReadContacts && <button className={`nav-item ${activePage === "contacts" && view === "all" && !companyFilter ? "active" : ""}`} onClick={() => { setActivePage("contacts"); setView("all"); setCompanyFilter(""); }}>
          <Icon name="users" /><span>All contacts</span><span className="nav-count">{contacts.length}</span>
        </button>}
        {canReadContacts && <button className={`nav-item ${activePage === "contacts" && view === "favorites" ? "active" : ""}`} onClick={() => { setActivePage("contacts"); setView("favorites"); setCompanyFilter(""); }}>
          <Icon name="star" /><span>Favorites</span><span className="nav-count">{contacts.filter((item) => item.favorite).length}</span>
        </button>}
        {canReadContacts && <div className="sidebar-section-heading">
          <span>YOUR COMPANIES</span><Icon name="more" size={17} />
        </div>}
        {canReadContacts && <div className="company-nav">
          {companies.length ? companies.map((company, index) => (
            <button key={company} className={`company-item ${companyFilter === company ? "company-active" : ""}`} onClick={() => { setCompanyFilter(companyFilter === company ? "" : company); setView("all"); }}>
              <span className={`company-dot dot-${index % 5}`} />{company}
            </button>
          )) : <p className="sidebar-empty">Companies appear here once you add contacts.</p>}
        </div>}
        {(user.permissions["users.read"] || user.permissions["access.manage"]) && <div className="sidebar-section-heading"><span>TEAM &amp; SECURITY</span></div>}
        {user.permissions["users.read"] && <button className={`nav-item ${activePage === "users" ? "active" : ""}`} onClick={() => setActivePage("users")}><Icon name="users" /><span>Users</span></button>}
        {user.permissions["access.manage"] && <button className={`nav-item ${activePage === "access" ? "active" : ""}`} onClick={() => setActivePage("access")}><Icon name="filter" /><span>Access control</span></button>}
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <span className="tip-icon"><Icon name="sparkles" size={18} /></span>
            <strong>Good connections,<br />all in one place.</strong>
            <p>A little organization goes a long way.</p>
          </div>
          <div className="profile-card">
            <div className="profile-avatar">{getInitials(user.name)}</div>
            <div className="profile-copy"><strong>{user.name}</strong><span>{user.role.replace("_", " ")}</span></div>
            <button type="button" className="sign-out-button" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Super Ready</span><Icon name="chevron" size={14} /><strong>{pageTitle}</strong></div>
          <div className="topbar-right">
            <span className="today-label">{new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</span>
            <div className="topbar-avatar" aria-label={user.name}>{getInitials(user.name)}</div>
          </div>
        </header>

        {activePage === "users" && user.permissions["users.read"] ? <UserManagement currentUser={user} /> :
          activePage === "access" && user.permissions["access.manage"] ? <AccessControl /> :
          !canReadContacts ? <div className="page-content"><div className="empty-state"><strong>No page access</strong><span>Your account has not been granted access to an available page.</span></div></div> :
          <div className="page-content">
          <section className="welcome-row">
            <div>
              <span className="eyebrow">YOUR PEOPLE, AT A GLANCE</span>
              <h1>Contacts<span className="heading-period">.</span></h1>
              <p className="page-subtitle">A little place for all the people who make things happen.</p>
            </div>
            {user.permissions["contacts.create"] && <button className="button button-primary add-button" onClick={openCreate}><Icon name="plus" size={18} /> Add contact</button>}
          </section>

          <section className="stats-grid" aria-label="Contact statistics">
            <article className="stat-card stat-card-lavender">
              <div className="stat-top"><span>Total contacts</span><span className="stat-icon"><Icon name="users" size={18} /></span></div>
              <strong>{contacts.length}</strong><span className="stat-note">people in your network</span>
            </article>
            <article className="stat-card stat-card-peach">
              <div className="stat-top"><span>Companies</span><span className="stat-icon"><Icon name="building" size={18} /></span></div>
              <strong>{companies.length}</strong><span className="stat-note">places you connect with</span>
            </article>
            <article className="stat-card stat-card-mint">
              <div className="stat-top"><span>Favorites</span><span className="stat-icon"><Icon name="star" size={18} /></span></div>
              <strong>{contacts.filter((item) => item.favorite).length}</strong><span className="stat-note">your go-to people</span>
            </article>
            <article className="stat-card stat-card-blue">
              <div className="stat-top"><span>With email</span><span className="stat-icon"><Icon name="mail" size={18} /></span></div>
              <strong>{contacts.filter((item) => item.email).length}</strong><span className="stat-note">ready to get in touch</span>
            </article>
          </section>

          <section className="contacts-panel">
            <div className="panel-heading">
              <div>
                <h2>{title} <span className="result-count">{filteredContacts.length}</span></h2>
                <p>Your relationships, neatly gathered.</p>
              </div>
              <div className="table-actions">
                <label className="search-box">
                  <Icon name="search" size={18} />
                  <input aria-label="Search contacts" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search anything..." />
                  <kbd>⌘ K</kbd>
                </label>
                <label className={`filter-button ${companyFilter ? "filter-active" : ""}`}><Icon name="filter" size={18} /><select aria-label="Filter by company" value={companyFilter} onChange={(event) => { setCompanyFilter(event.target.value); setView("all"); }}><option value="">All companies</option>{companies.map((company) => <option key={company} value={company}>{company}</option>)}</select></label>
              </div>
            </div>

            {error && <div className="error-banner" role="alert"><span>{error}</span><button onClick={loadContacts}>Try again</button></div>}
            {notice && <div className="success-banner" role="status"><Icon name="check" size={17} />{notice}</div>}

            <div className="table-scroll">
              <table className="contacts-table">
                <thead><tr><th>NAME</th><th>COMPANY</th><th>PHONE</th><th>EMAIL</th><th aria-label="Actions" /></tr></thead>
                <tbody>
                  {loading ? (
                    <tr><td className="table-message" colSpan="5">Gathering your contacts...</td></tr>
                  ) : filteredContacts.length ? filteredContacts.map((contact) => (
                    <tr key={contact.id}>
                      <td><div className="person-cell">
                        <div className={`person-avatar avatar-${avatarColor(contact.name)}`}>{getInitials(contact.name)}</div>
                        <div className="person-details"><strong>{contact.name}</strong><span>{contact.role || "Contact"}</span></div>
                        {user.permissions["contacts.update"] && <button className={`favorite-button ${contact.favorite ? "is-favorite" : ""}`} aria-label={`${contact.favorite ? "Remove" : "Add"} ${contact.name} ${contact.favorite ? "from" : "to"} favorites`} onClick={() => toggleFavorite(contact)}><Icon name="star" size={16} /></button>}
                      </div></td>
                      <td>{contact.company ? <span className="company-cell"><span className={`company-dot dot-${avatarColor(contact.company) === "lilac" ? 0 : avatarColor(contact.company) === "peach" ? 1 : avatarColor(contact.company) === "mint" ? 2 : avatarColor(contact.company) === "blue" ? 3 : 4}`} />{contact.company}</span> : <span className="muted-cell">—</span>}</td>
                      <td>{contact.phone ? <a className="table-link" href={`tel:${contact.phone}`}><Icon name="phone" size={14} />{contact.phone}</a> : <span className="muted-cell">—</span>}</td>
                      <td>{contact.email ? <a className="table-link" href={`mailto:${contact.email}`}><Icon name="mail" size={14} />{contact.email}</a> : <span className="muted-cell">—</span>}</td>
                      <td><div className="row-actions">
                        {user.permissions["contacts.update"] && <button className="icon-button row-action" aria-label={`Edit ${contact.name}`} onClick={() => openEdit(contact)}><Icon name="edit" size={17} /></button>}
                        {user.permissions["contacts.delete"] && <button className="icon-button row-action delete-action" aria-label={`Delete ${contact.name}`} onClick={() => deleteContact(contact)}><Icon name="trash" size={17} /></button>}
                      </div></td>
                    </tr>
                  )) : (
                    <tr><td className="table-message" colSpan="5">
                      <div className="empty-state">
                        <span className="empty-icon"><Icon name={view === "favorites" ? "star" : "users"} size={24} /></span>
                        <strong>{contacts.length ? "No contacts found" : "Your people are waiting"}</strong>
                        <span>{contacts.length ? "Try a different search or filter." : "Add your first contact and start growing your network."}</span>
                        {!contacts.length && user.permissions["contacts.create"] && <button className="button button-primary" onClick={openCreate}><Icon name="plus" size={17} /> Add your first contact</button>}
                      </div>
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="table-footer"><span>Showing <strong>{filteredContacts.length}</strong> of <strong>{contacts.length}</strong> contacts</span><span className="footer-made"><Icon name="sparkles" size={14} /> Made for good connections</span></div>
          </section>

          {recentContacts.length > 0 && user.permissions["contacts.update"] && (
            <section className="recent-section">
              <div className="recent-heading"><div><h2>Just joined</h2><p>Your newest connections.</p></div><button className="view-all-button" onClick={() => { setView("all"); setCompanyFilter(""); }}>View all <Icon name="chevron" size={15} /></button></div>
              <div className="recent-list">{recentContacts.map((contact) => (
                <button className="recent-card" key={contact.id} onClick={() => openEdit(contact)}>
                  <span className={`person-avatar avatar-${avatarColor(contact.name)}`}>{getInitials(contact.name)}</span>
                  <span className="recent-copy"><strong>{contact.name}</strong><span>{contact.company || contact.role || "New connection"}</span></span>
                  <Icon name="chevron" size={16} />
                </button>
              ))}</div>
            </section>
          )}
        </div>}
      </main>
      {modalOpen && (modalContact ? user.permissions["contacts.update"] : user.permissions["contacts.create"]) && <ContactModal contact={modalContact} onClose={() => setModalOpen(false)} onSave={saveContact} saving={saving} />}
    </div>
  );
}
