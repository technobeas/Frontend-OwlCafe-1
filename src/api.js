const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default async function api(
  url,
  { method = "GET", body, headers = {} } = {}
) {
  const isFormData = body instanceof FormData;

  const token = localStorage.getItem("token");

  // 🔐 READ QR TABLE TOKEN
  const tableToken = localStorage.getItem("tableToken");

  const res = await fetch(`${BASE_URL}${url}`, {
    method,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),

      ...(token && { Authorization: `Bearer ${token}` }),

      // ✅ AUTO-INJECT QR TOKEN
      ...(tableToken && { "x-table-token": tableToken }),

      // ✅ allow caller to override / add headers
      ...headers,
    },
    ...(body && {
      body: isFormData ? body : JSON.stringify(body),
    }),
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // ignore json parse error
  }

  // 🔥 KEEP YOUR EXISTING ERROR HANDLING (GOOD)
  if (!res.ok) {
    const error = new Error(data?.msg || "API error");
    error.status = res.status;
    error.data = data;
    throw error;
  }

  if (res.status === 204) return null;

  return data;
}
