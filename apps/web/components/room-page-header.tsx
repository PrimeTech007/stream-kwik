import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";

type RoomPageHeaderProps = {
  backHref: string;
  backLabel: string;
};

export function RoomPageHeader({ backHref, backLabel }: RoomPageHeaderProps) {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Brand />
        <Link
          href={backHref}
          className={buttonVariants({ variant: "ghost", size: "lg" })}
        >
          <ArrowLeft data-icon="inline-start" />
          {backLabel}
        </Link>
      </div>
    </header>
  );
}
