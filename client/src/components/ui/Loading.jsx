// Three gold dots: the one loading style used across GenPrep
export function Dots({ size = "", className = "" }) {
  return (
    <span className={`gp-dots ${size} ${className}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

// Dots with a short label, for any part of a page that is waiting for data
export default function Loading({ label = "Loading", className = "" }) {
  return (
    <div className={`gp-loading ${className}`} role="status" aria-live="polite">
      <Dots />
      <span>{label}…</span>
    </div>
  );
}

// Full-screen loader (first load and page changes)
export function SplashLoader({ label = "Loading" }) {
  return (
    <div className="gp-splash" role="status" aria-busy="true">
      <Dots size="lg" />
      <p>{label}…</p>
    </div>
  );
}
