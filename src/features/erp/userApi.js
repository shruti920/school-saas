async function call(method, body) {
  const res = await fetch("/api/admin/users", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Request failed");
  return json;
}

export const createLogin = (body) => call("POST", body);
export const resetPassword = (user_id) => call("PATCH", { user_id, action: "reset_password" });
export const setActive = (user_id, is_active) => call("PATCH", { user_id, action: "set_active", is_active });
