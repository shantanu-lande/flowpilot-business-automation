
import { NavLink, Outlet, Link, Navigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Bot,
  Workflow,
  BarChart3,
  Settings,
  LogOut,
} from "lucide-react";
import { clearAdminToken, getAdminToken } from "../services/adminAuth";

function AdminLayout() {
  if (!getAdminToken()) {
    return <Navigate to="/admin/login" replace />;
  }

  const navigation = [
    { name: "Overview", path: "/admin", icon: LayoutDashboard, end: true },
    { name: "Leads", path: "/admin/leads", icon: Users },
    { name: "AI Assistant", path: "/admin/assistant", icon: Bot },
    { name: "Automations", path: "/admin/automations", icon: Workflow },
    { name: "Analytics", path: "/admin/analytics", icon: BarChart3 },
  ];

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link to="/" className="admin-brand">
          <span className="logo-icon">F</span>
          <span>FlowPilot</span>
        </Link>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="sidebar-navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
              >
                <Icon size={18} />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <NavLink to="/admin/settings" className="sidebar-link">
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>

          <Link
            to="/admin/login"
            className="sidebar-link"
            onClick={clearAdminToken}
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </Link>

          <div className="sidebar-profile">
            <div className="profile-avatar">A</div>
            <div>
              <strong>Administrator</strong>
              <small>FlowPilot Workspace</small>
            </div>
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-header">
          <div>
            <span className="header-subtitle">WORKSPACE</span>
            <strong>Business Management</strong>
          </div>

          <div className="header-right">
            <span className="system-status">
              <span></span> System online
            </span>
            <div className="header-avatar">A</div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
