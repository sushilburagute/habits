import { useEffect, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuTrigger,
  DropdownMenuSeparator, DropdownMenuRadioGroup, DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/contexts/ThemeContext";

export function ThemeToggle({ children }: { children?: ReactNode }) {
  const { theme, setTheme } = useTheme();
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem("habits:density") === "compact"; }
    catch { return false; }
  });
  useEffect(() => {
    document.documentElement.dataset.density = compact ? "compact" : "comfortable";
  }, [compact]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Appearance and settings" title="Appearance and settings">
          <Sun className="dark:hidden" /><Moon className="hidden dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={theme} onValueChange={value => setTheme(value as typeof theme)}>
          <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="amoled">AMOLED</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        {children && <>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem checked={compact} onCheckedChange={value => {
            setCompact(value);
            try { localStorage.setItem("habits:density", value ? "compact" : "comfortable"); }
            catch { /* Preference lasts until reload. */ }
          }}>Compact layout</DropdownMenuCheckboxItem>
          {children}
        </>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
