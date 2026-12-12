import { useEffect, useRef, useState } from "react";
import { Download, Grid3X3, Share2 } from "lucide-react";
import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { StatsSummary } from "./stats";
import { buildDays } from "./calendar";

export function YearArtwork({ summary }: { summary: StatsSummary }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline"><Grid3X3 /> Year in pixels</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Year in pixels</DialogTitle>
          <DialogDescription>
            Brighter squares mean more check-ins. The image contains dates and counts, without habit names.
          </DialogDescription>
        </DialogHeader>
        <ArtworkControls summary={summary} />
      </DialogContent>
    </Dialog>
  );
}

function ArtworkControls({ summary }: { summary: StatsSummary }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [habitId, setHabitId] = useState("");
  const [year, setYear] = useState(summary.today.slice(0, 4));
  const [portrait, setPortrait] = useState(false);
  const [error, setError] = useState("");
  const years = new Set([summary.today.slice(0, 4)]);
  for (const month of summary.monthTotals.keys()) years.add(month.slice(0, 4));
  const report = summary.reports.find(row => row.habit.id === habitId);
  const selectedYear = years.has(year) ? year : summary.today.slice(0, 4);
  const history = report?.history ?? summary.totals;
  const color = report ? HABIT_COLOR_CONFIG[report.habit.color].hex : "#34d399";

  useEffect(() => {
    if (canvas.current) drawYear(canvas.current, selectedYear, history, color, portrait);
  }, [selectedYear, history, color, portrait]);

  async function exportPng(share: boolean) {
    setError("");
    try {
      const element = canvas.current;
      if (!element) return;
      const blob = await new Promise<Blob | null>(resolve => element.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Image unavailable");
      const file = new File([blob], `habits-${selectedYear}.png`, { type: "image/png" });
      if (share) {
        if (!navigator.canShare?.({ files: [file] })) {
          setError("This browser cannot share files. Download the PNG instead.");
          return;
        }
        await navigator.share({ files: [file] });
      } else {
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError("Could not export this image. Try a different browser or image size.");
    }
  }

  return (
    <div className="grid min-w-0 items-center gap-5 sm:grid-cols-2">
      <canvas ref={canvas} width={1080} height={portrait ? 1920 : 1080}
        aria-label={`Preview of ${selectedYear} check-ins`}
        className="mx-auto max-h-[40dvh] max-w-full rounded-xl" />
      <div className="grid min-w-0 gap-3 text-sm">
        <label className="grid min-w-0 gap-1">Activity
          <select className="h-10 w-full rounded-md border bg-background px-2" value={report?.habit.id ?? ""}
            onChange={event => setHabitId(event.target.value)}>
            <option value="">All habits</option>
            {summary.reports.map(({ habit }) => <option key={habit.id} value={habit.id}>{habit.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Year
          <select className="h-10 rounded-md border bg-background px-2" value={selectedYear} onChange={event => setYear(event.target.value)}>
            {Array.from(years).sort().reverse().map(key => <option key={key}>{key}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1">Format
          <select className="h-10 w-full rounded-md border bg-background px-2" value={portrait ? "phone" : "square"}
            onChange={event => setPortrait(event.target.value === "phone")}>
            <option value="square">Square · 1080 × 1080</option>
            <option value="phone">Wallpaper · 1080 × 1920</option>
          </select>
        </label>
        <Button onClick={() => void exportPng(false)}><Download /> Download PNG</Button>
        {typeof navigator.share === "function" && (
          <Button variant="outline" onClick={() => void exportPng(true)}><Share2 /> Share image</Button>
        )}
        {error && <p role="alert" className="text-destructive">{error}</p>}
      </div>
    </div>
  );
}

// Use a fixed layout in image pixels so preview and exports are identical.
function drawYear(canvas: HTMLCanvasElement, year: string, history: Map<string, number>, color: string, portrait: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const days = buildDays(year + "-01-01", year + "-12-31");
  const values = days.map(day => history.get(day.iso) ?? 0);
  const maximum = Math.max(...values, 1);
  const active = values.filter(Boolean).length;
  const total = values.reduce((sum, n) => sum + n, 0);
  const cols = portrait ? 3 : 4;
  const unit = portrait ? 36 : 27;
  const rowHeight = portrait ? 305 : 246;
  const margin = 72;
  const top = portrait ? 440 : 195;
  ctx.fillStyle = "#0c0b0b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#faf9f7";
  ctx.font = "bold 104px sans-serif";
  ctx.fillText(year, margin, top - 62);
  ctx.font = "28px monospace";
  ctx.textAlign = "right";
  ctx.fillStyle = "#c7c2be";
  ctx.fillText("habits", canvas.width - margin, top - 66);
  ctx.textAlign = "left";
  const firstWeekdays = new Array<number>(12);
  days.forEach(({ iso, weekday, month }, index) => {
    const m = Number(iso.slice(5, 7)) - 1;
    const left = margin + (m % cols) * (canvas.width - margin * 2 - unit * 7) / (cols - 1);
    const y = top + Math.floor(m / cols) * rowHeight;
    if (month) {
      firstWeekdays[m] = weekday;
      ctx.font = "bold 23px sans-serif";
      ctx.fillStyle = "#c7c2be";
      ctx.fillText(month, left, y);
    }
    const week = Math.floor((firstWeekdays[m] + Number(iso.slice(8)) - 1) / 7);
    ctx.fillStyle = values[index] ? color : "#242323";
    ctx.globalAlpha = values[index] ? .35 + .65 * Math.sqrt(values[index] / maximum) : 1;
    ctx.beginPath();
    ctx.roundRect(left + unit * weekday, y + 19 + week * unit, unit - 5, unit - 5, 4);
    ctx.fill();
    ctx.globalAlpha = 1;
  });
  ctx.font = "27px monospace";
  ctx.fillStyle = "#faf9f7";
  ctx.fillText(`${active} active days`, margin, top + rowHeight * (12 / cols) + 58);
  ctx.textAlign = "right";
  ctx.fillText(`${total} check-ins`, canvas.width - margin, top + rowHeight * (12 / cols) + 58);
}
