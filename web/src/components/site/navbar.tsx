import Link from "next/link";
import { Ticket, TrainTrack } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-express-navy/10 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-2 px-5 sm:gap-5 sm:px-8 lg:px-10">
        <Link
          href="/"
          aria-label="RailwayX home"
          className="inline-flex shrink-0 items-center gap-3 rounded-sm text-express-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-express-navy text-white">
            <TrainTrack aria-hidden="true" size={20} />
          </span>
          <span>
            <span className="block text-lg font-semibold leading-5 tracking-tight">
              RailwayX
            </span>
            <span className="mt-1 hidden text-[11px] leading-3 text-express-navy/55 sm:block">
              Independent booking demo
            </span>
          </span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex shrink-0 items-center gap-2 sm:gap-7"
        >
          <Link
            href="#trip-search"
            className="hidden rounded-sm text-sm font-medium text-express-navy/65 transition-colors hover:text-journey-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan md:inline-flex"
          >
            Search trips
          </Link>
          <Link
            href="/bookings"
            aria-label="My bookings"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-express-navy/65 transition-colors hover:text-journey-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan sm:size-auto sm:rounded-sm"
          >
            <Ticket aria-hidden="true" size={18} className="sm:hidden" />
            <span className="hidden whitespace-nowrap text-sm font-medium sm:inline">
              My bookings
            </span>
          </Link>
          <Link
            href="/login"
            className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-express-navy px-3 text-sm font-medium text-white shadow-sm transition hover:bg-express-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan focus-visible:ring-offset-2 sm:px-5"
          >
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
