import { useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { Terminal, Users, LineChart, ListPlus, ShieldCheck, LogOut } from "lucide-react";
import Logo from "@/components/Logo";
import UserMenu from "@/components/UserMenu";
import { heading, label } from "@/theme";
import { apiRequest, clearSession, getSession } from "@/data/api";
import { hasAnyRole, isManagerOrAdmin, ROLES, roleLabel } from "@/data/roles";

// Highlight the page you are on
const linkClass = ({ isActive }) =>
  `flex items-center gap-4 rounded border-l-2 px-4 py-3 font-display text-[13px] font-semibold lowercase tracking-wide transition-colors duration-150 ${
    isActive
      ? "border-primary bg-primary-soft text-primary shadow-[0_0_12px_rgba(0,255,156,0.1)]"
      : "border-transparent text-on-surface-muted hover:bg-surface hover:text-primary"
  }`;

// Sidebar + top bar shared by dashboard pages
function DashboardLayout({ title, subtitle, children, status = "[LIVE] NODE_US_WEST" }) {
  const navigate = useNavigate();
  const [sessionUser, setSessionUser] = useState(() => getSession()?.user || null);
  const user = sessionUser || getSession()?.user;
  const privileged = isManagerOrAdmin(user);

  const links = [
    { to: "/dashboard", label: "overview", icon: Terminal },
    { to: "/employees", label: "teams", icon: Users, allowedRoles: [ROLES.ADMIN, ROLES.MANAGER] },
    { to: "/terminal", label: privileged ? "insights" : "help_shell", icon: LineChart },
    { to: "/tasks", label: "tasks", icon: ListPlus },
    { to: "/admin/users", label: "users", icon: ShieldCheck, allowedRoles: [ROLES.ADMIN] },
  ];

  const visibleLinks = links.filter((item) => hasAnyRole(user, item.allowedRoles));

  const logOut = async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch {
      // Clear local session regardless of server response
    }
    clearSession();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen text-on-surface">

      {/* SIDEBAR (desktop) */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-outline bg-surface-subtle px-4 py-8 lg:flex">
        <div>
          <div className="mb-8 px-2"><Logo /></div>
          <nav aria-label="Command Center" className="flex flex-col gap-1">
            {visibleLinks.map(({ to, label: text, icon: Icon }) => (
              <NavLink key={to} to={to} className={linkClass}><Icon size={18} /> {text}</NavLink>
            ))}
          </nav>
        </div>
        <div className="space-y-3 px-2">
          <span className={`${label} block text-secondary`}>[ROLE: {roleLabel(user?.role).toUpperCase()}]</span>
          <span className={`${label} block text-primary`}>{status}</span>
          <Link to="/terminal" className="block font-display text-[13px] font-semibold text-secondary hover:text-primary">
            {privileged ? "> open_ai_terminal" : "> open_help_shell"}
          </Link>
          <button type="button" onClick={logOut} className="flex items-center gap-2 font-display text-[13px] text-on-surface-muted transition-colors hover:text-status-red">
            <LogOut size={16} /> log_out
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* TOP BAR */}
        <header className="flex items-center justify-between gap-4 border-b border-outline bg-surface/90 px-6 py-4">
          <div className="lg:hidden"><Logo /></div>
          <div className="hidden lg:block">
            <h1 className={`text-xl font-semibold ${heading}`}>{title}</h1>
            {subtitle && <p className="text-sm text-on-surface-muted">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-3">
            {/* phone navigation */}
            <nav className="flex gap-1 lg:hidden">
              {visibleLinks.map(({ to, label: text, icon: Icon }) => (
                <NavLink key={to} to={to} aria-label={text} className={linkClass}><Icon size={18} /></NavLink>
              ))}
            </nav>
            <span className={`${label} hidden rounded border border-outline px-2.5 py-1 text-secondary sm:inline`}>
              {roleLabel(user?.role)}
            </span>
            <UserMenu onUserUpdate={setSessionUser} />
          </div>
        </header>

        <main className="mx-auto max-w-[1200px] p-6">
          <div className="mb-6 lg:hidden">
            <h1 className={`text-xl font-semibold ${heading}`}>{title}</h1>
            {subtitle && <p className="text-sm text-on-surface-muted">{subtitle}</p>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
export default DashboardLayout;
