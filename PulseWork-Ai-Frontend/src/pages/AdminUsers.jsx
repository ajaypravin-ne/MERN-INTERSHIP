import { useCallback, useEffect, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiRequest, getSession } from "@/data/api";
import { ROLE_OPTIONS } from "@/data/roles";
import { card, fieldClass, heading, label } from "@/theme";

function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [tenantUpdatingId, setTenantUpdatingId] = useState("");
  const [tenantDrafts, setTenantDrafts] = useState({});
  const [deletingId, setDeletingId] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const currentUserId = getSession()?.user?.id;

  const loadAdminData = useCallback(async () => {
    const [{ users: results }, { logs: auditLogs }] = await Promise.all([
      apiRequest("/admin/users"),
      apiRequest("/admin/audit").catch(() => ({ logs: [] })),
    ]);
    return { results, auditLogs };
  }, []);

  useEffect(() => {
    let active = true;
    loadAdminData()
      .then(({ results, auditLogs }) => {
        if (!active) return;
        setUsers(results);
        setTenantDrafts(Object.fromEntries(results.map((user) => [user.id, user.tenantId || ""])));
        setLogs(auditLogs);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [loadAdminData]);

  const refreshAudit = async () => {
    try {
      const { logs: auditLogs } = await apiRequest("/admin/audit");
      setLogs(auditLogs);
    } catch {
      // ignore background audit refresh failure
    }
  };

  const changeRole = async (id, role) => {
    setError("");
    setUpdatingId(id);
    try {
      const { user } = await apiRequest(`/admin/users/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      setUsers((current) => current.map((item) => item.id === id ? user : item));
      await refreshAudit();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUpdatingId("");
    }
  };

  const removeUser = async (user) => {
    setError("");
    setDeletingId(user.id);
    try {
      await apiRequest(`/admin/users/${user.id}`, { method: "DELETE" });
      setUsers((current) => current.filter((item) => item.id !== user.id));
      await refreshAudit();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDeletingId("");
    }
  };

  const changeTenant = async (event, id) => {
    event.preventDefault();
    setError("");
    setTenantUpdatingId(id);
    try {
      const { user } = await apiRequest(`/admin/users/${id}/tenant`, {
        method: "PATCH",
        body: JSON.stringify({ tenantId: tenantDrafts[id] || "" }),
      });
      setUsers((current) => current.map((item) => item.id === id ? user : item));
      setTenantDrafts((current) => ({ ...current, [id]: user.tenantId }));
      await refreshAudit();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setTenantUpdatingId("");
    }
  };

  const normalizedQuery = search.trim().toLowerCase();
  const filteredUsers = users.filter((user) =>
    !normalizedQuery
    || user.name.toLowerCase().includes(normalizedQuery)
    || user.email.toLowerCase().includes(normalizedQuery)
  );

  const counts = {
    total: users.length,
    admin: users.filter((u) => u.role === "admin").length,
    manager: users.filter((u) => u.role === "manager").length,
    user: users.filter((u) => u.role === "user").length,
  };

  return (
    <DashboardLayout title="User management" subtitle="Assign roles and workspace tenants, remove accounts, and review governance logs.">
      <section aria-label="Role Summary" className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ["Total Accounts", counts.total, "text-on-surface"],
          ["Admins", counts.admin, "text-primary"],
          ["Managers", counts.manager, "text-secondary"],
          ["Users", counts.user, "text-on-surface-muted"],
        ].map(([titleText, count, accent]) => (
          <div key={titleText} className={`${card} p-4`}>
            <span className={`${label} text-on-surface-muted`}>{titleText}</span>
            <p className={`mt-1 text-2xl font-bold ${heading} ${accent}`}>{count}</p>
          </div>
        ))}
      </section>

      <section className={`${card} p-6`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className={`text-lg font-semibold ${heading}`}>&gt; accounts</h2>
            <p className="mt-1 text-sm text-on-surface-muted">
              New registrations receive a private tenant. Assign the same tenant ID to authorized workspace members.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or email..."
              aria-label="Search accounts"
              className={`${fieldClass} pl-9`}
            />
          </div>
        </div>

        {error && <p role="alert" className="mb-4 rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">{error}</p>}
        {loading ? (
          <p className="py-8 text-center text-on-surface-muted">Loading users...</p>
        ) : filteredUsers.length === 0 ? (
          <p className="py-8 text-center text-on-surface-muted">No user accounts match your search.</p>
        ) : (
          <ul className="divide-y divide-outline">
            {filteredUsers.map((user) => {
              const isSelf = user.id === currentUserId;
              return (
                <li key={user.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {user.name} {isSelf && <span className={`${label} ml-1 text-primary`}>(YOU)</span>}
                    </p>
                    <p className="truncate text-sm text-on-surface-muted">{user.email}</p>
                    <form onSubmit={(event) => changeTenant(event, user.id)} className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Tenant ID for ${user.name}`}
                        value={tenantDrafts[user.id] ?? user.tenantId ?? ""}
                        onChange={(event) => setTenantDrafts((current) => ({ ...current, [user.id]: event.target.value }))}
                        maxLength={64}
                        className={`${fieldClass} w-52 py-2 text-xs`}
                      />
                      <button
                        type="submit"
                        disabled={tenantUpdatingId === user.id}
                        className="rounded border border-outline px-2.5 py-2 font-display text-xs text-on-surface transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                      >
                        {tenantUpdatingId === user.id ? "Saving..." : "Set tenant"}
                      </button>
                    </form>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Role for ${user.name}`}
                      className={`${fieldClass} w-36`}
                      value={user.role}
                      disabled={updatingId === user.id || isSelf}
                      onChange={(event) => changeRole(user.id, event.target.value)}
                    >
                      {ROLE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isSelf || deletingId === user.id}
                      onClick={() => removeUser(user)}
                      aria-label={`Delete ${user.name}`}
                      className="rounded border border-status-red/40 px-2.5 py-2.5 font-display text-xs text-status-red transition-colors hover:bg-status-red/10 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="Governance Audit Log" className={`${card} mt-6 p-6`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className={`text-lg font-semibold ${heading}`}>&gt; admin_audit_log</h2>
          <span className={`${label} text-primary`}>[GOVERNANCE]</span>
        </div>
        {logs.length === 0 ? (
          <p className="text-sm text-on-surface-muted">No governance actions recorded yet.</p>
        ) : (
          <ul className="divide-y divide-outline font-display text-xs">
            {logs.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <span className="font-semibold text-primary">[{entry.action}]</span>{" "}
                  <span className="text-on-surface">{entry.target}</span>
                  {entry.details && <span className="text-on-surface-muted"> — {entry.details}</span>}
                  <span className="ml-2 text-secondary">by {entry.actorName} ({entry.actorRole})</span>
                </div>
                <span className="text-on-surface-muted">
                  {new Date(entry.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DashboardLayout>
  );
}

export default AdminUsers;
