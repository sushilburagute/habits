import { lazy, Suspense } from "react";
import { AppProvider, markStarted, useAppContext } from "@/contexts/AppContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";

const Tracker = lazy(() => import("./components/Tracker"));
const Landing = lazy(() => import("./components/landing/Landing"));

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark" storageKey="ui-theme">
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
  const { state, dispatch } = useAppContext();
  if (state.route !== "home") return <Tracker />;

  return <Landing onStart={() => {
    markStarted();
    window.scrollTo(0, 0);
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    dispatch({ type: "SET_ROUTE", payload: { route: "today" } });
  }} />;
}
