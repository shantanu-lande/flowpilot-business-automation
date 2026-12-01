
import { useState } from "react";
import { Link } from "react-router-dom";
import { LockKeyhole, Mail } from "lucide-react";

function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    alert("Admin authentication will be connected to the backend next.");
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <Link to="/" className="admin-brand login-brand">
          <span className="logo-icon">F</span>
          <span>FlowPilot</span>
        </Link>

        <div className="login-heading">
          <span className="section-label">ADMINISTRATION</span>
          <h1>Welcome back</h1>
          <p>Sign in to access your business workspace.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="admin-email">Email address</label>
          <div className="login-input">
            <Mail size={18} />
            <input
              id="admin-email"
              type="email"
              placeholder="admin@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <label htmlFor="admin-password">Password</label>
          <div className="login-input">
            <LockKeyhole size={18} />
            <input
              id="admin-password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          <button className="login-button" type="submit">
            Sign in to workspace →
          </button>
        </form>

        <p className="login-footer">
          <Link to="/">← Back to FlowPilot website</Link>
        </p>
      </div>
    </div>
  );
}

export default AdminLogin;
