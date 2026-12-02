import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Clock,
  TrendingUp,
  UserPlus,
  Users,
  Workflow,
} from "lucide-react";
import { getAdminToken } from "../services/adminAuth";
import { apiUrl } from "../services/api";

function formatTimestamp(timestamp) {
  if (typeof timestamp !== "string" || !timestamp) {
    return "Unknown time";
  }
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? timestamp : date.toLocaleString();
}

function Dashboard() {
  const [leads, setLeads] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [requestAttempt, setRequestAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setLoadError("");

      try {
        const headers = { Authorization: `Bearer ${getAdminToken()}` };
        const [leadsResponse, workflowsResponse] = await Promise.all([
          fetch(apiUrl("/leads"), { headers, signal: controller.signal }),
          fetch(apiUrl("/workflows"), { headers, signal: controller.signal }),
        ]);
        if (!leadsResponse.ok || !workflowsResponse.ok) {
          const failedResponse = !leadsResponse.ok
            ? leadsResponse
            : workflowsResponse;
          throw new Error(`Request failed with status ${failedResponse.status}.`);
        }

        const [leadsData, workflowsData] = await Promise.all([
          leadsResponse.json(),
          workflowsResponse.json(),
        ]);
        if (
          leadsData.success !== true ||
          !Array.isArray(leadsData.leads) ||
          workflowsData.success !== true ||
          !Array.isArray(workflowsData.workflows) ||
          !Array.isArray(workflowsData.executions) ||
          !Array.isArray(workflowsData.events)
        ) {
          throw new Error("The dashboard APIs returned invalid data.");
        }

        if (active) {
          setLeads(leadsData.leads);
          setWorkflows(workflowsData.workflows);
          setExecutions(workflowsData.executions);
          setEvents(workflowsData.events);
        }
      } catch (error) {
        if (active && error.name !== "AbortError") {
          console.error("Could not load dashboard data:", error);
          setLoadError(error.message || "Unable to load dashboard data.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();
    return () => {
      active = false;
      controller.abort();
    };
  }, [requestAttempt]);

  const recentActivity = useMemo(() => {
    const workflowActivity = executions.map((execution) => ({
      id: execution.execution_id,
      title: execution.workflow_name || "Workflow execution",
      detail: execution.failure_info || `Execution ${execution.status}`,
      status: execution.status,
      timestamp:
        execution.completed_at ||
        execution.started_at ||
        execution.created_at,
    }));
    const leadActivity = events.map((event) => ({
      id: event.event_id,
      title: event.event_type || "Lead workflow event",
      detail: event.lead_id ? `Lead ${event.lead_id}` : "Lead activity",
      status: event.execution_status,
      timestamp: event.created_at,
    }));

    return [...workflowActivity, ...leadActivity]
      .sort(
        (left, right) =>
          new Date(right.timestamp).getTime() -
          new Date(left.timestamp).getTime(),
      )
      .slice(0, 5);
  }, [events, executions]);

  const metrics = [
    {
      title: "Leads returned",
      value: leads.length,
      note: "API result, up to 100",
      icon: Users,
      color: "blue",
    },
    {
      title: "New enquiries",
      value: leads.filter((lead) => lead.status === "NEW").length,
      note: "In returned lead records",
      icon: UserPlus,
      color: "purple",
    },
    {
      title: "Conversions",
      value: leads.filter((lead) => lead.status === "CONVERTED").length,
      note: "In returned lead records",
      icon: TrendingUp,
      color: "green",
    },
    {
      title: "Active workflows",
      value: workflows.filter((workflow) => workflow.status === "ACTIVE")
        .length,
      note: "In returned workflow records",
      icon: Workflow,
      color: "orange",
    },
  ];

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <span className="section-label">OVERVIEW</span>
          <h1>Dashboard</h1>
          <p>Current lead and workflow activity from FlowPilotDB.</p>
        </div>
        <button
          className="leads-retry-button"
          type="button"
          onClick={() => setRequestAttempt((attempt) => attempt + 1)}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      {loadError && (
        <div className="leads-empty" role="alert">
          <strong>Unable to load dashboard data</strong>
          <span>{loadError}</span>
        </div>
      )}

      <div className="metrics-grid">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div className="dashboard-metric" key={metric.title}>
              <div className="metric-top">
                <span>{metric.title}</span>
                <div className={`metric-icon ${metric.color}`}>
                  <Icon size={20} />
                </div>
              </div>
              <h2>{loading || loadError ? "—" : metric.value}</h2>
              <div className="metric-bottom">
                <span>{metric.note}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dashboard-panels">
        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h3>Lead activity</h3>
              <p>Current lead records from the protected API</p>
            </div>
            <Users size={20} />
          </div>
          <div className="empty-state">
            <div className="empty-icon">
              <UserPlus size={25} />
            </div>
            {loading ? (
              <p role="status">Loading lead records...</p>
            ) : leads.length ? (
              <>
                <h4>{leads.length} leads returned</h4>
                <p>Open Lead Management to search and update these records.</p>
              </>
            ) : (
              <>
                <h4>No leads returned</h4>
                <p>New customer enquiries will appear after submission.</p>
              </>
            )}
          </div>
        </section>

        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h3>Recent workflow activity</h3>
              <p>Recorded execution results and lead events</p>
            </div>
            <Activity size={20} />
          </div>
          {loading ? (
            <div className="activity-empty" role="status">
              <Clock size={25} />
              <p>Loading workflow activity...</p>
            </div>
          ) : recentActivity.length ? (
            <div className="dashboard-activity-list">
              {recentActivity.map((item) => (
                <div className="dashboard-activity-item" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </div>
                  <span>{formatTimestamp(item.timestamp)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="activity-empty">
              <Clock size={25} />
              <p>No workflow activity has been recorded.</p>
            </div>
          )}
        </section>
      </div>

      <div className="dashboard-notice">
        <Activity size={18} />
        <div>
          <strong>Data coverage</strong>
          <p>
            Counts reflect the bounded API responses (up to 100 leads and 300
            workflow records); they are not lifetime totals.
          </p>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
