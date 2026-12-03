import { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiRequest, getSession } from "@/data/api";
import { card, fieldClass, heading } from "@/theme";

function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");
  const currentUserId = getSession()?.user?.id;

  useEffect(() => {
    let active = true;
    apiRequest("/admin/users")
      .then(({ users: results }) => {
        if (active) setUsers(results);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const changeRole = async (id, role) => {
    setError("");
    setUpdatingId(id);
    try {
      const { user } = await apiRequest(`/admin/users/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      setUsers((current) => current.map((item) => item.id === id ? user : item));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUpdatingId("");
    }
  };

  return (
    <DashboardLayout title="User management" subtitle="Assign admin access to trusted accounts.">
      <section className={`${card} p-6`}>
        <h2 className={`mb-2 text-lg font-semibold ${heading}`}>&gt; accounts</h2>
        <p className="mb-5 text-sm text-on-surface-muted">New registrations receive the User role. Role changes take effect after the account signs in again.</p>
        {error && <p role="alert" className="mb-4 rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">{error}</p>}
        {loading ? (
          <p className="py-8 text-center text-on-surface-muted">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="py-8 text-center text-on-surface-muted">No user accounts found.</p>
        ) : (
          <ul className="divide-y divide-outline">
            {users.map((user) => (
              <li key={user.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{user.name}</p>
                  <p className="truncate text-sm text-on-surface-muted">{user.email}</p>
                </div>
                <select
                  aria-label={`Role for ${user.name}`}
                  className={`${fieldClass} w-36`}
                  value={user.role}
                  disabled={updatingId === user.id || user.id === currentUserId}
                  onChange={(event) => changeRole(user.id, event.target.value)}
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DashboardLayout>
  );
}

export default AdminUsers;
