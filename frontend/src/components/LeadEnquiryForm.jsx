import { useState } from "react";
import { apiUrl } from "../services/api";

const initialForm = {
  name: "",
  email: "",
  phone: "",
  service: "",
  message: "",
};

function LeadEnquiryForm({ id }) {
  const [form, setForm] = useState(initialForm);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previousForm) => ({ ...previousForm, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(apiUrl("/leads"), {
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
    <div className="contact-form" id={id}>
      <h3>Send an enquiry</h3>
      <p>Tell us a little about what you need.</p>

      {submitted ? (
        <div className="success-message">
          <span>✓</span>
          <h3>Thank you, {form.name}!</h3>
          <p>Your enquiry has been stored successfully.</p>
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

          <label htmlFor="lead-name">Full name</label>
          <input
            id="lead-name"
            name="name"
            type="text"
            value={form.name}
            onChange={handleChange}
            placeholder="Your full name"
            maxLength={100}
            autoComplete="name"
            required
          />

          <label htmlFor="lead-email">Email address</label>
          <input
            id="lead-email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            maxLength={254}
            autoComplete="email"
            required
          />

          <label htmlFor="lead-phone">Phone number</label>
          <input
            id="lead-phone"
            name="phone"
            type="tel"
            value={form.phone}
            onChange={handleChange}
            placeholder="Your phone number"
            maxLength={20}
            autoComplete="tel"
          />

          <label htmlFor="lead-service">What are you interested in?</label>
          <select
            id="lead-service"
            name="service"
            value={form.service}
            onChange={handleChange}
            required
          >
            <option value="">Select a service</option>
            <option value="AI Assistant">AI Assistant</option>
            <option value="Lead Management">Lead Management</option>
            <option value="Workflow Automation">Workflow Automation</option>
            <option value="Other">Other</option>
          </select>

          <label htmlFor="lead-message">Your message</label>
          <textarea
            id="lead-message"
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
  );
}

export default LeadEnquiryForm;
