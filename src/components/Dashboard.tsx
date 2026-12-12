import { lazy, Suspense } from "react";
import { useAppContext } from "@/contexts/AppContext";
import type { Habit } from "@/db/database.type";
import { TodayView } from "./views/TodayView";

const Week = lazy(() => import("./views/WeekView").then(m => ({ default: m.WeekView })));
const Overall = lazy(() => import("./views/OverallView").then(m => ({ default: m.OverallView })));
const Stats = lazy(() => import("./views/StatsView").then(m => ({ default: m.StatsView })));

type DashboardProps = {
  onCreateRequest: () => void;
  onEditRequest: (habit: Habit) => void;
};

export function Dashboard(props: DashboardProps) {
  const { route } = useAppContext();
  const View = route === "week" ? Week : route === "overall" ? Overall : route === "stats" ? Stats : TodayView;
  return (
    <main id="workspace" className="pt-7 pb-[calc(7rem+env(safe-area-inset-bottom))] md:py-10">
      <Suspense fallback={<p role="status">Loading {route}…</p>}>
        <View {...props} />
      </Suspense>
    </main>
  );
}
