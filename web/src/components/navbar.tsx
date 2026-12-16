import Link from "next/link";
import { TrainTrack } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-express-navy/10 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-5 px-5 sm:px-8 lg:px-10">
        <Link
          href="/"
          aria-label="RailwayX home"
          className="inline-flex shrink-0 items-center gap-2.5 rounded-sm text-express-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-express-navy text-white">
            <TrainTrack aria-hidden="true" size={19} />
          </span>
          <span className="text-lg font-semibold tracking-tight">RailwayX</span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex items-center gap-3 sm:gap-6"
        >
          <Link
            href="#trip-search"
            className="hidden rounded-sm text-sm font-medium text-express-navy/70 transition hover:text-express-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan md:inline-flex"
          >
            Search trips
          </Link>
          <Link
            href="/bookings"
            className="rounded-sm text-xs font-medium text-express-navy/70 transition hover:text-express-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan sm:text-sm"
          >
            My bookings
          </Link>
          <Link
            href="/login"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-express-navy px-4 text-sm font-medium text-white transition hover:bg-express-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan focus-visible:ring-offset-2"
          >
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
