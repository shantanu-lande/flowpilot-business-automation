import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Play,
  Plus,
  RefreshCw,
  Workflow,
} from "lucide-react";
import {
  createPublicWorkflow,
  executePublicWorkflow,
  getWorkflowOwnerToken,
  listPublicWorkflows,
  updatePublicWorkflow,
} from "../services/workflowApi";

const MAX_CONDITIONS = 5;
const MAX_ACTIONS = 5;

function createEmptyDefinition() {
  return {
    name: "",
    description: "",
    trigger: { type: "MANUAL" },
    conditions: [],
    actions: [{
      type: "CREATE_FOLLOW_UP_TASK",
      title: "",
      description: "",
    }],
  };
}

function formatTimestamp(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function WorkflowBuilder() {
  const [ownerToken, setOwnerToken] = useState(() => getWorkflowOwnerToken());
  const [workflows, setWorkflows] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState("");
  const [definition, setDefinition] = useState(createEmptyDefinition);
  const [testInput, setTestInput] = useState('{"category":"assessment"}');
  const [loading, setLoading] = useState(Boolean(ownerToken));
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [lastExecution, setLastExecution] = useState(null);

  const selectedWorkflow = useMemo(
    () => workflows.find((workflow) => workflow.workflow_id === selectedWorkflowId),
    [workflows, selectedWorkflowId]
  );

  useEffect(() => {
    let active = true;

    async function loadWorkflows() {
      if (!ownerToken) {
        setWorkflows([]);
        setExecutions([]);
        setLoading(false);
        setLoadError("");
        return;
      }

      setLoading(true);
      setLoadError("");
      try {
        const result = await listPublicWorkflows(ownerToken);
        if (
          !Array.isArray(result.workflows) ||
          !Array.isArray(result.executions)
        ) {
          throw new Error("The workflow service returned invalid records.");
        }
        if (active) {
          setWorkflows(result.workflows);
          setExecutions(result.executions);
        }
      } catch (error) {
        if (active) {
          console.error("Could not load public workflows:", error);
          setLoadError(error.message || "Unable to load workflows.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadWorkflows();
    return () => {
      active = false;
    };
  }, [ownerToken, refreshCount]);

  function chooseWorkflow(workflow) {
    setSelectedWorkflowId(workflow.workflow_id);
    setDefinition({
      name: workflow.name,
      description: workflow.description,
      trigger: workflow.trigger,
      conditions: workflow.conditions,
      actions: workflow.actions,
    });
    setActionError("");
    setSuccessMessage("");
    setLastExecution(null);
  }

  function startNewWorkflow() {
    setSelectedWorkflowId("");
    setDefinition(createEmptyDefinition());
    setActionError("");
    setSuccessMessage("");
    setLastExecution(null);
  }

  function updateDefinition(field, value) {
    setDefinition((previous) => ({ ...previous, [field]: value }));
  }

  function updateCondition(index, field, value) {
    setDefinition((previous) => ({
      ...previous,
      conditions: previous.conditions.map((condition, conditionIndex) => {
        if (conditionIndex !== index) {
          return condition;
        }
        if (field === "type") {
          return value === "INPUT_EXISTS"
            ? { type: value, field: condition.field || "category" }
            : {
              type: value,
              field: condition.field || "category",
              value: "",
            };
        }
        return { ...condition, [field]: value };
      }),
    }));
  }

  function addCondition() {
    if (definition.conditions.length >= MAX_CONDITIONS) {
      return;
    }
    updateDefinition("conditions", [
      ...definition.conditions,
      { type: "INPUT_EQUALS", field: "category", value: "" },
    ]);
  }

  function removeCondition(index) {
    updateDefinition(
      "conditions",
      definition.conditions.filter((_, conditionIndex) => conditionIndex !== index)
    );
  }

  function updateAction(index, field, value) {
    setDefinition((previous) => ({
      ...previous,
      actions: previous.actions.map((action, actionIndex) =>
        actionIndex === index ? { ...action, [field]: value } : action
      ),
    }));
  }

  function addAction() {
    if (definition.actions.length >= MAX_ACTIONS) {
      return;
    }
    updateDefinition("actions", [
      ...definition.actions,
      { type: "RECORD_ACTIVITY", title: "", description: "" },
    ]);
  }

  function removeAction(index) {
    updateDefinition(
      "actions",
      definition.actions.filter((_, actionIndex) => actionIndex !== index)
    );
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const result = selectedWorkflowId
        ? await updatePublicWorkflow(
          selectedWorkflowId,
          definition,
          ownerToken
        )
        : await createPublicWorkflow(definition, ownerToken);
      if (result.owner_token) {
        setOwnerToken(result.owner_token);
      }
      setSelectedWorkflowId(result.workflow.workflow_id);
      setDefinition({
        name: result.workflow.name,
        description: result.workflow.description,
        trigger: result.workflow.trigger,
        conditions: result.workflow.conditions,
        actions: result.workflow.actions,
      });
      setSuccessMessage("Workflow saved.");
      setRefreshCount((count) => count + 1);
    } catch (error) {
      console.error("Could not save workflow:", error);
      setActionError(error.message || "Unable to save workflow.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(status) {
    if (!selectedWorkflow) {
      return;
    }
    setBusyAction("status");
    setActionError("");
    setSuccessMessage("");
    try {
      const result = await updatePublicWorkflow(
        selectedWorkflow.workflow_id,
        { status },
        ownerToken
      );
      setSuccessMessage(
        `Workflow ${result.workflow.status === "ACTIVE" ? "activated" : "deactivated"}.`
      );
      setRefreshCount((count) => count + 1);
    } catch (error) {
      console.error("Could not change workflow status:", error);
      setActionError(error.message || "Unable to change workflow status.");
    } finally {
      setBusyAction("");
    }
  }

  async function handleExecute() {
    if (!selectedWorkflow) {
      return;
    }
    setBusyAction("execute");
    setActionError("");
    setSuccessMessage("");
    setLastExecution(null);
    try {
      const input = JSON.parse(testInput);
      const result = await executePublicWorkflow(
        selectedWorkflow.workflow_id,
        {
          input,
          idempotency_key: crypto.randomUUID(),
        },
        ownerToken
      );
      setLastExecution(result.execution);
      setSuccessMessage(
        result.execution.status === "SUCCESS"
          ? "Workflow execution completed."
          : "The workflow execution failed; review its recorded result."
      );
      setRefreshCount((count) => count + 1);
    } catch (error) {
      console.error("Could not execute workflow:", error);
      setActionError(
        error instanceof SyntaxError
          ? "Test input must be valid JSON."
          : error.message || "Unable to execute workflow."
      );
    } finally {
      setBusyAction("");
    }
  }

  return (
    <main className="public-service-main public-workflow-page">
      <div className="page-heading">
        <div>
          <span className="section-label">WORKFLOW AUTOMATION</span>
          <h1>Build a workflow</h1>
          <p>
            Create a manual workflow that saves real follow-up tasks and
            activity records.
          </p>
        </div>
        <div className="leads-total">
          <Workflow size={17} />
          {workflows.length} saved workflows
        </div>
      </div>

      <div className="workflow-builder-grid">
        <aside className="workflow-list-panel">
          <div className="workflow-panel-heading">
            <div>
              <h2>Your workflows</h2>
              <p>Saved to this browser profile.</p>
            </div>
            <button
              className="leads-retry-button"
              type="button"
              onClick={startNewWorkflow}
            >
              <Plus size={15} />
              New
            </button>
          </div>

          {loading && <p className="workflow-muted" role="status">Loading workflows...</p>}
          {!loading && loadError && (
            <div className="workflow-error" role="alert">
              {loadError}
              <button
                type="button"
                onClick={() => setRefreshCount((count) => count + 1)}
              >
                Try again
              </button>
            </div>
          )}
          {!loading && !loadError && workflows.length === 0 && (
            <p className="workflow-muted">
              No saved workflows yet. Create one to begin.
            </p>
          )}
          <div className="workflow-list">
            {workflows.map((workflow) => (
              <button
                type="button"
                className={`workflow-list-item ${workflow.workflow_id === selectedWorkflowId ? "selected" : ""}`}
                key={workflow.workflow_id}
                onClick={() => chooseWorkflow(workflow)}
              >
                <span>
                  <strong>{workflow.name}</strong>
                  <small>{workflow.trigger.type} trigger</small>
                </span>
                <span className={`workflow-status ${workflow.status.toLowerCase()}`}>
                  {workflow.status}
                </span>
              </button>
            ))}
          </div>
          <p className="workflow-security-note">
            The owner access token is stored in this browser profile. Clearing
            site data loses access to these workflows.
          </p>
        </aside>

        <section className="workflow-editor-panel">
          <form onSubmit={handleSave}>
            <div className="workflow-panel-heading">
              <div>
                <h2>{selectedWorkflowId ? "Edit workflow" : "New workflow"}</h2>
                <p>Choose only supported triggers, conditions, and actions.</p>
              </div>
              <button
                className="primary-button workflow-save-button"
                type="submit"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save workflow"}
              </button>
            </div>

            <label className="workflow-field">
              <span>Workflow name</span>
              <input
                value={definition.name}
                onChange={(event) => updateDefinition("name", event.target.value)}
                maxLength={100}
                required
              />
            </label>

            <label className="workflow-field">
              <span>Description</span>
              <textarea
                value={definition.description}
                onChange={(event) =>
                  updateDefinition("description", event.target.value)
                }
                maxLength={1000}
                rows={3}
              />
            </label>

            <div className="workflow-builder-section">
              <h3>Trigger</h3>
              <label className="workflow-field">
                <span>When this workflow runs</span>
                <select value="MANUAL" disabled>
                  <option value="MANUAL">Manual test execution</option>
                </select>
              </label>
              <p className="workflow-muted">
                Manual execution is the supported trigger. New-lead triggers
                are not enabled.
              </p>
            </div>

            <div className="workflow-builder-section">
              <div className="workflow-subheading">
                <h3>Conditions</h3>
                <button
                  type="button"
                  className="leads-retry-button"
                  onClick={addCondition}
                  disabled={definition.conditions.length >= MAX_CONDITIONS}
                >
                  <Plus size={14} />
                  Add condition
                </button>
              </div>
              {definition.conditions.length === 0 && (
                <p className="workflow-muted">No conditions; actions run on every manual test.</p>
              )}
              {definition.conditions.map((condition, index) => (
                <div className="workflow-rule-row" key={`condition-${index}`}>
                  <select
                    value={condition.type}
                    aria-label={`Condition ${index + 1} type`}
                    onChange={(event) =>
                      updateCondition(index, "type", event.target.value)
                    }
                  >
                    <option value="INPUT_EQUALS">Input equals</option>
                    <option value="INPUT_EXISTS">Input exists</option>
                  </select>
                  <select
                    value={condition.field}
                    aria-label={`Condition ${index + 1} field`}
                    onChange={(event) =>
                      updateCondition(index, "field", event.target.value)
                    }
                  >
                    <option value="category">Category</option>
                    <option value="priority">Priority</option>
                  </select>
                  {condition.type === "INPUT_EQUALS" && (
                    <input
                      value={condition.value || ""}
                      aria-label={`Condition ${index + 1} value`}
                      maxLength={100}
                      required
                      onChange={(event) =>
                        updateCondition(index, "value", event.target.value)
                      }
                    />
                  )}
                  <button
                    type="button"
                    className="workflow-remove-button"
                    onClick={() => removeCondition(index)}
                    aria-label={`Remove condition ${index + 1}`}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div className="workflow-builder-section">
              <div className="workflow-subheading">
                <h3>Actions</h3>
                <button
                  type="button"
                  className="leads-retry-button"
                  onClick={addAction}
                  disabled={definition.actions.length >= MAX_ACTIONS}
                >
                  <Plus size={14} />
                  Add action
                </button>
              </div>
              {definition.actions.map((action, index) => (
                <fieldset className="workflow-action" key={`action-${index}`}>
                  <legend>Action {index + 1}</legend>
                  <label className="workflow-field">
                    <span>Action type</span>
                    <select
                      value={action.type}
                      onChange={(event) =>
                        updateAction(index, "type", event.target.value)
                      }
                    >
                      <option value="CREATE_FOLLOW_UP_TASK">
                        Create follow-up task
                      </option>
                      <option value="RECORD_ACTIVITY">Record activity</option>
                    </select>
                  </label>
                  <label className="workflow-field">
                    <span>Title</span>
                    <input
                      value={action.title}
                      onChange={(event) =>
                        updateAction(index, "title", event.target.value)
                      }
                      maxLength={120}
                      required
                    />
                  </label>
                  <label className="workflow-field">
                    <span>Description</span>
                    <textarea
                      value={action.description}
                      onChange={(event) =>
                        updateAction(index, "description", event.target.value)
                      }
                      maxLength={500}
                      rows={2}
                    />
                  </label>
                  {definition.actions.length > 1 && (
                    <button
                      type="button"
                      className="workflow-remove-button"
                      onClick={() => removeAction(index)}
                    >
                      Remove action
                    </button>
                  )}
                </fieldset>
              ))}
            </div>
          </form>

          {actionError && <p className="workflow-error" role="alert">{actionError}</p>}
          {successMessage && (
            <p className="workflow-success" role="status">{successMessage}</p>
          )}

          {selectedWorkflow && (
            <section className="workflow-execution">
              <div className="workflow-subheading">
                <div>
                  <h3>Manual execution</h3>
                  <p className="workflow-muted">
                    Test input accepts only category and priority strings.
                  </p>
                </div>
                <span className={`workflow-status ${selectedWorkflow.status.toLowerCase()}`}>
                  {selectedWorkflow.status}
                </span>
              </div>
              <label className="workflow-field">
                <span>Test input (JSON)</span>
                <textarea
                  value={testInput}
                  onChange={(event) => setTestInput(event.target.value)}
                  rows={3}
                  spellCheck="false"
                />
              </label>
              <div className="workflow-action-buttons">
                <button
                  type="button"
                  className="leads-retry-button"
                  onClick={() =>
                    handleStatusChange(
                      selectedWorkflow.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"
                    )
                  }
                  disabled={busyAction === "status"}
                >
                  {selectedWorkflow.status === "ACTIVE" ? "Deactivate" : "Activate"}
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={handleExecute}
                  disabled={
                    selectedWorkflow.status !== "ACTIVE" ||
                    busyAction === "execute"
                  }
                >
                  <Play size={15} />
                  {busyAction === "execute" ? "Executing..." : "Execute test"}
                </button>
              </div>
              {lastExecution && (
                <div className={`workflow-result ${lastExecution.status.toLowerCase()}`}>
                  <strong>Execution {lastExecution.status}</strong>
                  <span>
                    {lastExecution.actions_executed} action(s) executed
                  </span>
                  {lastExecution.failure_info && (
                    <p role="alert">{lastExecution.failure_info}</p>
                  )}
                </div>
              )}
            </section>
          )}
        </section>
      </div>

      <section className="workflow-history-panel">
        <div className="workflow-panel-heading">
          <div>
            <h2>Execution history</h2>
            <p>Recorded runs for workflows owned by this browser.</p>
          </div>
          <button
            className="leads-retry-button"
            type="button"
            onClick={() => setRefreshCount((count) => count + 1)}
            disabled={loading}
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
        {executions.length === 0 ? (
          <p className="workflow-muted">No executions recorded yet.</p>
        ) : (
          <div className="workflow-history-list">
            {executions.map((execution) => (
              <article className="workflow-history-item" key={execution.execution_id}>
                <div>
                  <strong>{execution.workflow_name}</strong>
                  <span>{formatTimestamp(execution.completed_at)}</span>
                </div>
                <span className={`workflow-status ${execution.status.toLowerCase()}`}>
                  {execution.status}
                </span>
                <span>
                  <CheckCircle2 size={14} />
                  {execution.actions_executed} action(s)
                </span>
                {execution.failure_info && (
                  <p role="alert">{execution.failure_info}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="workflow-page-note">
        <Clock size={14} />
        Workflows use a manual trigger only. They create task/activity records
        and do not read lead records or call external services.
      </p>
    </main>
  );
}

export default WorkflowBuilder;
