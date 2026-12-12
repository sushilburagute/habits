import { HistoryView } from "./HistoryView";

export function OverallView({ onCreateRequest }: { onCreateRequest: () => void }) {
  return <HistoryView period="year" onCreateRequest={onCreateRequest} />;
}
