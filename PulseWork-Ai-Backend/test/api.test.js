// Tests that do NOT need a database: security, validation and error handling.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { registerSchema, userRoleSchema } from "../validators/schemas.js";
import RevokedToken from "../model/RevokedToken.js";
import hashToken from "../utils/tokenHash.js";
import bcrypt from "bcryptjs";
import User from "../model/User.js";
import Task from "../model/Task.js";
import CheckIn from "../model/CheckIn.js";
import AuditLog from "../model/AuditLog.js";
import WellnessEmployee from "../model/WellnessEmployee.js";
import WellnessActivity from "../model/WellnessActivity.js";

process.env.JWT_SECRET = "test_secret_test_secret_test_secret_123";
process.env.CORS_ORIGINS = "http://localhost:5173";
process.env.NODE_ENV = "test";

const { default: app } = await import("../app.js");

let server, base, token, managerToken, adminToken;
const revokedHashes = new Set();
before(async () => {
  RevokedToken.findOne = (filter) => ({
    select() { return this; },
    lean: async () => revokedHashes.has(filter.tokenHash) ? { _id: "revoked" } : null,
  });
  RevokedToken.updateOne = async (filter) => {
    revokedHashes.add(filter.tokenHash);
  };
  RevokedToken.deleteMany = async () => ({ deletedCount: 0 });

  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://localhost:${server.address().port}`;
  token = jwt.sign({ id: "64b000000000000000000001", role: "user", jti: "test-session-1" }, process.env.JWT_SECRET, { expiresIn: "1h" });
  managerToken = jwt.sign({ id: "64b000000000000000000002", role: "manager", jti: "test-session-2" }, process.env.JWT_SECRET, { expiresIn: "1h" });
  adminToken = jwt.sign({ id: "64b000000000000000000003", role: "admin", jti: "test-session-3" }, process.env.JWT_SECRET, { expiresIn: "1h" });
});
after(() => server.close());

const call = (path, opts = {}) => fetch(base + path, opts);
const json = (body, authToken = false) => {
  const bearer = typeof authToken === "string" ? authToken : authToken ? token : null;
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(bearer && { Authorization: `Bearer ${bearer}` }) },
    body: JSON.stringify(body),
  };
};

test("health check works", async () => {
  const res = await call("/api/health");
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, "ok");
});

test("security headers are set (helmet)", async () => {
  const res = await call("/api/health");
  assert.ok(res.headers.get("x-content-type-options"));
});

test("unknown route gives 404 JSON", async () => {
  const res = await call("/api/nothing");
  assert.equal(res.status, 404);
});

test("tasks need a token (401)", async () => {
  assert.equal((await call("/api/tasks")).status, 401);
  assert.equal((await call("/api/employees")).status, 401);
  assert.equal((await call("/api/uploads")).status, 401);
  assert.equal((await call("/api/files")).status, 401);
  assert.equal((await call("/api/document-qa/ask", json({ question: "What is in this file?" }))).status, 401);
  assert.equal((await call("/api/wellness/dashboard")).status, 401);
  assert.equal((await call("/api/terminal", json({ command: "help" }))).status, 401);
});

test("terminal help command returns structured lines", async () => {
  const res = await call("/api/terminal", json({ command: "help" }, true));
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.command, "help");
  assert.ok(Array.isArray(body.lines) && body.lines.length > 0);
});

test("terminal rejects empty commands (400)", async () => {
  const res = await call("/api/terminal", json({ command: "   " }, true));
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.ok(body.errors.command);
});

test("wellness query validates input before attempting database access for managers", async () => {
  const res = await call("/api/wellness/query", json({ question: "x" }, managerToken));
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.match(body.errors.question, /at least 3 characters/);
});

test("user role is blocked from team wellness, AI scans/queries, and task creation/deletion (403)", async () => {
  assert.equal((await call("/api/employees", { headers: { Authorization: `Bearer ${token}` } })).status, 403);
  assert.equal((await call("/api/employees/summary", { headers: { Authorization: `Bearer ${token}` } })).status, 403);
  assert.equal((await call("/api/employees/64b000000000000000000001", { headers: { Authorization: `Bearer ${token}` } })).status, 403);
  assert.equal((await call("/api/wellness/dashboard", { headers: { Authorization: `Bearer ${token}` } })).status, 403);
  assert.equal((await call("/api/wellness/employees/david-kim", { headers: { Authorization: `Bearer ${token}` } })).status, 403);
  assert.equal((await call("/api/wellness/query", json({ question: "who is at risk?" }, token))).status, 403);
  assert.equal((await call("/api/terminal", json({ command: "scan" }, token))).status, 403);
  assert.equal((await call("/api/terminal", json({ command: "who is at highest burnout risk?" }, token))).status, 403);
  assert.equal((await call("/api/tasks", json({ title: "New Task", description: "Detailed task description", assignedTo: "David Kim", priority: "High", dueDate: "2026-12-31" }, token))).status, 403);
  assert.equal((await call("/api/tasks/64b000000000000000000099", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } })).status, 403);
});

test("user role cannot edit or reassign task fields other than done (403)", async () => {
  const res = await call("/api/tasks/64b000000000000000000099", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ title: "Hijacked title" }),
  });
  assert.equal(res.status, 403);
});

test("user role can mark their own task done, and is blocked from updating another user's task", async () => {
  const originalUserFindById = User.findById;
  const originalFindOneAndUpdate = Task.findOneAndUpdate;
  const originalExists = Task.exists;

  User.findById = () => ({
    select() { return this; },
    lean: async () => ({ name: "Regular User", email: "regular@example.com" }),
  });
  Task.findOneAndUpdate = async () => ({ id: "64b000000000000000000099", title: "My task", done: true });

  try {
    const okRes = await call("/api/tasks/64b000000000000000000099", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ done: true }),
    });
    assert.equal(okRes.status, 200);
    assert.equal((await okRes.json()).task.done, true);

    Task.findOneAndUpdate = async () => null;
    Task.exists = async () => true;
    const forbiddenRes = await call("/api/tasks/64b000000000000000000088", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ done: true }),
    });
    assert.equal(forbiddenRes.status, 403);
  } finally {
    User.findById = originalUserFindById;
    Task.findOneAndUpdate = originalFindOneAndUpdate;
    Task.exists = originalExists;
  }
});

test("manager role can run terminal scan and view wellness, but cannot manage users or employee records (403)", async () => {
  assert.equal((await call("/api/admin/users", { headers: { Authorization: `Bearer ${managerToken}` } })).status, 403);
  assert.equal((await call("/api/employees", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${managerToken}` },
    body: JSON.stringify({ name: "New Employee", email: "new@example.com" }),
  })).status, 403);

  const originalFind = WellnessEmployee.find;
  const originalCreate = WellnessActivity.create;
  WellnessEmployee.find = () => ({
    sort() { return this; },
    lean: async () => [{ name: "David Kim", burnoutRisk: 82 }],
  });
  WellnessActivity.create = async () => ({});

  try {
    const scanRes = await call("/api/terminal", json({ command: "scan" }, managerToken));
    const scanBody = await scanRes.json();
    assert.equal(scanRes.status, 200);
    assert.equal(scanBody.command, "scan");
    assert.ok(scanBody.lines.some((line) => line.text === "David Kim"));
  } finally {
    WellnessEmployee.find = originalFind;
    WellnessActivity.create = originalCreate;
  }
});

test("userRoleSchema supports user, manager, and admin", () => {
  assert.equal(userRoleSchema.parse({ role: "manager" }).role, "manager");
  assert.equal(userRoleSchema.parse({ role: "admin" }).role, "admin");
  assert.throws(() => userRoleSchema.parse({ role: "superadmin" }));
});

test("admin role can list users and cannot demote the last admin to manager", async () => {
  const originalFindById = User.findById;
  const originalFind = User.find;
  const originalCountDocuments = User.countDocuments;

  User.findById = (id) => {
    if (id === "64b000000000000000000003") {
      return { select: async () => ({ id, role: "admin" }) };
    }
    return Promise.resolve({ id, role: "admin", save: async () => {} });
  };
  User.find = () => ({
    sort: async () => [{ id: "64b000000000000000000003", role: "admin" }],
  });
  User.countDocuments = async () => 1;

  try {
    const listRes = await call("/api/admin/users", { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(listRes.status, 200);
    assert.equal((await listRes.json()).users.length, 1);

    const demoteRes = await call("/api/admin/users/64b000000000000000000099/role", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ role: "manager" }),
    });
    assert.equal(demoteRes.status, 409);
  } finally {
    User.findById = originalFindById;
    User.find = originalFind;
    User.countDocuments = originalCountDocuments;
  }
});

test("user can update own display name and submit personal pulse check-ins", async () => {
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;
  const originalCheckInCreate = CheckIn.create;
  const originalCheckInFind = CheckIn.find;
  const originalActivityCreate = WellnessActivity.create;

  User.findByIdAndUpdate = async (_id, update) => ({
    id: "64b000000000000000000001",
    name: update.name,
    email: "user@example.com",
    role: "user",
  });
  CheckIn.create = async (data) => ({ id: "chk-1", ...data });
  CheckIn.find = () => ({
    sort() { return this; },
    limit: async () => [{ id: "chk-1", energy: 4, workload: "Balanced", note: "Steady sprint" }],
  });
  WellnessActivity.create = async () => ({});

  try {
    const profileRes = await call("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: "Ajay Updated" }),
    });
    assert.equal(profileRes.status, 200);
    assert.equal((await profileRes.json()).user.name, "Ajay Updated");

    const badCheckIn = await call("/api/wellness/checkins", json({ energy: 9, workload: "Balanced" }, token));
    assert.equal(badCheckIn.status, 400);

    const checkInRes = await call("/api/wellness/checkins", json({ energy: 4, workload: "Balanced", note: "Steady sprint" }, token));
    assert.equal(checkInRes.status, 201);
    assert.equal((await checkInRes.json()).checkIn.energy, 4);

    const listCheckIns = await call("/api/wellness/checkins/me", { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(listCheckIns.status, 200);
    assert.equal((await listCheckIns.json()).checkIns.length, 1);
  } finally {
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
    CheckIn.create = originalCheckInCreate;
    CheckIn.find = originalCheckInFind;
    WellnessActivity.create = originalActivityCreate;
  }
});

test("admin audit logs and user deletion enforce RBAC and safety guards", async () => {
  assert.equal((await call("/api/admin/audit", { headers: { Authorization: `Bearer ${token}` } })).status, 403);
  assert.equal((await call("/api/admin/audit", { headers: { Authorization: `Bearer ${managerToken}` } })).status, 403);
  assert.equal((await call("/api/admin/users/64b000000000000000000001", { method: "DELETE", headers: { Authorization: `Bearer ${managerToken}` } })).status, 403);

  const originalFindById = User.findById;
  const originalAuditFind = AuditLog.find;

  User.findById = (id) => {
    if (id === "64b000000000000000000003") {
      return { select: async () => ({ id, role: "admin" }) };
    }
    return Promise.resolve({
      id,
      email: "member@example.com",
      role: "user",
      deleteOne: async () => {},
    });
  };
  AuditLog.find = () => ({
    sort() { return this; },
    limit() { return this; },
    populate() { return this; },
    lean: async () => [{ _id: "aud-1", action: "ROLE_UPDATED", target: "member@example.com", details: "user -> manager", actorRole: "admin", actorId: { name: "Admin" }, createdAt: new Date() }],
  });

  try {
    const selfDelete = await call("/api/admin/users/64b000000000000000000003", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(selfDelete.status, 409);

    const deleteRes = await call("/api/admin/users/64b000000000000000000099", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(deleteRes.status, 200);

    const auditRes = await call("/api/admin/audit", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(auditRes.status, 200);
    assert.equal((await auditRes.json()).logs[0].action, "ROLE_UPDATED");
  } finally {
    User.findById = originalFindById;
    AuditLog.find = originalAuditFind;
  }
});

test("a fake token is rejected (401)", async () => {
  const res = await call("/api/tasks", { headers: { Authorization: "Bearer abc.def.ghi" } });
  assert.equal(res.status, 401);
});

test("a token without a valid role is rejected (401)", async () => {
  const rolelessToken = jwt.sign({ id: "64b000000000000000000001" }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const res = await call("/api/tasks", { headers: { Authorization: `Bearer ${rolelessToken}` } });
  assert.equal(res.status, 401);
});

test("public registration cannot assign the admin role", () => {
  const input = {
    name: "Regular User",
    email: "regular@example.com",
    password: "StrongPass123",
    role: "admin",
  };
  assert.equal(registerSchema.parse(input).role, undefined);
});

test("public registration cannot choose a tenant", () => {
  const parsed = registerSchema.parse({
    name: "Regular User",
    email: "regular@example.com",
    password: "StrongPass123",
    tenantId: "another-company",
  });
  assert.equal(parsed.tenantId, undefined);
});

test("admin can assign a tenant to an account", async () => {
  const originalFindById = User.findById;
  const user = {
    id: "64b000000000000000000099",
    email: "member@example.com",
    tenantId: "private-tenant",
    async save() {},
  };
  User.findById = (id) => {
    if (id === "64b000000000000000000003") {
      return { select: async () => ({ role: "admin" }) };
    }
    return Promise.resolve(user);
  };

  try {
    const res = await call("/api/admin/users/64b000000000000000000099/tenant", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ tenantId: "Shared-Team" }),
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.user.tenantId, "shared-team");
  } finally {
    User.findById = originalFindById;
  }
});

test("a user token cannot access admin user management (403)", async () => {
  const res = await call("/api/admin/users", { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 403);
});

test("a user token cannot create employees (403)", async () => {
  const res = await call("/api/employees", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ name: "New Employee", email: "new@example.com" }),
  });
  assert.equal(res.status, 403);
});

test("successful login returns a valid token with a unique jti", async () => {
  const originalFindOne = User.findOne;
  const passwordHash = await bcrypt.hash("StrongPass123", 4);
  User.findOne = () => ({
    select: async () => ({
      id: "64b000000000000000000001",
      role: "user",
      password: passwordHash,
      name: "Test User",
      email: "test@example.com",
    }),
  });

  try {
    const res = await call("/api/auth/login", json({ email: "test@example.com", password: "StrongPass123" }));
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.ok(body.token);
    const payload = jwt.verify(body.token, process.env.JWT_SECRET);
    assert.ok(payload.jti);
  } finally {
    User.findOne = originalFindOne;
  }
});

test("logout revokes only the current token and old token reuse is rejected", async () => {
  const sessionToken = jwt.sign(
    { id: "64b000000000000000000010", role: "user", jti: "independent-session-a" },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  const otherToken = jwt.sign(
    { id: "64b000000000000000000011", role: "user", jti: "independent-session-b" },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  const logoutRes = await call("/api/auth/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${sessionToken}` },
  });
  assert.equal(logoutRes.status, 200);
  assert.equal((await logoutRes.json()).message, "Logged out successfully");

  assert.equal((await call("/api/auth/me", { headers: { Authorization: `Bearer ${sessionToken}` } })).status, 401);
  assert.equal((await call("/api/tasks", { headers: { Authorization: `Bearer ${sessionToken}` } })).status, 401);
  assert.equal((await call("/api/admin/users", { headers: { Authorization: `Bearer ${sessionToken}` } })).status, 401);

  const repeatLogout = await call("/api/auth/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${sessionToken}` },
  });
  assert.equal(repeatLogout.status, 200);

  assert.equal(revokedHashes.has(hashToken(otherToken)), false);
});

test("expired and malformed tokens are rejected", async () => {
  const expired = jwt.sign(
    { id: "64b000000000000000000001", role: "user", jti: "expired-session" },
    process.env.JWT_SECRET,
    { expiresIn: -1 }
  );
  assert.equal((await call("/api/auth/me", { headers: { Authorization: `Bearer ${expired}` } })).status, 401);
  assert.equal((await call("/api/auth/me", { headers: { Authorization: "Bearer malformed.token" } })).status, 401);
});

test("authentication database failures fail closed", async () => {
  process.env.NODE_ENV = "production";
  const res = await call("/api/tasks", { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 503);
  process.env.NODE_ENV = "test";
});

test("register rejects a weak password and bad email (400)", async () => {
  const res = await call("/api/auth/register", json({ name: "Hari", email: "abc", password: "weak" }));
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.ok(body.errors.email);
  assert.ok(body.errors.password);
});

test("login rejects bad input (400)", async () => {
  const res = await call("/api/auth/login", json({ email: "nope", password: "1" }));
  assert.equal(res.status, 400);
});

test("create task rejects bad data (400) when logged in as manager", async () => {
  const res = await call("/api/tasks", json({ title: "ab", description: "short", assignedTo: "", dueDate: "tomorrow" }, managerToken));
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.ok(body.errors.title && body.errors.description && body.errors.dueDate);
});

test("broken JSON gives 400, not a crash", async () => {
  const res = await call("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad" });
  assert.equal(res.status, 400);
});

test("upload without a file gives 400", async () => {
  const res = await call("/api/uploads", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: new FormData() });
  assert.equal(res.status, 400);
});

test("document upload without a file returns 400 before tenant lookup", async () => {
  const res = await call("/api/files/upload", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 400);
});

test("document Q&A validates questions before tenant lookup", async () => {
  const res = await call("/api/document-qa/ask", json({ question: "x" }, token));
  assert.equal(res.status, 400);
});

test("upload of a disallowed file type gives 400", async () => {
  const form = new FormData();
  form.append("file", new Blob(["echo hi"], { type: "application/x-sh" }), "evil.sh");
  const res = await call("/api/uploads", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  assert.equal(res.status, 400);
});

test("CORS: unknown website is blocked (403)", async () => {
  const res = await call("/api/health", { headers: { Origin: "http://evil.example" } });
  assert.equal(res.status, 403);
});

test("CORS accepts the loopback IP alias for the configured frontend (200)", async () => {
  const res = await call("/api/health", { headers: { Origin: "http://127.0.0.1:5173" } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173");
});
