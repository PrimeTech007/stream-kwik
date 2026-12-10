import Link from "next/link";
import {
  ArrowRight,
  Clapperboard,
  Clock3,
  Mail,
  Plus,
  Settings,
  Users,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function DashboardHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex min-h-16 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-6">
            <Brand />
            <nav
              aria-label="Main navigation"
              className="hidden items-center gap-2 lg:flex"
            >
              <Link
                href="/dashboard"
                aria-current="page"
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary-container px-3 text-sm font-semibold text-on-primary-container"
              >
                <Clapperboard aria-hidden="true" className="size-4" />
                Dashboard
              </Link>
              <a
                href="#invitations"
                className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-background hover:text-foreground"
              >
                <Mail aria-hidden="true" className="size-4" />
                Invitations
              </a>
              <Link
                href="/settings"
                className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-background hover:text-foreground"
              >
                <Settings aria-hidden="true" className="size-4" />
                Settings
              </Link>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <Link
              href="/login"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Sign in
            </Link>
          </div>
        </div>
        <nav
          aria-label="Mobile navigation"
          className="flex gap-2 overflow-x-auto pb-2 lg:hidden"
        >
          <Link
            href="/dashboard"
            aria-current="page"
            className="inline-flex min-h-10 shrink-0 items-center rounded-md bg-primary-container px-3 text-sm font-semibold text-on-primary-container"
          >
            Dashboard
          </Link>
          <a
            href="#invitations"
            className="inline-flex min-h-10 shrink-0 items-center rounded-md px-3 text-sm font-medium text-text-secondary"
          >
            Invitations
          </a>
          <Link
            href="/settings"
            className="inline-flex min-h-10 shrink-0 items-center rounded-md px-3 text-sm font-medium text-text-secondary"
          >
            Settings
          </Link>
        </nav>
      </div>
    </header>
  );
}

function EmptyRooms() {
  return (
    <Card className="items-center border-dashed py-10 text-center shadow-none">
      <CardContent className="flex max-w-sm flex-col items-center gap-4">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-container text-primary">
          <Clock3 aria-hidden="true" className="size-5" />
        </span>
        <div>
          <CardTitle className="font-heading text-xl">
            No recent rooms yet
          </CardTitle>
          <CardDescription className="mt-2 leading-6">
            Rooms will appear here after room services are connected. For now,
            you can explore the room setup flow.
          </CardDescription>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/rooms/create" className={buttonVariants({ size: "lg" })}>
            <Plus data-icon="inline-start" />
            Create a room
          </Link>
          <Link
            href="/rooms/join"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            Join a room
            <ArrowRight data-icon="inline-end" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyInvitations() {
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-heading text-lg">
          <Users aria-hidden="true" className="size-5 text-primary" />
          No invitations yet
        </CardTitle>
        <CardDescription className="leading-6">
          Invitation delivery is not connected, so there are no active invites
          to accept or decline.
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Link
          href="/rooms/join"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Enter a room code
        </Link>
      </CardFooter>
    </Card>
  );
}

export function DashboardPage() {
  return (
    <div className="min-h-screen">
      <DashboardHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
        <section className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-5 sm:p-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-primary">
              YOUR WATCH SPACE
            </p>
            <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Ready for movie night?
            </h1>
            <p className="mt-2 text-base leading-6 text-text-secondary">
              Create a room or enter an invitation code to start setting things
              up. Room services are not connected yet.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href="/rooms/create"
              className={buttonVariants({ size: "lg" })}
            >
              <Plus data-icon="inline-start" />
              Create room
            </Link>
            <Link
              href="/rooms/join"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Join room
              <ArrowRight data-icon="inline-end" />
            </Link>
          </div>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          <section
            aria-labelledby="recent-rooms-title"
            className="flex flex-col gap-4 lg:col-span-8"
          >
            <div className="flex items-center justify-between gap-4">
              <h2
                id="recent-rooms-title"
                className="font-heading text-2xl font-semibold text-foreground"
              >
                Recent watch sessions
              </h2>
              <span className="text-sm text-text-secondary">No history</span>
            </div>
            <EmptyRooms />
          </section>

          <aside
            id="invitations"
            aria-labelledby="invitations-title"
            className="flex flex-col gap-4 lg:col-span-4"
          >
            <h2
              id="invitations-title"
              className="font-heading text-2xl font-semibold text-foreground"
            >
              Invitations
            </h2>
            <EmptyInvitations />
          </aside>
        </div>
      </main>
    </div>
  );
}
