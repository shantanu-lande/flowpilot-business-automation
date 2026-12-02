
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LockKeyhole } from "lucide-react";
import { clearAdminToken, setAdminToken } from "../services/adminAuth";

const API_BASE_URL = import.meta.env.DEV
  ? "/api"
  : "https://so7bgsbr3zlfec2yhunayxjlsm0cstyo.lambda-url.ap-south-1.on.aws";

function AdminLogin() {
  const [token, setToken] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    clearAdminToken();

    try {
      const response = await fetch(`${API_BASE_URL}/leads`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (
        !response.ok ||
        data.success !== true ||
        !Array.isArray(data.leads)
      ) {
        throw new Error(
          data.error || `Sign-in failed with status ${response.status}.`
        );
      }

      setAdminToken(token);
      navigate("/admin", { replace: true });
    } catch (requestError) {
      console.error("Admin sign-in failed:", requestError);
      setError(requestError.message || "Unable to verify the admin token.");
    } finally {
      setIsSubmitting(false);
    }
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
          <p>Enter your admin access token to open the workspace.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="admin-token">Admin API token</label>
          <div className="login-input">
            <LockKeyhole size={18} />
            <input
              id="admin-token"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your admin API token"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              required
            />
          </div>

          {error && <p className="login-error" role="alert">{error}</p>}

          <button className="login-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Verifying token..." : "Sign in to workspace →"}
          </button>
        </form>

        <p className="login-security-note">
          Assessment-demo access control. Your token is kept in this browser
          session only.
        </p>

        <p className="login-footer">
          <Link to="/">← Back to FlowPilot website</Link>
        </p>
      </div>
    </div>
  );
}

export default AdminLogin;
