import { HistoryView } from "./HistoryView";

export function WeekView({ onCreateRequest }: { onCreateRequest: () => void }) {
  return <HistoryView period="week" onCreateRequest={onCreateRequest} />;
}
