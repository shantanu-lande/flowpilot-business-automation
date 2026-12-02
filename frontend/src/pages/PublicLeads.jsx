import LeadEnquiryForm from "../components/LeadEnquiryForm";

function PublicLeads() {
  return (
    <main className="public-service-main">
      <section className="contact-section public-leads-section">
        <div className="contact-info">
          <span className="section-label">LEAD MANAGEMENT</span>
          <h1>Tell us what your business needs.</h1>
          <p>
            Send a service enquiry to the FlowPilot team. Your contact details
            are submitted securely to our lead intake service.
          </p>
          <div className="contact-points">
            <div>✦ AI assistant setup and customer conversations</div>
            <div>✦ Lead capture and follow-up</div>
            <div>✦ Workflow automation planning</div>
          </div>
        </div>

        <LeadEnquiryForm id="public-lead-form" />
      </section>
    </main>
  );
}

export default PublicLeads;
