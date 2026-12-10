import Image from "next/image";
import Link from "next/link";

export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md focus-visible:outline-none"
      aria-label="Stream Kwik home"
    >
      <Image
        src="/stream-kwik-logo.png"
        alt="Stream Kwik logo"
        width={44}
        height={44}
        className="size-11 rounded-md object-contain"
      />
      <span className="font-heading text-xl font-semibold text-foreground">
        Stream Kwik
      </span>
    </Link>
  );
}
