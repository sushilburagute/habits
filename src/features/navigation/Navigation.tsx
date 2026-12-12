import { CalendarDays, ChartNoAxesColumn, CircleCheck, Grid3x3, Plus } from "lucide-react";
import { useAppContext } from "@/contexts/AppContext";
import { links } from "@/constants/links";

const icons = { today: CircleCheck, week: CalendarDays, overall: Grid3x3, stats: ChartNoAxesColumn };

export function Navigation({ onCreate }: { onCreate: () => void }) {
  const { route } = useAppContext();
  return (
    <nav aria-label="Tracker" className="tracker-nav">
      {links.map(link => {
        const Icon = icons[link];
        return (
          <a key={link} href={"#" + link} aria-current={link === route ? "page" : undefined}>
            <Icon className="size-5 md:hidden" aria-hidden />{link}
          </a>
        );
      })}
      <button className="md:hidden" aria-label="Create habit" onClick={onCreate}><Plus /></button>
    </nav>
  );
}
