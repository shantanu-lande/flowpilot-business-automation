
import { Link } from "react-router-dom";
import "../App.css";
import LeadEnquiryForm from "../components/LeadEnquiryForm";

function Home() {
  return (
    <div className="app">
      <main>
        {/* Hero Section */}
        <section className="hero">
          <div className="hero-content">
            <div className="eyebrow">
              <span className="status-dot"></span>
              INTELLIGENT BUSINESS AUTOMATION
            </div>

            <h1>
              Make your business
              <br />
              work <span>smarter.</span>
            </h1>

            <p className="hero-description">
              Bring conversations, customer enquiries and business
              workflows together with one intelligent automation platform.
            </p>

            <div className="hero-actions">
              <a href="#contact" className="primary-button">
                Explore FlowPilot <span>→</span>
              </a>

              <a href="#features" className="secondary-button">
                Discover features
              </a>
            </div>

            <div className="hero-note">
              <span>✦</span> Intelligent Conversations. Automated Workflows.
            </div>
          </div>

          {/* Dashboard Preview */}
          <div className="hero-visual">
            <div className="visual-glow"></div>

            <div className="dashboard-card">
              <div className="dashboard-top">
                <div>
                  <span className="small-label">FLOWPILOT OVERVIEW</span>
                  <h3>Business workspace</h3>
                </div>

                <span className="live-badge">PUBLIC SERVICES</span>
              </div>

              <div className="metric-grid">
                <div className="metric">
                  <span>Customer enquiries</span>
                  <strong>Capture</strong>
                  <small>Submit a service request</small>
                </div>

                <div className="metric">
                  <span>Business processes</span>
                  <strong>Automate</strong>
                  <small>Build and run workflows</small>
                </div>
              </div>

              <div className="activity-heading">
                <strong>Explore services</strong>
                <span>Get started</span>
              </div>

              <div className="activity">
                <span className="activity-icon purple">✦</span>

                <div>
                  <strong>AI Assistant</strong>
                  <small>Chat with the business assistant</small>
                </div>

                <Link className="activity-time" to="/assistant">
                  Explore →
                </Link>
              </div>

              <div className="activity">
                <span className="activity-icon blue">↗</span>

                <div>
                  <strong>Lead Management</strong>
                  <small>Submit a customer enquiry</small>
                </div>

                <Link className="activity-time" to="/leads">
                  Explore →
                </Link>
              </div>

              <div className="activity">
                <span className="activity-icon green">✓</span>

                <div>
                  <strong>Workflow Automation</strong>
                  <small>Create and execute a workflow</small>
                </div>

                <Link className="activity-time" to="/automation">
                  Explore →
                </Link>
              </div>
            </div>

            <div className="floating-tag">
              <span>✦</span> Powered by AI
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="features-section" id="features">
          <div className="section-heading">
            <span className="section-label">
              ONE PLATFORM. MORE POSSIBILITIES.
            </span>

            <h2>Everything your business needs.</h2>

            <p>
              Simplify customer interactions and automate everyday work.
            </p>
          </div>

          <div className="feature-grid">
            <article className="feature-card">
              <div className="feature-icon purple">✦</div>

              <span className="feature-number">01 / AI</span>

              <h3>AI Business Assistant</h3>

              <p>
                Get practical help with customer conversations, lead
                management, and workflow planning.
              </p>

              <Link to="/assistant">Explore assistant →</Link>
            </article>

            <article className="feature-card">
              <div className="feature-icon blue">↗</div>

              <span className="feature-number">02 / CRM</span>

              <h3>Lead Management</h3>

              <p>
                Capture customer enquiries and organize potential
                opportunities in one workspace.
              </p>

              <Link to="/leads">Explore leads →</Link>
            </article>

            <article className="feature-card">
              <div className="feature-icon green">⚡</div>

              <span className="feature-number">03 / FLOW</span>

              <h3>Workflow Automation</h3>

              <p>
                Create manual workflows that save follow-up tasks and
                activity records.
              </p>

              <Link to="/automation">Explore automation →</Link>
            </article>
          </div>
        </section>

        {/* About Section */}
        <section className="contact-section" id="about">
          <div className="contact-info">
            <span className="section-label">LET'S GET STARTED</span>

            <h2>Let's make work flow.</h2>

            <p>
              Have a question or want to explore our platform?
              Send us an enquiry and our team will get in touch.
            </p>

            <div className="contact-points">
              <div>✦ Intelligent customer conversations</div>
              <div>✦ Organized business enquiries</div>
              <div>✦ Automated business workflows</div>
            </div>
          </div>

          <LeadEnquiryForm id="contact" />
        </section>
      </main>
    </div>
  );
}

export default Home;
