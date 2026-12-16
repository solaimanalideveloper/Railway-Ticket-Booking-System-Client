"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Search,
  TrainTrack,
} from "lucide-react";
import { Button } from "@/components/ui/button";

function getDhakaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function Hero() {
  const router = useRouter();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState("");
  const [minimumDate, setMinimumDate] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const today = getDhakaDate();
    setMinimumDate(today);
    if (date < today) return;

    const params = new URLSearchParams({
      origin: from.trim(),
      destination: to.trim(),
      date,
      page: "1",
    });

    startTransition(() => {
      router.push(`/trips?${params.toString()}`);
    });
  };

  const handleSwap = () => {
    setFrom(to);
    setTo(from);
  };

  return (
    <main>
      <section className="relative overflow-hidden bg-platform-gray">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-[0.88fr_1.12fr] md:gap-10 lg:gap-16 lg:px-10 lg:py-24">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-express-navy/10 bg-white/80 px-3.5 py-2 text-sm font-medium text-express-navy">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-journey-cyan"
              />
              Independent booking demo
            </div>

            <h1 className="mt-7 max-w-[12ch] text-4xl font-semibold leading-[1.08] tracking-[-0.04em] text-express-navy sm:text-5xl lg:text-[3.6rem]">
              Find your next train, without the guesswork.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-express-navy/75 sm:text-lg sm:leading-8">
              Search upcoming trips, check seat availability, and book through
              a hosted sandbox checkout.
            </p>

            <ol
              aria-label="How RailwayX works"
              className="mt-9 grid max-w-lg grid-cols-3"
            >
              {[
                { label: "Search trips", icon: Search },
                { label: "Choose seats", icon: TrainTrack },
                { label: "Pay in sandbox", icon: ArrowRight },
              ].map(({ label, icon: Icon }, index) => (
                <li
                  key={label}
                  className={`relative flex flex-col gap-3 ${
                    index < 2
                      ? "after:absolute after:left-8 after:right-0 after:top-4 after:h-px after:bg-express-navy/15"
                      : ""
                  }`}
                >
                  <span className="relative z-10 flex size-8 items-center justify-center rounded-full border border-express-navy/15 bg-platform-gray text-express-navy">
                    <Icon aria-hidden="true" size={15} />
                  </span>
                  <span className="max-w-24 text-xs font-medium leading-5 text-express-navy/75 sm:text-sm">
                    {label}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div
            id="trip-search"
            className="scroll-mt-24 rounded-2xl border border-express-navy/10 bg-white shadow-[0_18px_55px_-35px_rgba(16,42,67,0.5)]"
          >
            <div className="flex items-start gap-4 border-b border-express-navy/10 px-5 py-5 sm:px-7 sm:py-6">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-journey-cyan/10 text-express-navy">
                <TrainTrack aria-hidden="true" size={20} />
              </div>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-express-navy">
                  Search trips
                </h2>
                <p className="mt-1 text-sm leading-5 text-express-navy/65">
                  Find published trips for a future date.
                </p>
              </div>
            </div>

            <form
              className="space-y-6 p-5 sm:p-7"
              onSubmit={handleSubmit}
              aria-label="Search for a train"
            >
              <div className="grid items-end gap-3 lg:grid-cols-[minmax(0,1fr)_44px_minmax(0,1fr)]">
                <div className="min-w-0">
                  <label
                    htmlFor="trip-origin"
                    className="mb-2 block text-sm font-medium text-express-navy"
                  >
                    From
                  </label>
                  <div className="flex h-12 items-center gap-3 rounded-lg border border-express-navy/15 bg-white px-3.5 transition focus-within:border-journey-cyan focus-within:ring-2 focus-within:ring-journey-cyan/20">
                    <MapPin
                      aria-hidden="true"
                      size={17}
                      className="shrink-0 text-express-navy/45"
                    />
                    <input
                      id="trip-origin"
                      name="origin"
                      type="text"
                      autoComplete="address-level2"
                      placeholder="Enter a city"
                      value={from}
                      onChange={(event) => setFrom(event.target.value)}
                      required
                      className="min-w-0 flex-1 bg-transparent text-sm text-express-navy outline-none placeholder:text-express-navy/40"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label="Swap origin and destination"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-express-navy/65 transition hover:bg-platform-gray hover:text-express-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan lg:mb-0 lg:size-11 lg:w-11"
                >
                  <ArrowRight
                    aria-hidden="true"
                    size={17}
                    className="rotate-180"
                  />
                  <span className="lg:sr-only">Swap cities</span>
                </button>

                <div className="min-w-0">
                  <label
                    htmlFor="trip-destination"
                    className="mb-2 block text-sm font-medium text-express-navy"
                  >
                    To
                  </label>
                  <div className="flex h-12 items-center gap-3 rounded-lg border border-express-navy/15 bg-white px-3.5 transition focus-within:border-journey-cyan focus-within:ring-2 focus-within:ring-journey-cyan/20">
                    <MapPin
                      aria-hidden="true"
                      size={17}
                      className="shrink-0 text-express-navy/45"
                    />
                    <input
                      id="trip-destination"
                      name="destination"
                      type="text"
                      autoComplete="address-level2"
                      placeholder="Enter a city"
                      value={to}
                      onChange={(event) => setTo(event.target.value)}
                      required
                      className="min-w-0 flex-1 bg-transparent text-sm text-express-navy outline-none placeholder:text-express-navy/40"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="trip-date"
                  className="mb-2 block text-sm font-medium text-express-navy"
                >
                  Departure date
                </label>
                <div className="flex h-12 items-center gap-3 rounded-lg border border-express-navy/15 bg-white px-3.5 transition focus-within:border-journey-cyan focus-within:ring-2 focus-within:ring-journey-cyan/20">
                  <CalendarDays
                    aria-hidden="true"
                    size={17}
                    className="shrink-0 text-express-navy/45"
                  />
                  <input
                    id="trip-date"
                    name="date"
                    type="date"
                    min={minimumDate || undefined}
                    value={date}
                    onFocus={() => setMinimumDate(getDhakaDate())}
                    onChange={(event) => setDate(event.target.value)}
                    required
                    className="min-w-0 flex-1 bg-transparent text-sm text-express-navy outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-4 border-t border-express-navy/10 pt-5 lg:flex-row lg:items-center lg:justify-between">
                <p className="max-w-xs text-xs leading-5 text-express-navy/60">
                  <span className="block font-semibold text-express-navy">
                    DEMO – NOT VALID FOR TRAVEL
                  </span>
                  Sandbox checkout only. No real money is collected.
                </p>
                <Button
                  type="submit"
                  size="lg"
                  disabled={isPending}
                  className="h-12 w-full shrink-0 bg-express-navy px-6 text-white hover:bg-express-navy/90 lg:w-auto"
                >
                  <span>{isPending ? "Searching..." : "Search trips"}</span>
                  <ArrowRight aria-hidden="true" size={16} />
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}
