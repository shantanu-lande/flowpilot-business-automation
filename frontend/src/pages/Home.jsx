
import { useState } from "react";
import "../App.css";

const API_BASE_URL = import.meta.env.DEV
  ? "/api"
  : "https://so7bgsbr3zlfec2yhunayxjlsm0cstyo.lambda-url.ap-south-1.on.aws";

function App() {
  const initialForm = {
    name: "",
    email: "",
    phone: "",
    service: "",
    message: "",
  };

  const [form, setForm] = useState(initialForm);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          course: form.service,
          message: form.message,
        }),
      });
      const data = await response.json();

      if (!response.ok || data.success !== true || !data.lead_id) {
        throw new Error(
          data.error || `Enquiry submission failed (${response.status}).`
        );
      }

      setSubmitted(true);
    } catch (error) {
      console.error("Could not submit enquiry:", error);
      setSubmitError(error.message || "Unable to submit your enquiry.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleReset() {
    setForm(initialForm);
    setSubmitted(false);
    setSubmitError("");
  }

  return (
    <div className="app">
      {/* Navigation */}
      <nav className="navbar">
        <a href="#" className="logo">
          <span className="logo-icon">F</span>
          FlowPilot
        </a>

        <div className="nav-links">
          <a href="#features">Features</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </div>

        <a href="#contact" className="nav-button">
          Get Started <span>↗</span>
        </a>
      </nav>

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

                <span className="live-badge">● LIVE</span>
              </div>

              <div className="metric-grid">
                <div className="metric">
                  <span>New enquiries</span>
                  <strong>128</strong>
                  <small>Customer leads</small>
                </div>

                <div className="metric">
                  <span>Workflows</span>
                  <strong>12</strong>
                  <small>Automation flows</small>
                </div>
              </div>

              <div className="activity-heading">
                <strong>Recent activity</strong>
                <span>Today</span>
              </div>

              <div className="activity">
                <span className="activity-icon purple">✦</span>

                <div>
                  <strong>AI Assistant</strong>
                  <small>Customer question answered</small>
                </div>

                <span className="activity-time">Just now</span>
              </div>

              <div className="activity">
                <span className="activity-icon blue">↗</span>

                <div>
                  <strong>New lead received</strong>
                  <small>Enquiry added successfully</small>
                </div>

                <span className="activity-time">2 min</span>
              </div>

              <div className="activity">
                <span className="activity-icon green">✓</span>

                <div>
                  <strong>Email automation</strong>
                  <small>Notification workflow</small>
                </div>

                <span className="activity-time">5 min</span>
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
                Answer customer questions with an intelligent assistant
                powered by your business knowledge.
              </p>

              <a href="#contact">Explore assistant →</a>
            </article>

            <article className="feature-card">
              <div className="feature-icon blue">↗</div>

              <span className="feature-number">02 / CRM</span>

              <h3>Lead Management</h3>

              <p>
                Capture customer enquiries and organize potential
                opportunities in one workspace.
              </p>

              <a href="#contact">Explore leads →</a>
            </article>

            <article className="feature-card">
              <div className="feature-icon green">⚡</div>

              <span className="feature-number">03 / FLOW</span>

              <h3>Workflow Automation</h3>

              <p>
                Reduce repetitive work with automated email notifications
                and business processes.
              </p>

              <a href="#contact">Explore automation →</a>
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

          {/* Lead Enquiry Form */}
          <div className="contact-form" id="contact">
            <h3>Send an enquiry</h3>

            <p>Tell us a little about what you need.</p>

            {submitted ? (
              <div className="success-message">
                <span>✓</span>

                <h3>Thank you, {form.name}!</h3>

                <p>
                  Your enquiry has been stored successfully.
                </p>

                <button
                  type="button"
                  className="primary-button"
                  onClick={handleReset}
                >
                  Submit another enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                {submitError && (
                  <p className="lead-form-error" role="alert">
                    {submitError}
                  </p>
                )}

                <label htmlFor="name">Full name</label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Your full name"
                  maxLength={100}
                  autoComplete="name"
                  required
                />

                <label htmlFor="email">Email address</label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  maxLength={254}
                  autoComplete="email"
                  required
                />

                <label htmlFor="phone">Phone number</label>

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="Your phone number"
                  maxLength={20}
                  autoComplete="tel"
                  required
                />

                <label htmlFor="service">
                  What are you interested in?
                </label>

                <select
                  id="service"
                  name="service"
                  value={form.service}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select a service</option>
                  <option value="AI Assistant">AI Assistant</option>
                  <option value="Lead Management">Lead Management</option>
                  <option value="Workflow Automation">
                    Workflow Automation
                  </option>
                  <option value="Other">Other</option>
                </select>

                <label htmlFor="message">Your message</label>

                <textarea
                  id="message"
                  name="message"
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Tell us about your requirements..."
                  rows={4}
                  maxLength={1000}
                />

                <button
                  type="submit"
                  className="primary-button submit-button"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Submitting..." : "Submit enquiry →"}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer>
        <a href="#" className="logo">
          <span className="logo-icon">F</span>
          FlowPilot
        </a>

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

export default App;
