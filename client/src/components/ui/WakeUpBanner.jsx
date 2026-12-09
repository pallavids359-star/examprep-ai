import { Dots } from "./Loading";
import { useEffect, useState } from "react";

// "waking": the free server was asleep and is starting. "slow": a request is taking more than 8 seconds.
export default function WakeUpBanner() {
  const [show, setShow] = useState(null);

  useEffect(() => {
    const onSlow = (event) => setShow(event.detail);
    window.addEventListener("server-slow", onSlow);
    return () => window.removeEventListener("server-slow", onSlow);
  }, []);

  if (!show) return null;

  return (
    <div role="status" className="fixed top-4 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
      <div className="flex items-center gap-3 rounded-xl bg-slate-900 text-white text-sm px-4 py-3 shadow-lg max-w-md">
        <Dots size="sm" className="shrink-0" />
        <span>
          {show === "waking"
            ? "Waking up the server. This can take up to a minute, so please keep this page open."
            : "Still working on it. This is taking a little longer than usual, please wait."}
        </span>
      </div>
    </div>
  );
}