/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from "react";
import { links } from "@/constants/links";

export type Route = "home" | "today" | "week" | "overall" | "stats";

function initialRoute(): Route {
  const hash = location.hash.slice(1);
  const route = links.find(item => item === hash);
  if (route) return route;
  if (!hash) {
    try {
      if (localStorage.getItem("habits:started") === "1") return "today";
    } catch { /* Storage is optional for navigation. */ }
  }
  return "home";
}

function navigate(route: Route) {
  location.hash = route;
}

const AppContext = createContext<{ route: Route; navigate: typeof navigate } | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState(initialRoute);
  useEffect(() => {
    // Give the initial entry a stable address before saving the return preference.
    if (!location.hash) history.replaceState(null, "", "#" + route);
    function sync() { setRoute(initialRoute()); }
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [route]);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = route === "home" ? "Habits · Private habit tracker" :
      route[0].toUpperCase() + route.slice(1) + " · Habits";
    if (route !== "home") {
      try { localStorage.setItem("habits:started", "1"); } catch { /* Use the URL. */ }
    }
  }, [route]);

  return <AppContext.Provider value={{ route, navigate }}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) throw new Error("Expected an AppProvider");
  return context;
}
