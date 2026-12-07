// Thin gold loading line at the top of the page, shown automatically while the site waits for the server
import api from "./api/axios";

const style = document.createElement("style");
style.textContent = `
#gold-bar { position: fixed; top: 0; left: 0; height: 3px; width: 0; z-index: 9999; pointer-events: none;
  background: linear-gradient(90deg, #a8823f, #d4b26a, #f2e2bb, #d4b26a); background-size: 200% 100%;
  box-shadow: 0 0 12px rgba(212,178,106,.7); opacity: 0; transition: width .4s ease, opacity .3s ease;
  animation: gold-shimmer 1.2s linear infinite; }
@keyframes gold-shimmer { to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { #gold-bar { animation: none; } }
`;
document.head.appendChild(style);

const bar = document.createElement("div");
bar.id = "gold-bar";
document.body.append(bar);

let active = 0, barTimer = 0, grow = 0;

const start = () => {
  active++;
  if (active > 1) return;
  clearTimeout(barTimer); clearInterval(grow);
  // Only show for loads longer than a moment, so quick clicks don't flicker
  barTimer = setTimeout(() => {
    bar.style.opacity = "1";
    let w = 10;
    bar.style.width = w + "%";
    grow = setInterval(() => { w = Math.min(90, w + (90 - w) * 0.08); bar.style.width = w + "%"; }, 200);
  }, 150);
};

const stop = () => {
  active = Math.max(0, active - 1);
  if (active > 0) return;
  clearTimeout(barTimer); clearInterval(grow);
  if (bar.style.opacity === "1") {
    bar.style.width = "100%";
    setTimeout(() => { bar.style.opacity = "0"; setTimeout(() => { bar.style.width = "0"; }, 300); }, 200);
  }
};

api.interceptors.request.use((config) => { start(); return config; }, (error) => { stop(); return Promise.reject(error); });
api.interceptors.response.use((res) => { stop(); return res; }, (error) => { stop(); return Promise.reject(error); });