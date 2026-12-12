import clsx from "clsx";
import { useState } from "react";
import { Menu, PlusIcon } from "lucide-react";

import { links } from "../constants/links";
import { useAppContext, type Route } from "../contexts/AppContext";
import { BackupMenu } from "./BackupMenu";
import { WorkspaceMenu } from "./WorkspaceMenu";
import { WorkspaceFeedback, type MenuName, type MenuProps, type Notice } from "./WorkspaceFeedback";
import { ThemeToggle } from "./ThemeToggle";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

type HeaderProps = {
  onCreateRequest: () => void;
};

function WorkspaceTools() {
  const [busy, setBusy] = useState<MenuName | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const run: MenuProps["run"] = async (menu, action, fallback) => {
    setBusy(menu);
    setNotice(null);
    try {
      setNotice(await action());
    } catch {
      setNotice({ error: true, message: fallback });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <WorkspaceMenu busy={busy} run={run} />
      <BackupMenu busy={busy} run={run} />
      <WorkspaceFeedback notice={notice} onChange={setNotice} />
    </>
  );
}

export const Header = ({ onCreateRequest }: HeaderProps) => {
  const { state, dispatch } = useAppContext();

  function linkHandler(link: Route) {
    dispatch({ type: "SET_ROUTE", payload: { route: link } });
  }

  return (
    <header className="mt-6 grid grid-cols-[auto_1fr] items-center justify-between gap-3 sm:flex sm:flex-wrap md:mt-12 md:gap-6">
      <div className="flex items-center gap-2 text-lg font-semibold tracking-tight md:text-xl">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="border border-border/50 bg-background/60 md:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[160px]">
            {links.map((route) => (
              <DropdownMenuItem
                key={route}
                aria-current={state.route === route ? "page" : undefined}
                onSelect={() => linkHandler(route)}
                className={clsx(
                  "capitalize",
                  state.route === route && "bg-muted font-semibold text-foreground"
                )}
              >
                {route}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          type="button"
          onClick={() => linkHandler("home")}
          className="rounded-sm font-mono lowercase text-foreground transition hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          habits
          <span className="sr-only"> - back to the home page</span>
        </button>
      </div>

      <nav className="order-3 hidden w-full items-center justify-center gap-2 md:order-none md:flex md:w-auto">
        {links.map((route) => (
          <button
            key={route}
            aria-current={state.route === route ? "page" : undefined}
            type="button"
            onClick={() => linkHandler(route)}
            className={clsx(
              "rounded-md px-3 py-1.5 text-sm capitalize transition",
              "hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              state.route === route
                ? "bg-muted text-foreground shadow-sm"
                : "text-muted-foreground"
            )}
          >
            {route}
          </button>
        ))}
      </nav>

      <div className="contents sm:flex sm:flex-1 sm:items-center sm:justify-end sm:gap-2 md:flex-none">
        <div className="flex items-center justify-end gap-2">
          <WorkspaceTools />
          <ThemeToggle />
        </div>
        <Button
          onClick={onCreateRequest}
          className="col-span-2 w-full capitalize sm:w-auto md:min-w-[150px]"
        >
          <PlusIcon className="h-4 w-4" />
          create habit
        </Button>
      </div>
    </header>
  );
};
