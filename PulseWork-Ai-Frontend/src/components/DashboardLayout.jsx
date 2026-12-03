import { NavLink, Link, useNavigate } from "react-router-dom";
import { Terminal, Users, LineChart, ListPlus, ShieldCheck, LogOut } from "lucide-react";
import Logo from "@/components/Logo";
import { heading, label } from "@/theme";
import { clearSession, getSession } from "@/data/api";

const links = [
  { to: "/dashboard", label: "overview", icon: Terminal },
  { to: "/employees", label: "teams", icon: Users },
  { to: "/terminal", label: "insights", icon: LineChart },
  { to: "/tasks", label: "tasks", icon: ListPlus },
];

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
  const session = getSession();
  const userName = session?.user?.name || "User";
  const visibleLinks = session?.user?.role === "admin"
    ? [...links, { to: "/admin/users", label: "users", icon: ShieldCheck }]
    : links;
  const logOut = () => {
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
          <span className={`${label} block text-primary`}>{status}</span>
          <Link to="/terminal" className="block font-display text-[13px] font-semibold text-secondary hover:text-primary">&gt; open_ai_terminal</Link>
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
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/40 bg-primary-soft font-display text-sm font-bold text-primary">{userName[0].toUpperCase()}</span>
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
