import { apiUrl } from "./api";

export const WORKFLOW_OWNER_TOKEN_KEY = "flowpilot_workflow_owner_token";

export function getWorkflowOwnerToken() {
  return localStorage.getItem(WORKFLOW_OWNER_TOKEN_KEY);
}

function saveWorkflowOwnerToken(token) {
  localStorage.setItem(WORKFLOW_OWNER_TOKEN_KEY, token);
}

async function workflowRequest(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(apiUrl(path), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const responseText = await response.text();
  let data;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new Error("The workflow service returned an invalid response.");
  }

  if (!response.ok || data.success !== true) {
    throw new Error(
      data.error || `Workflow request failed (${response.status}).`
    );
  }
  return data;
}

export async function listPublicWorkflows(token) {
  return workflowRequest("/public/workflows", { token });
}

export async function createPublicWorkflow(definition, token) {
  const result = await workflowRequest("/public/workflows", {
    method: "POST",
    token,
    body: definition,
  });
  if (result.owner_token) {
    saveWorkflowOwnerToken(result.owner_token);
  }
  return result;
}

export function updatePublicWorkflow(workflowId, updates, token) {
  return workflowRequest(
    `/public/workflows/${encodeURIComponent(workflowId)}`,
    {
      method: "PATCH",
      token,
      body: updates,
    }
  );
}

export function executePublicWorkflow(workflowId, execution, token) {
  return workflowRequest(
    `/public/workflows/${encodeURIComponent(workflowId)}/execute`,
    {
      method: "POST",
      token,
      body: execution,
    }
  );
}
