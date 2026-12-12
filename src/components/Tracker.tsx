import { useState } from "react";
import { Container } from "./Container";
import { Header } from "./Header";
import { Dashboard } from "./Dashboard";
import { CreateHabitDialog } from "./CreateHabitDialog";
import { ErrorBoundary } from "./ErrorBoundary";
import { useAppContext } from "@/contexts/AppContext";

export default function Tracker() {
  const [open, setOpen] = useState(false);
  const { state } = useAppContext();
  return (
    <Container>
      <Header onCreateRequest={() => setOpen(true)} />
      <ErrorBoundary key={state.route} dashboard>
        <Dashboard onCreateRequest={() => setOpen(true)} />
      </ErrorBoundary>
      <CreateHabitDialog open={open} onOpenChange={setOpen} />
    </Container>
  );
}
