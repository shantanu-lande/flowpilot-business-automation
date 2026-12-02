
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Users,
  UserPlus,
  Mail,
  Phone,
  X,
  Clock,
  Filter,
  ChevronDown,
  Activity,
} from "lucide-react";
import { getAdminToken } from "../services/adminAuth";

const API_BASE_URL = import.meta.env.DEV
  ? "/api"
  : "https://so7bgsbr3zlfec2yhunayxjlsm0cstyo.lambda-url.ap-south-1.on.aws";

const ACTIVITY_STORAGE_KEY = "flowpilot_lead_activities";

function mapApiLead(lead) {
  return {
    id: lead.lead_id,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    service: lead.course,
    status: lead.status,
    date: new Date(lead.created_at).toLocaleDateString(),
    message: lead.message,
  };
}

function readStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (error) {
    console.error(`Could not read ${key}:`, error);
    return fallback;
  }
}

function Leads() {
  const [leads, setLeads] = useState([]);
  const [activities, setActivities] = useState(() =>
    readStorage(ACTIVITY_STORAGE_KEY, [])
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [requestAttempt, setRequestAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedLead, setSelectedLead] = useState(null);
  const [updatingLeadIds, setUpdatingLeadIds] = useState(() => new Set());
  const [statusUpdateError, setStatusUpdateError] = useState(null);
  const pendingStatusUpdates = useRef(new Set());

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function loadLeads() {
      setLoading(true);
      setLoadError("");

      try {
        const response = await fetch(`${API_BASE_URL}/leads`, {
          headers: { Authorization: `Bearer ${getAdminToken()}` },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}.`);
        }

        const data = await response.json();

        if (data.success !== true || !Array.isArray(data.leads)) {
          throw new Error("The leads API returned an invalid response.");
        }

        if (isActive) {
          setLeads(data.leads.map(mapApiLead));
        }
      } catch (error) {
        if (isActive && error.name !== "AbortError") {
          console.error("Could not load leads:", error);
          setLoadError(`Could not load leads. ${error.message}`);
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    }

    loadLeads();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [requestAttempt]);

  useEffect(() => {
    localStorage.setItem(
      ACTIVITY_STORAGE_KEY,
      JSON.stringify(activities)
    );
  }, [activities]);

  // Search and filter leads.
  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const searchTerm = search.toLowerCase();

      const searchMatch =
        lead.name.toLowerCase().includes(searchTerm) ||
        lead.email.toLowerCase().includes(searchTerm) ||
        lead.id.toLowerCase().includes(searchTerm);

      const statusMatch =
        statusFilter === "ALL" || lead.status === statusFilter;

      return searchMatch && statusMatch;
    });
  }, [leads, search, statusFilter]);

  // Calculate dashboard statistics.
  const counts = {
    total: leads.length,
    new: leads.filter((lead) => lead.status === "NEW").length,
    contacted: leads.filter((lead) => lead.status === "CONTACTED").length,
    converted: leads.filter((lead) => lead.status === "CONVERTED").length,
  };

  // Persist status changes before updating the dashboard or activity history.
  async function updateStatus(id, newStatus) {
    const currentLead = leads.find((lead) => lead.id === id);

    if (
      !currentLead ||
      currentLead.status === newStatus ||
      pendingStatusUpdates.current.has(id)
    ) {
      return;
    }

    pendingStatusUpdates.current.add(id);
    setUpdatingLeadIds((previousIds) => new Set(previousIds).add(id));
    setStatusUpdateError(null);

    try {
      const response = await fetch(
        `${API_BASE_URL}/leads/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getAdminToken()}`,
          },
          body: JSON.stringify({ status: newStatus }),
        }
      );
      const responseText = await response.text();
      let data = null;

      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          if (response.ok) {
            throw new Error("The API returned an invalid response.");
          }
        }
      }

      if (!response.ok || data?.success === false) {
        throw new Error(
          data?.error ||
            data?.message ||
            `Status update failed with status ${response.status}.`
        );
      }

      const updatedLead = data?.lead || data?.updated_lead || data;

      if (
        !updatedLead ||
        updatedLead.lead_id !== id ||
        updatedLead.status !== newStatus
      ) {
        throw new Error("The API did not confirm the requested status.");
      }

      setLeads((previousLeads) =>
        previousLeads.map((lead) =>
          lead.id === id ? { ...lead, status: updatedLead.status } : lead
        )
      );

      const newActivity = {
        id: `${id}-${Date.now()}`,
        leadId: id,
        leadName: currentLead.name,
        oldStatus: currentLead.status,
        newStatus: updatedLead.status,
        description: `Status changed from ${currentLead.status} to ${updatedLead.status}`,
        timestamp: new Date().toISOString(),
      };

      setActivities((previousActivities) => [
        newActivity,
        ...previousActivities,
      ]);

      setSelectedLead((previous) =>
        previous && previous.id === id
          ? { ...previous, status: updatedLead.status }
          : previous
      );
    } catch (error) {
      console.error(`Could not update lead ${id}:`, error);
      setStatusUpdateError({
        leadId: id,
        message: `Could not update status. ${error.message}`,
      });
    } finally {
      pendingStatusUpdates.current.delete(id);
      setUpdatingLeadIds((previousIds) => {
        const nextIds = new Set(previousIds);
        nextIds.delete(id);
        return nextIds;
      });
    }
  }

  // Get history for the currently selected lead.
  const selectedLeadActivities = selectedLead
    ? activities.filter(
        (activity) => activity.leadId === selectedLead.id
      )
    : [];

  return (
    <div className="leads-page">
      {/* Page heading */}
      <div className="page-heading">
        <div>
          <span className="section-label">CUSTOMER RELATIONSHIP</span>
          <h1>Lead Management</h1>
          <p>
            Manage customer enquiries and track business opportunities.
          </p>
        </div>

        <div className="leads-total">
          <Users size={17} />
          {counts.total} total leads
        </div>
      </div>

      {/* Summary cards */}
      <div className="lead-summary-grid">
        <div className="lead-summary-card">
          <span>Total Leads</span>
          <h2>{counts.total}</h2>
          <Users size={20} />
        </div>

        <div className="lead-summary-card">
          <span>New Leads</span>
          <h2>{counts.new}</h2>
          <UserPlus size={20} />
        </div>

        <div className="lead-summary-card">
          <span>Contacted</span>
          <h2>{counts.contacted}</h2>
          <Phone size={20} />
        </div>

        <div className="lead-summary-card">
          <span>Converted</span>
          <h2>{counts.converted}</h2>
          <Mail size={20} />
        </div>
      </div>

      {/* Leads table */}
      <section className="leads-table-panel">
        <div className="leads-toolbar">
          <div>
            <h3>All enquiries</h3>
            <p>Review and manage your customer leads.</p>
          </div>

          <div className="leads-controls">
            <div className="leads-search">
              <Search size={17} />

              <input
                type="text"
                placeholder="Search name, email or ID..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <div className="leads-filter">
              <Filter size={16} />

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="ALL">All statuses</option>
                <option value="NEW">New</option>
                <option value="CONTACTED">Contacted</option>
                <option value="CONVERTED">Converted</option>
              </select>

              <ChevronDown size={14} />
            </div>
          </div>
        </div>

        <div className="leads-table-scroll">
          <table className="leads-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Service</th>
                <th>Date received</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {!loading && !loadError && filteredLeads.map((lead) => (
                <tr key={lead.id}>
                  <td>
                    <div className="lead-customer">
                      <div className="lead-avatar">
                        {lead.name.charAt(0)}
                      </div>

                      <div>
                        <strong>{lead.name}</strong>
                        <small>{lead.email}</small>
                      </div>
                    </div>
                  </td>

                  <td>{lead.service}</td>
                  <td>{lead.date}</td>

                  <td>
                    <span
                      className={`lead-status ${lead.status.toLowerCase()}`}
                    >
                      {lead.status}
                    </span>
                  </td>

                  <td>
                    <button
                      className="lead-view-button"
                      onClick={() => setSelectedLead(lead)}
                    >
                      View details
                    </button>
                  </td>
                </tr>
              ))}

              {loading && (
                <tr>
                  <td colSpan="5">
                    <div className="leads-empty">
                      <strong>Loading leads...</strong>
                    </div>
                  </td>
                </tr>
              )}

              {!loading && loadError && (
                <tr>
                  <td colSpan="5">
                    <div className="leads-empty" role="alert">
                      <strong>Unable to load leads</strong>
                      <span>{loadError}</span>
                      <button
                        className="leads-retry-button"
                        onClick={() =>
                          setRequestAttempt((attempt) => attempt + 1)
                        }
                      >
                        Try again
                      </button>
                    </div>
                  </td>
                </tr>
              )}

              {!loading && !loadError && filteredLeads.length === 0 && (
                <tr>
                  <td colSpan="5">
                    <div className="leads-empty">
                      <Search size={24} />
                      <strong>
                        {leads.length === 0 ? "No leads yet" : "No leads found"}
                      </strong>
                      <span>
                        {leads.length === 0
                          ? "New customer enquiries will appear here."
                          : "Try another search or status filter."}
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="leads-table-footer">
          Showing {filteredLeads.length} of {leads.length} leads
        </div>
      </section>

      {/* Lead details drawer */}
      {selectedLead && (
        <div
          className="lead-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedLead(null);
            }
          }}
        >
          <aside className="lead-details-panel">
            <div className="lead-details-heading">
              <div>
                <span className="section-label">LEAD DETAILS</span>
                <h2>Customer enquiry</h2>
              </div>

              <button
                className="lead-close-button"
                onClick={() => setSelectedLead(null)}
                aria-label="Close details"
              >
                <X size={20} />
              </button>
            </div>

            {/* Customer profile */}
            <div className="lead-detail-profile">
              <div className="lead-detail-avatar">
                {selectedLead.name.charAt(0)}
              </div>

              <h3>{selectedLead.name}</h3>
              <span>{selectedLead.id}</span>
            </div>

            {/* Contact information */}
            <div className="lead-detail-section">
              <h4>Contact information</h4>

              <p>
                <Mail size={16} />
                {selectedLead.email}
              </p>

              <p>
                <Phone size={16} />
                {selectedLead.phone}
              </p>
            </div>

            {/* Enquiry information */}
            <div className="lead-detail-section">
              <h4>Enquiry information</h4>

              <p>
                <Users size={16} />
                {selectedLead.service}
              </p>

              <p>
                <Clock size={16} />
                {selectedLead.date}
              </p>
            </div>

            {/* Customer message */}
            <div className="lead-detail-section">
              <h4>Customer message</h4>

              <div className="lead-message">
                {selectedLead.message}
              </div>
            </div>

            {/* Update status */}
            <div className="lead-detail-section">
              <h4>Update lead status</h4>

              <select
                className="lead-status-select"
                value={selectedLead.status}
                disabled={updatingLeadIds.has(selectedLead.id)}
                onChange={(event) =>
                  updateStatus(selectedLead.id, event.target.value)
                }
              >
                <option value="NEW">New</option>
                <option value="CONTACTED">Contacted</option>
                <option value="CONVERTED">Converted</option>
              </select>

              {updatingLeadIds.has(selectedLead.id) && (
                <p className="lead-status-saving" role="status">
                  Saving status...
                </p>
              )}

              {statusUpdateError?.leadId === selectedLead.id && (
                <p className="lead-status-error" role="alert">
                  {statusUpdateError.message}
                </p>
              )}
            </div>

            {/* Activity history */}
            <div className="lead-detail-section">
              <h4>
                <Activity
                  size={15}
                  style={{
                    display: "inline",
                    verticalAlign: "middle",
                    marginRight: "7px",
                  }}
                />
                Activity history
              </h4>

              {selectedLeadActivities.length === 0 ? (
                <div className="lead-message">
                  No status changes recorded yet.
                </div>
              ) : (
                selectedLeadActivities.map((activity) => (
                  <div
                    className="lead-message"
                    key={activity.id}
                    style={{ marginBottom: "10px" }}
                  >
                    <strong>{activity.description}</strong>

                    <p style={{ margin: "8px 0 0", fontSize: "11px" }}>
                      {new Date(activity.timestamp).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="lead-demo-note">
              <strong>Status update integration</strong>
              <br />
              Status changes are saved through the AWS API when the PATCH
              route is available. Activity history remains saved in this
              browser using localStorage.
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default Leads;
