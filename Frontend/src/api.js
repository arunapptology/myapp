export async function request(path, options = {}) {
  const headers = { ...options.headers };
  if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
  const response = await fetch(`/api${path}`, { ...options, headers, credentials: "same-origin" });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    if (response.status === 401 && !["/auth/login", "/auth/logout", "/auth/me"].includes(path)) {
      window.dispatchEvent(new Event("auth-expired"));
    }
    const error = new Error(result.error || "Something went wrong. Please try again.");
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}
