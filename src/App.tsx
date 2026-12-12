import { lazy, Suspense } from "react";
import { AppProvider, useAppContext } from "@/contexts/AppContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";

import Landing from "./components/landing/Landing";
import { UpdateNotice } from "./features/offline/UpdateNotice";

const Tracker = lazy(() => import("./components/Tracker"));


export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark" storageKey="ui-theme">
        <UpdateNotice />
        <AppProvider>
          <Suspense fallback={<p className="p-8 text-center" role="status">Loading habits…</p>}>
            <Routes />
          </Suspense>
        </AppProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

function Routes() {
  const { route, navigate } = useAppContext();
  return route === "home" ? <Landing onStart={() => navigate("today")} /> : <Tracker />;
}
