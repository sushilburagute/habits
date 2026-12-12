import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode; dashboard?: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section role="alert" className="mx-auto max-w-lg px-6 py-20">
        <h2 className="text-xl font-semibold">
          {this.props.dashboard ? "Couldn’t display your habits" : "Couldn’t load the app"}
        </h2>
        <p className="my-4 text-muted-foreground">
          {this.props.dashboard
            ? "Check that your browser allows site storage. Close other Habits tabs and reload. Clearing site data will erase local habits."
            : "Check your connection and reload to get the latest app files."}
        </p>
        <button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground"
          onClick={() => location.reload()}>Reload</button>
      </section>
    );
  }
}
