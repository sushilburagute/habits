import { useEffect, useState } from "react";
import { registerSW } from "virtual:pwa-register";

type Status = "ready" | "unavailable" | "idle";
let state: Status = "idle";
let listener: ((status: Status) => void) | undefined;
function notify(status: Status) {
  state = status;
  listener?.(state);
}

// Register once, even under StrictMode. Let the user finish editing before reload.
const update = registerSW({
  onNeedRefresh: () => notify("ready"),
  onRegisterError: () => notify("unavailable"),
  onRegisteredSW(_, registration) {
    if (!registration) return;
    window.addEventListener("online", () => registration.update().catch(() => {}));
  },
});

export function UpdateNotice() {
  const [status, setStatus] = useState(state);
  useEffect(() => {
    listener = setStatus;
    return () => { listener = undefined; };
  }, []);
  if (status === "idle") return null;
  return (
    <aside role="status" className="flex flex-wrap items-center justify-center gap-4 bg-muted px-4 py-2 text-sm">
      {status === "ready" ? "Update available. Save your edits before reloading." : "Offline files could not be installed."}
      <button className="underline" onClick={() => {
        if (status === "ready") void update().catch(() => notify("unavailable"));
        else location.reload();
      }}>{status === "ready" ? "Update and reload" : "Retry"}</button>
      <button onClick={() => setStatus("idle")}>Dismiss</button>
    </aside>
  );
}
