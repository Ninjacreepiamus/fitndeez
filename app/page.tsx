import Link from "next/link";
import QRCode from "react-qr-code";
import { ArrowRight, ScanQrCode, ShieldCheck, Sparkles, Zap } from "lucide-react";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { siteConfig } from "@/lib/constants";

export default async function LandingPage() {
  const session = await getSession();

  return (
    <main className="app-shell min-h-screen overflow-hidden px-4 py-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-10">
        <header className="flex items-center justify-between rounded-full border bg-background/75 px-5 py-3 backdrop-blur">
          <div>
            <p className="font-display text-lg font-semibold">FitnDeez</p>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">AI meal tracking</p>
          </div>
          <ThemeToggle />
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <Card className="relative overflow-hidden border-none bg-transparent shadow-none">
            <CardContent className="relative p-0">
              <div className="rounded-[2rem] border bg-background/80 p-8 shadow-soft backdrop-blur">
                <p className="text-sm uppercase tracking-[0.28em] text-muted-foreground">Fitness.thejakewilliams.com</p>
                <h1 className="mt-5 max-w-xl text-5xl leading-none sm:text-6xl">
                  Track meals from plain English, not spreadsheets.
                </h1>
                <p className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
                  FitnDeez turns quick meal descriptions into saved calorie and macro data, built for mobile logging and
                  real-world eating habits.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Link href={session ? "/dashboard" : "/register"}>
                    <Button size="lg" className="w-full sm:w-auto">
                      {session ? "Open dashboard" : "Start free"}
                      <ArrowRight className="size-4" />
                    </Button>
                  </Link>
                  <Link href={session ? "/meals/new" : "/login"}>
                    <Button size="lg" variant="outline" className="w-full sm:w-auto">
                      {session ? "Add a meal" : "Sign in"}
                    </Button>
                  </Link>
                </div>

                <div className="mt-10 grid gap-3 sm:grid-cols-3">
                  {[
                    { icon: Sparkles, title: "AI parsing", copy: "Breaks meal text into foods and quantities." },
                    { icon: Zap, title: "Fast logging", copy: "Built for one-handed use on your phone." },
                    { icon: ShieldCheck, title: "Private data", copy: "Each account keeps meal history isolated." },
                  ].map((item) => (
                    <div key={item.title} className="rounded-[1.5rem] border bg-card/70 p-4">
                      <item.icon className="size-5 text-primary" />
                      <p className="mt-3 font-semibold">{item.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{item.copy}</p>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="animate-float">
            <CardHeader>
              <p className="flex items-center gap-2 text-xs uppercase tracking-[0.24em] text-muted-foreground">
                <ScanQrCode className="size-4" />
                Scan to Open on Phone
              </p>
              <CardTitle className="text-2xl">Take FitnDeez with you.</CardTitle>
              <CardDescription>
                Scan this code to open the live MVP instantly on your phone and start logging meals.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-[1.75rem] bg-white p-6">
                <QRCode value={siteConfig.url} size={220} style={{ height: "auto", width: "100%" }} />
              </div>
              <div className="rounded-[1.5rem] bg-secondary/70 p-4 text-sm text-muted-foreground">
                <p className="font-semibold text-foreground">Mobile-first touches</p>
                <p className="mt-1">Touch-friendly controls, sticky bottom navigation, and lightweight dashboard cards.</p>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
