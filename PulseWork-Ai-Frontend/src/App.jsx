import { Navigate, Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import TaskForm from "./pages/TaskForm";
import Dashboard from "./pages/Dashboard";
import Employee from "./pages/Employee";
import AiTerminal from "./pages/AiTerminal";
import AdminUsers from "./pages/AdminUsers";
import { getSession } from "./data/api";
import { hasAnyRole, ROLES } from "./data/roles";

function ProtectedPage({ children, allowedRoles = null }) {
  const session = getSession();
  if (!session?.token) return <Navigate to="/login" replace />;
  if (!hasAnyRole(session.user, allowedRoles)) return <Navigate to="/dashboard" replace />;
  return children;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/tasks" element={<ProtectedPage><TaskForm /></ProtectedPage>} />
      <Route path="/dashboard" element={<ProtectedPage><Dashboard /></ProtectedPage>} />
      <Route
        path="/employees/:id?"
        element={<ProtectedPage allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}><Employee /></ProtectedPage>}
      />
      <Route path="/terminal" element={<ProtectedPage><AiTerminal /></ProtectedPage>} />
      <Route
        path="/admin/users"
        element={<ProtectedPage allowedRoles={[ROLES.ADMIN]}><AdminUsers /></ProtectedPage>}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
export default App;
