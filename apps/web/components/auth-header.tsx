import Link from "next/link";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";

type AuthHeaderProps = {
  actionHref?: string;
  actionLabel?: string;
};

export function AuthHeader({ actionHref, actionLabel }: AuthHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-4">
      <Brand />
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className={buttonVariants({ variant: "ghost", size: "lg" })}
        >
          {actionLabel}
        </Link>
      )}
    </header>
  );
}
