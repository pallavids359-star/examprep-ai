import axios from "axios";

// Every request goes to /api/... (forwarded to the server)
const api = axios.create({ baseURL: "/api", timeout: 90000 });

// Counts requests that are taking long, which usually means the free server is waking up
let slowRequests = 0;
const announce = () => window.dispatchEvent(new CustomEvent("server-slow", { detail: slowRequests > 0 }));

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // After 4 seconds without an answer, show the "waking up" message
  config._slowTimer = setTimeout(() => {
    config._isSlow = true;
    slowRequests += 1;
    announce();
  }, 4000);
  return config;
});

const finished = (config) => {
  if (!config) return;
  clearTimeout(config._slowTimer);
  if (config._isSlow) {
    config._isSlow = false;
    slowRequests = Math.max(0, slowRequests - 1);
    announce();
  }
};

api.interceptors.response.use(
  (response) => {
    finished(response.config);
    return response;
  },
  async (error) => {
    finished(error.config);
    // The free server may be asleep: the first requests then fail with 502/503/504 (or no answer).
    // Try again a few times, waiting a little longer each time, before showing an error.
    // Only for reads and login, which are safe to repeat.
    const config = error.config;
    const status = error.response?.status;
    const waking = !error.response || [502, 503, 504].includes(status);
    const safe = config && (config.method === "get" || config.url === "/auth/login");
    if (waking && safe && error.code !== "ECONNABORTED" && navigator.onLine !== false) {
      config._retries = (config._retries || 0) + 1;
      if (config._retries <= 4) {
        window.dispatchEvent(new CustomEvent("server-slow", { detail: true }));
        await new Promise((r) => setTimeout(r, 3000 * config._retries)); // 3s, 6s, 9s, 12s
        return api(config).finally(announce); // hides the banner again once settled
      }
    }
    // Login no longer valid (password changed, account removed): back to the login page
    const url = error.config?.url || "";
    if (error.response?.status === 401 && localStorage.getItem("token") && !url.startsWith("/auth/login") && !url.startsWith("/auth/me")) {
      localStorage.removeItem("token");
      if (!location.pathname.startsWith("/login")) location.assign(`/login?next=${encodeURIComponent(location.pathname)}`);
    }
    return Promise.reject(error);
  }
);

// Turns any error into a message we can show the user
export const getErrorMessage = (error) => {
  if (error.code === "ECONNABORTED") return "The server took too long to answer. Please try again.";
  const status = error.response?.status;
  if (!error.response || [502, 503, 504].includes(status)) return "The server is starting up. Please wait a moment and try again.";
  return error.response?.data?.message || "Something went wrong. Please try again.";
};

export default api;