export const ROLES = Object.freeze({
  USER: "user",
  MANAGER: "manager",
  ADMIN: "admin",
});

export const ROLE_OPTIONS = [
  { value: ROLES.USER, label: "User" },
  { value: ROLES.MANAGER, label: "Manager" },
  { value: ROLES.ADMIN, label: "Admin" },
];

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.USER]: [
    "View and complete assigned tasks",
    "Submit daily wellbeing pulse check-ins",
    "Upload and manage personal files",
    "Run help commands in terminal shell",
  ],
  [ROLES.MANAGER]: [
    "View team wellness telemetry & profiles",
    "Run AI burnout scans and telemetry queries",
    "Create, assign, edit, and delete team tasks",
    "Manage team files and submit check-ins",
  ],
  [ROLES.ADMIN]: [
    "Manage user accounts, roles, and deletions",
    "Create, edit, and delete employee profiles",
    "View governance audit logs",
    "Full wellness, AI terminal, task, and file access",
  ],
});

export const isAdmin = (user) => user?.role === ROLES.ADMIN;

export const isManagerOrAdmin = (user) =>
  user?.role === ROLES.ADMIN || user?.role === ROLES.MANAGER;

export const hasAnyRole = (user, allowedRoles) =>
  !allowedRoles || allowedRoles.includes(user?.role);

export const roleLabel = (role) => {
  if (role === ROLES.ADMIN) return "Admin";
  if (role === ROLES.MANAGER) return "Manager";
  return "User";
};
