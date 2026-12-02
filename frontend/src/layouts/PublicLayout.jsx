import { Link, Outlet } from "react-router-dom";

function PublicLayout() {
  return (
    <div className="public-layout">
      <nav className="navbar public-navbar" aria-label="Public navigation">
        <Link to="/" className="logo">
          <span className="logo-icon">F</span>
          FlowPilot
        </Link>

        <div className="nav-links public-nav-links">
          <Link to="/">Home</Link>
          <Link to="/assistant">AI Assistant</Link>
          <Link to="/leads">Lead Management</Link>
          <Link to="/automation">Workflow Automation</Link>
          <Link to="/#contact">Contact</Link>
        </div>

        <Link to="/admin/login" className="nav-button public-admin-link">
          Admin Login
        </Link>
      </nav>

      <Outlet />

      <footer>
        <Link to="/" className="logo">
          <span className="logo-icon">F</span>
          FlowPilot
        </Link>
        <p>Intelligent Conversations. Automated Workflows.</p>
        <div className="footer-legal">
          <span>© 2026 FlowPilot. All rights reserved.</span>
          <small className="footer-attribution">
            Designed &amp; Developed by Shantanu Lande
          </small>
        </div>
      </footer>
    </div>
  );
}

export default PublicLayout;