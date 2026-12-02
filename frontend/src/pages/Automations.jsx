import { useEffect, useState } from "react";
import { CheckCircle2, Clock, RefreshCw, Workflow } from "lucide-react";
import { getAdminToken } from "../services/adminAuth";
import { apiUrl } from "../services/api";

function formatTimestamp(timestamp) {
  if (typeof timestamp !== "string" || !timestamp) {
    return "Unknown";
  }
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? timestamp : date.toLocaleString();
}

function getLastExecution(executions, workflowId) {
  return executions
    .filter((execution) => execution.workflow_id === workflowId)
    .reduce((latest, execution) => {
      const currentTime = new Date(
        execution.completed_at || execution.started_at || execution.created_at,
      ).getTime();
      const latestTime = latest
        ? new Date(
            latest.completed_at || latest.started_at || latest.created_at,
          ).getTime()
        : -Infinity;
      return currentTime > latestTime ? execution : latest;
    }, null);
}

function Automations() {
  const [events, setEvents] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [requestAttempt, setRequestAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function loadWorkflowEvents() {
      setLoading(true);
      setLoadError("");

      try {
        const response = await fetch(apiUrl("/workflows"), {
          headers: { Authorization: `Bearer ${getAdminToken()}` },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}.`);
        }

        const data = await response.json();
        if (
          data.success !== true ||
          !Array.isArray(data.events) ||
          !Array.isArray(data.workflows) ||
          !Array.isArray(data.executions)
        ) {
          throw new Error("The workflows API returned an invalid response.");
        }

        if (isActive) {
          setEvents(data.events);
          setWorkflows(data.workflows);
          setExecutions(data.executions);
        }
      } catch (error) {
        if (isActive && error.name !== "AbortError") {
          console.error("Could not load workflow events:", error);
          setLoadError(`Could not load workflow events. ${error.message}`);
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    }

    loadWorkflowEvents();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [requestAttempt]);

  return (
    <div className="automations-page">
      <div className="page-heading">
        <div>
          <span className="section-label">WORKSPACE</span>
          <h1>Automations</h1>
          <p>Monitor saved workflows and their real execution history.</p>
        </div>
        <div className="leads-total">
          <Workflow size={17} />
          {workflows.length} workflows · {executions.length} executions
        </div>
      </div>

      {loadError && (
        <div className="leads-empty" role="alert">
          <strong>Unable to load workflow monitoring data</strong>
          <span>{loadError}</span>
          <button
            className="leads-retry-button"
            type="button"
            onClick={() => setRequestAttempt((attempt) => attempt + 1)}
            disabled={loading}
          >
            Try again
          </button>
        </div>
      )}

      <section className="leads-table-panel">
        <div className="leads-toolbar">
          <div>
            <h3>Saved workflows</h3>
            <p>Definitions and status stored in FlowPilotDB.</p>
          </div>
          <button
            className="leads-retry-button"
            type="button"
            onClick={() => setRequestAttempt((attempt) => attempt + 1)}
            disabled={loading}
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>

        <div className="leads-table-scroll">
          <table className="leads-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Trigger</th>
                <th>Status</th>
                <th>Created</th>
                <th>Last execution</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan="5">
                    <div className="leads-empty">
                      <strong>Loading workflows...</strong>
                    </div>
                  </td>
                </tr>
              )}

              {!loading && !loadError && workflows.length === 0 && (
                <tr>
                  <td colSpan="5">
                    <div className="leads-empty">
                      <Workflow size={24} />
                      <strong>No saved workflows</strong>
                      <span>
                        Public customer workflows will appear here after they
                        are created.
                      </span>
                    </div>
                  </td>
                </tr>
              )}

              {!loading &&
                !loadError &&
                workflows.map((workflow) => {
                  const lastExecution = getLastExecution(
                    executions,
                    workflow.workflow_id,
                  );
                  return (
                    <tr key={workflow.workflow_id}>
                      <td>{workflow.name}</td>
                      <td>{workflow.trigger?.type || "Unknown"}</td>
                      <td>
                        <span
                          className={`workflow-status ${workflow.status === "ACTIVE" ? "active" : ""}`}
                        >
                          {workflow.status}
                        </span>
                      </td>
                      <td>
                        <span className="automation-event-timestamp">
                          <Clock size={14} />
                          {formatTimestamp(workflow.created_at)}
                        </span>
                      </td>
                      <td>
                        {lastExecution ? (
                          <span className="automation-event-timestamp">
                            <Clock size={14} />
                            {formatTimestamp(
                              lastExecution.completed_at ||
                                lastExecution.started_at ||
                                lastExecution.created_at,
                            )}
                          </span>
                        ) : (
                          <span className="workflow-muted">Never</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        <div className="leads-table-footer">
          Showing {workflows.length} saved workflows
        </div>
      </section>

      <section className="leads-table-panel">
        <div className="leads-toolbar">
          <div>
            <h3>Execution history</h3>
            <p>Manual run results, including recorded failures.</p>
          </div>
        </div>
        <div className="leads-table-scroll">
          <table className="leads-table">
            <thead>
              <tr>
                <th>Workflow</th>
                <th>Timestamp</th>
                <th>Result</th>
                <th>Execution ID</th>
              </tr>
            </thead>
            <tbody>
              {!loading &&
                !loadError &&
                executions.length === 0 && (
                  <tr>
                    <td colSpan="4">
                      <div className="leads-empty">
                        <strong>No executions recorded</strong>
                        <span>Execution outcomes will appear here.</span>
                      </div>
                    </td>
                  </tr>
                )}
              {!loading &&
                !loadError &&
                executions.map((execution) => {
                  const workflow = workflows.find(
                    (item) => item.workflow_id === execution.workflow_id,
                  );
                  return (
                    <tr key={execution.execution_id}>
                      <td>{workflow?.name || execution.workflow_id}</td>
                      <td>
                        <span className="automation-event-timestamp">
                          <Clock size={14} />
                          {formatTimestamp(
                            execution.completed_at ||
                              execution.started_at ||
                              execution.created_at,
                          )}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`workflow-status ${execution.status === "SUCCESS" ? "success" : "failed"}`}
                        >
                          {execution.status}
                        </span>
                        {execution.failure_info && (
                          <p className="workflow-muted">
                            {execution.failure_info}
                          </p>
                        )}
                      </td>
                      <td>{execution.execution_id}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        <div className="leads-table-footer">
          Showing {executions.length} workflow executions
        </div>
      </section>

      <section className="leads-table-panel">
        <div className="leads-toolbar">
          <div>
            <h3>Lead workflow events</h3>
            <p>Existing activity generated by customer enquiries.</p>
          </div>
        </div>
        <div className="leads-table-scroll">
          <table className="leads-table automation-events-table">
            <thead>
              <tr>
                <th>Event type</th>
                <th>Lead ID</th>
                <th>Timestamp</th>
                <th>Execution status</th>
              </tr>
            </thead>
            <tbody>
              {!loading &&
                !loadError &&
                events.length === 0 && (
                  <tr>
                    <td colSpan="4">
                      <div className="leads-empty">
                        <strong>No lead events recorded</strong>
                      </div>
                    </td>
                  </tr>
                )}
              {!loading &&
                !loadError &&
                events.map((event) => (
                  <tr key={event.event_id}>
                    <td>{event.event_type}</td>
                    <td>{event.lead_id}</td>
                    <td>
                      <span className="automation-event-timestamp">
                        <Clock size={14} />
                        {formatTimestamp(event.created_at)}
                      </span>
                    </td>
                    <td>
                      <span className="automation-event-status">
                        <CheckCircle2 size={14} />
                        {event.execution_status}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <div className="leads-table-footer">
          Showing {events.length} lead events
        </div>
      </section>
    </div>
  );
}

export default Automations;
