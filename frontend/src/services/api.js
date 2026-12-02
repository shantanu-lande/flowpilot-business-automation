const DEFAULT_API_BASE_URL = import.meta.env.DEV
  ? "/api"
  : "https://so7bgsbr3zlfec2yhunayxjlsm0cstyo.lambda-url.ap-south-1.on.aws";

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

export const API_BASE_URL = (
  configuredApiBaseUrl || DEFAULT_API_BASE_URL
).replace(/\/+$/, "");

export function apiUrl(path) {
  return `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;
}
