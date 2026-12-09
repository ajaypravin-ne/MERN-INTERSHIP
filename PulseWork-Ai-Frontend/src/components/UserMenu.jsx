import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRound, LogOut, Mail, Pencil, Shield, UserCheck, X } from "lucide-react";
import { apiRequest, clearSession, getSession, saveSession } from "@/data/api";
import { ROLE_PERMISSIONS, roleLabel } from "@/data/roles";
import { btn, fieldClass, heading, label } from "@/theme";

function UserMenu({ onUserUpdate }) {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(() => getSession()?.user || null);
  const [mode, setMode] = useState("view"); // "view" | "edit" | "password"
  const [nameInput, setNameInput] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const session = getSession();
  const activeUser = profile || session?.user;
  const initial = (activeUser?.name || "U")[0].toUpperCase();
  const permissions = ROLE_PERMISSIONS[activeUser?.role] || ROLE_PERMISSIONS.user;

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    apiRequest("/auth/me")
      .then(({ user }) => {
        if (!active) return;
        setProfile(user);
        const latestSession = getSession();
        if (latestSession?.token) {
          saveSession({ ...latestSession, user });
        }
        onUserUpdate?.(user);
      })
      .catch(() => {});

    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      active = false;
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, onUserUpdate]);

  const toggleOpen = () => {
    setOpen((prev) => !prev);
    setMode("view");
    setFeedback({ type: "", text: "" });
    setNameInput(activeUser?.name || "");
  };

  const handleSaveName = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const { user } = await apiRequest("/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ name: nameInput }),
      });
      setProfile(user);
      const latestSession = getSession();
      if (latestSession?.token) {
        saveSession({ ...latestSession, user });
      }
      onUserUpdate?.(user);
      setMode("view");
      setFeedback({ type: "ok", text: "Display name updated." });
    } catch (error) {
      setFeedback({ type: "error", text: error.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSavePassword = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const { message } = await apiRequest("/auth/password", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setMode("view");
      setFeedback({ type: "ok", text: message });
    } catch (error) {
      setFeedback({ type: "error", text: error.message });
    } finally {
      setBusy(false);
    }
  };

  const logOut = async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch {
      // Clear local session regardless of server response
    }
    clearSession();
    navigate("/login");
  };

  const joinedDate = activeUser?.createdAt
    ? new Date(activeUser.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "Active session";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label="Account details"
        aria-haspopup="dialog"
        aria-expanded={open}
        title={`${activeUser?.name || "Account"} (${roleLabel(activeUser?.role)})`}
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-primary/50 bg-primary-soft font-display text-sm font-bold text-primary transition-shadow hover:shadow-[0_0_12px_rgba(0,255,156,0.25)] focus:outline-none focus:ring-2 focus:ring-primary/50"
      >
        {initial}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="User account details"
          className="absolute right-0 z-50 mt-3 w-80 rounded border border-outline bg-surface-subtle p-5 shadow-2xl sm:w-96"
        >
          <div className="flex items-start justify-between gap-3 border-b border-outline pb-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-primary/50 bg-primary-soft font-display text-base font-bold text-primary">
                {initial}
              </span>
              <div className="min-w-0">
                <p className={`truncate text-base font-semibold ${heading}`}>{activeUser?.name || "User"}</p>
                <p className="flex items-center gap-1.5 truncate text-xs text-on-surface-muted">
                  <Mail size={12} className="shrink-0 text-secondary" /> {activeUser?.email || "No email"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close account details"
              className="rounded p-1 text-on-surface-muted hover:bg-surface hover:text-on-surface"
            >
              <X size={16} />
            </button>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 rounded border border-outline bg-surface p-3 font-display text-xs">
            <div>
              <dt className="text-on-surface-muted">ROLE</dt>
              <dd className="mt-0.5 flex items-center gap-1 font-semibold text-primary">
                <Shield size={12} /> {roleLabel(activeUser?.role).toUpperCase()}
              </dd>
            </div>
            <div>
              <dt className="text-on-surface-muted">MEMBER_SINCE</dt>
              <dd className="mt-0.5 font-semibold text-on-surface">{joinedDate}</dd>
            </div>
            <div className="col-span-2 border-t border-outline pt-2">
              <dt className="text-on-surface-muted">ACCOUNT_ID</dt>
              <dd className="mt-0.5 truncate text-secondary">{activeUser?.id || "—"}</dd>
            </div>
          </dl>

          <div className="mt-4">
            <span className={`${label} text-secondary`}>&gt; permitted_activities</span>
            <ul className="mt-2 space-y-1.5 text-xs text-on-surface-muted">
              {permissions.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <UserCheck size={13} className="mt-0.5 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {feedback.text && (
            <p
              role="alert"
              className={`mt-4 rounded border p-2.5 text-xs ${
                feedback.type === "error"
                  ? "border-status-red/40 bg-status-red/10 text-status-red"
                  : "border-primary/40 bg-primary-soft text-primary"
              }`}
            >
              {feedback.text}
            </p>
          )}

          {mode === "edit" && (
            <form onSubmit={handleSaveName} className="mt-4 space-y-2 border-t border-outline pt-4">
              <label htmlFor="profile-name" className={`${label} block text-on-surface-muted`}>Display name</label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                className={fieldClass}
              />
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className={`${btn.base} ${btn.primary} flex-1 !py-2`}>
                  {busy ? "saving..." : "save"}
                </button>
                <button type="button" onClick={() => setMode("view")} className={`${btn.base} ${btn.ghost} !py-2`}>
                  cancel
                </button>
              </div>
            </form>
          )}

          {mode === "password" && (
            <form onSubmit={handleSavePassword} className="mt-4 space-y-2 border-t border-outline pt-4">
              <input
                type="password"
                required
                placeholder="Current password"
                aria-label="Current password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className={fieldClass}
              />
              <input
                type="password"
                required
                placeholder="New password (8+ chars, A-Z, 0-9)"
                aria-label="New password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className={fieldClass}
              />
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className={`${btn.base} ${btn.primary} flex-1 !py-2`}>
                  {busy ? "updating..." : "update_password"}
                </button>
                <button type="button" onClick={() => setMode("view")} className={`${btn.base} ${btn.ghost} !py-2`}>
                  cancel
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setNameInput(activeUser?.name || "");
                  setMode(mode === "edit" ? "view" : "edit");
                  setFeedback({ type: "", text: "" });
                }}
                className="flex items-center gap-1 rounded border border-outline px-2.5 py-1.5 font-display text-xs text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <Pencil size={12} /> edit_name
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "password" ? "view" : "password");
                  setFeedback({ type: "", text: "" });
                }}
                className="flex items-center gap-1 rounded border border-outline px-2.5 py-1.5 font-display text-xs text-on-surface-muted hover:border-primary hover:text-primary"
              >
                <KeyRound size={12} /> password
              </button>
            </div>
            <button
              type="button"
              onClick={logOut}
              className="flex items-center gap-1 rounded border border-status-red/40 px-2.5 py-1.5 font-display text-xs text-status-red hover:bg-status-red/10"
            >
              <LogOut size={12} /> log_out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserMenu;
