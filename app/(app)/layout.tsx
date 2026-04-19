import Link from "next/link";
import { CalendarDays, ChartNoAxesCombined, House, Plus, SlidersHorizontal } from "lucide-react";

import { BottomNav } from "@/components/bottom-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="app-shell min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-28 pt-4 md:pb-10">
        <header className="sticky top-4 z-30 mb-6 flex items-center justify-between rounded-full border bg-background/80 px-4 py-3 backdrop-blur">
          <div>
            <p className="font-display text-lg font-semibold">FitnDeez</p>
            <p className="text-xs text-muted-foreground">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="hidden md:block">
              <Button variant="ghost">
                <House className="size-4" />
                Today
              </Button>
            </Link>
            <Link href="/calendar" className="hidden md:block">
              <Button variant="ghost" size="icon" aria-label="Open calendar">
                <CalendarDays className="size-4" />
              </Button>
            </Link>
            <Link href="/charts" className="hidden md:block">
              <Button variant="ghost" size="icon" aria-label="Open charts">
                <ChartNoAxesCombined className="size-4" />
              </Button>
            </Link>
            <Link href="/goals" className="hidden md:block">
              <Button variant="ghost" size="icon" aria-label="Open goals">
                <SlidersHorizontal className="size-4" />
              </Button>
            </Link>
            <Link href="/meals/new" className="hidden md:block">
              <Button variant="secondary">
                <Plus className="size-4" />
                Add meal
              </Button>
            </Link>
            <ThemeToggle />
            <SignOutButton />
          </div>
        </header>
        <div className="flex-1">{children}</div>
      </div>
      <BottomNav />
    </div>
  );
}
