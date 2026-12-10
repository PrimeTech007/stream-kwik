import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Clapperboard,
  Heart,
  LockKeyhole,
  MessageCircle,
  Mic,
  MonitorSmartphone,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { Brand } from "@/components/brand";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

const steps = [
  {
    number: "01",
    icon: Users,
    title: "Create a private room",
    description:
      "Choose a room name, set playback permissions, and invite 2–5 people with a room link or code.",
    tone: "primary",
  },
  {
    number: "02",
    icon: Video,
    title: "Choose your video source",
    description:
      "Pick a local file or temporary upload. The app will check support and availability before a session begins.",
    tone: "secondary",
  },
  {
    number: "03",
    icon: Heart,
    title: "Make it movie night",
    description:
      "Room controls, chat, reactions, and voice are being built to make shared viewing feel natural.",
    tone: "tertiary",
  },
] as const;

const features = [
  {
    icon: LockKeyhole,
    title: "Private by design",
    description:
      "Rooms are invitation-based, with clear host controls and a five-person maximum.",
    tone: "primary",
  },
  {
    icon: Mic,
    title: "Voice without cameras",
    description:
      "The experience is designed around the movie, with optional voice and no camera grid.",
    tone: "secondary",
  },
  {
    icon: Sparkles,
    title: "Reactions that stay out of the way",
    description:
      "Quick reactions are planned to keep subtitles and the action easy to see.",
    tone: "tertiary",
  },
  {
    icon: MonitorSmartphone,
    title: "Made for mixed devices",
    description:
      "A desktop host and a mobile viewer should feel at home in the same room.",
    tone: "primary",
    id: "devices",
  },
] as const;

const toneClasses = {
  primary: "bg-primary-container text-primary",
  secondary: "bg-secondary-container text-on-secondary-container",
  tertiary: "bg-tertiary-container text-tertiary-foreground",
};

function RoomPreview() {
  return (
    <Card
      aria-label="Illustrative room interface preview; no media is connected"
      className="gap-4 rounded-2xl border border-border p-4 shadow-[0_8px_24px_-4px_rgba(24,36,56,0.08)] ring-0"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-3 p-0">
        <div className="min-w-0">
          <CardTitle className="truncate text-base">Movie night room</CardTitle>
          <CardDescription className="mt-1 flex items-center gap-1.5 text-xs">
            <LockKeyhole aria-hidden="true" className="size-3.5" />
            Private room preview
          </CardDescription>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">
          Preview
        </span>
      </CardHeader>
<CardContent className="p-0">
  <div
    className="relative flex aspect-video flex-col items-center justify-center gap-3 overflow-hidden rounded-xl bg-player-surface px-6 text-center text-on-player-surface"
    style={{
      backgroundImage: `url('/stream-kwik-logo.png')`, // Yahan apni image ka path ya FastAPI se aane wala URL dalein
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
    }}
  >
    {/* Dark overlay taaki background image ke upar text easily readable rahe */}
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        backgroundColor: "rgba(0, 0, 0, 0.55)",
      }}
    />

    <Clapperboard
      aria-hidden="true"
      className="relative z-10 size-10 text-white/80"
    />
    <div className="relative z-10">
      <p className="font-heading text-lg font-semibold text-white">
        Your room, ready for movie night
      </p>
      <p className="mt-1 text-sm text-white/70">No media connected</p>
    </div>
    <span className="absolute bottom-3 left-3 z-10 rounded-full border border-white/20 bg-black/40 px-3 py-1 text-xs text-white/80">
      Interface preview · Not a live session
    </span>
  </div>
</CardContent>

    </Card>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Brand />
          <nav
            aria-label="Primary"
            className="hidden items-center gap-7 md:flex"
          >
            <a
              href="#how-it-works"
              className="text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
            >
              How it works
            </a>
            <a
              href="#features"
              className="text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#devices"
              className="text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
            >
              Devices
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/login"
              className={buttonVariants({ variant: "ghost", size: "lg" })}
            >
              Log in
            </Link>
            <div className="hidden sm:flex">
              <Link
                href="/rooms/create"
                className={buttonVariants({ size: "lg" })}
              >
                Create a room
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-2 lg:gap-14 lg:py-20">
          <div className="flex flex-col items-start gap-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary-container px-3 py-2 text-sm font-semibold text-on-secondary-container">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-secondary"
              />
              Private rooms for 2–5 people
            </span>
            <h1 className="max-w-2xl font-heading text-[clamp(2.5rem,5vw,3.75rem)] leading-[1.05] font-bold tracking-tight text-foreground">
              Watch together, wherever you are.
            </h1>
            <p className="max-w-xl text-lg leading-7 text-text-secondary">
              Bring your people into a private room for a shared movie night.
              Stream Kwik is building a cross-device experience with room
              controls, chat, reactions, and optional voice.
            </p>
            <div className="flex w-full flex-wrap gap-3">
              <Link
                href="/rooms/create"
                className={buttonVariants({ size: "lg" })}
              >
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
            <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1 text-sm text-on-surface-variant">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck
                  aria-hidden="true"
                  className="size-4 text-secondary"
                />
                Guest access is being built for account-free entry
              </span>
              <span className="inline-flex items-center gap-2">
                <Smartphone
                  aria-hidden="true"
                  className="size-4 text-primary"
                />
                Designed for desktop and mobile
              </span>
            </div>
          </div>
          <RoomPreview />
        </section>

        <section
          id="how-it-works"
          className="scroll-mt-20 border-y border-border bg-surface py-14 sm:py-16"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-foreground">
                A simpler way to plan movie night
              </h2>
              <p className="mt-3 text-base leading-6 text-text-secondary">
                Private rooms, straightforward controls, and an experience
                shaped around watching together.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {steps.map(({ number, icon: Icon, title, description, tone }) => (
                <Card
                  key={number}
                  className="gap-4 rounded-xl border border-border bg-background p-6 shadow-none ring-0"
                >
                  <CardContent className="flex flex-col items-start gap-4 p-0">
                    <span
                      className={`inline-flex size-11 items-center justify-center rounded-lg ${toneClasses[tone]}`}
                    >
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold tracking-widest text-text-secondary">
                        {number}
                      </p>
                      <h3 className="mt-1 font-heading text-xl font-semibold text-foreground">
                        {title}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-on-surface-variant">
                        {description}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section
          id="features"
          className="scroll-mt-20 mx-auto flex max-w-7xl flex-col gap-7 px-4 py-14 sm:px-6 sm:py-16"
        >
          <div className="max-w-2xl">
            <h2 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-foreground">
              Thoughtful details for a shared screen
            </h2>
            <p className="mt-3 text-base leading-6 text-text-secondary">
              Designed for the small moments that make watching together feel
              like being in the same room.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {features.map(
              ({ icon: Icon, title, description, tone, ...feature }) => (
                <Card
                  key={title}
                  id={"id" in feature ? feature.id : undefined}
                  className="scroll-mt-24 flex-row items-start gap-4 rounded-xl border border-border p-5 shadow-none ring-0 sm:p-6"
                >
                  <span
                    className={`inline-flex size-11 shrink-0 items-center justify-center rounded-lg ${toneClasses[tone]}`}
                  >
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <CardContent className="p-0">
                    <CardTitle className="font-heading text-lg font-semibold">
                      {title}
                    </CardTitle>
                    <CardDescription className="mt-1 text-sm leading-6">
                      {description}
                    </CardDescription>
                  </CardContent>
                </Card>
              ),
            )}
          </div>
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-primary-container p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="flex items-start gap-3">
              <MessageCircle
                aria-hidden="true"
                className="mt-1 size-5 shrink-0 text-primary"
              />
              <div>
                <h3 className="font-heading text-xl font-semibold text-on-primary-container">
                  Start with a room, not a setup guide
                </h3>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-on-primary-container/80">
                  The app is in active development. Media delivery, voice, and
                  room services will only be presented as ready when their
                  integrations are verified.
                </p>
              </div>
            </div>
            <Link
              href="/rooms/create"
              className={buttonVariants({ size: "lg", className: "shrink-0" })}
            >
              Explore rooms
              <ArrowRight data-icon="inline-end" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <Image
              src="/stream-kwik-logo.png"
              alt=""
              width={32}
              height={32}
              className="size-8 rounded object-cover"
            />
            <p className="text-sm text-text-secondary">
              Stream Kwik · Private watch-together rooms
            </p>
          </div>
          <a
            href="#how-it-works"
            className="inline-flex min-h-11 items-center text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
          >
            How it works
          </a>
        </div>
      </footer>
    </div>
  );
}
