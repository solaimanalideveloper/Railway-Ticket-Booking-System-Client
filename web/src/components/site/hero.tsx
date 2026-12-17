"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Search,
  TrainTrack,
} from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

const journeySteps = ["Search trips", "Choose seats", "Pay in sandbox"];

const sequenceVariants: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.1, delayChildren: 0.08 },
  },
};

const revealVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: "easeOut" },
  },
};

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
  const prefersReducedMotion = useReducedMotion();
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const [minimumDate, setMinimumDate] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const today = getDhakaDate();
    setMinimumDate(today);
    if (date < today) return;

    const params = new URLSearchParams({
      origin: origin.trim(),
      destination: destination.trim(),
      date,
      page: "1",
    });

    startTransition(() => {
      router.push(`/trips?${params.toString()}`);
    });
  };

  const handleSwap = () => {
    setOrigin(destination);
    setDestination(origin);
  };

  const noMotion = prefersReducedMotion === true;

  return (
    <main>
      <section className="overflow-hidden bg-platform-gray">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[0.88fr_1.12fr] lg:gap-16 lg:px-10 lg:py-20">
          <motion.div
            className="max-w-xl"
            variants={sequenceVariants}
            initial={noMotion ? false : "hidden"}
            animate={noMotion ? undefined : "visible"}
          >
            <motion.div
              variants={revealVariants}
              className="inline-flex items-center gap-2 rounded-full border border-express-navy/10 bg-white/80 px-3.5 py-2 text-sm font-medium text-express-navy"
            >
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-journey-cyan"
              />
              Independent booking demo
            </motion.div>

            <motion.h1
              variants={revealVariants}
              className="mt-7 max-w-[13ch] text-4xl font-semibold leading-[1.06] tracking-[-0.045em] text-express-navy sm:text-5xl lg:text-[3.65rem]"
            >
              A clearer start to your next journey.
            </motion.h1>

            <motion.p
              variants={revealVariants}
              className="mt-5 max-w-lg text-base leading-7 text-express-navy/70 sm:text-lg sm:leading-8"
            >
              Search future trips, review seat availability, and continue to a
              hosted sandbox checkout. No real money is collected.
            </motion.p>

            <motion.ol
              variants={revealVariants}
              aria-label="How RailwayX works"
              className="mt-8 grid max-w-lg grid-cols-3"
            >
              {journeySteps.map((step, index) => (
                <li
                  key={step}
                  className={`relative flex flex-col gap-3 ${
                    index < journeySteps.length - 1
                      ? "after:absolute after:left-8 after:right-0 after:top-4 after:h-px after:bg-express-navy/15"
                      : ""
                  }`}
                >
                  <span className="relative z-10 flex size-8 items-center justify-center rounded-full border border-express-navy/15 bg-platform-gray text-xs font-semibold text-express-navy">
                    {index + 1}
                  </span>
                  <span className="max-w-28 text-xs font-medium leading-5 text-express-navy/70 sm:text-sm">
                    {step}
                  </span>
                </li>
              ))}
            </motion.ol>
          </motion.div>

          <div className="relative pb-8 lg:pb-0">
            <motion.figure
              className="relative aspect-[1.38] overflow-hidden rounded-[1.75rem] border border-express-navy/10 bg-[#c6e4df] shadow-[0_24px_70px_-38px_rgba(16,42,67,0.55)] lg:aspect-[1.65]"
              initial={noMotion ? false : { opacity: 0, scale: 0.98 }}
              animate={noMotion ? undefined : { opacity: 1, scale: 1 }}
              transition={{
                duration: noMotion ? 0 : 0.75,
                delay: noMotion ? 0 : 0.12,
                ease: "easeOut",
              }}
              whileHover={noMotion ? undefined : { y: -3 }}
            >
              <Image
                src="/images/river-railway.svg"
                alt="An original illustration of an unbranded passenger train crossing a river bridge"
                fill
                priority
                sizes="(max-width: 1023px) 100vw, 55vw"
                className="object-cover"
              />
              <figcaption className="absolute left-4 top-4 rounded-full border border-white/40 bg-express-navy/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
                Illustrative RailwayX artwork
              </figcaption>
            </motion.figure>

            <motion.div
              id="trip-search"
              className="relative z-10 mx-3 -mt-12 rounded-2xl border border-express-navy/10 bg-white shadow-[0_22px_60px_-28px_rgba(16,42,67,0.45)] sm:mx-6"
              initial={noMotion ? false : { opacity: 0, y: 20 }}
              animate={noMotion ? undefined : { opacity: 1, y: 0 }}
              transition={{
                duration: noMotion ? 0 : 0.6,
                delay: noMotion ? 0 : 0.24,
                ease: "easeOut",
              }}
            >
              <div className="flex items-start gap-3 border-b border-express-navy/10 px-5 py-4 sm:px-6">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-journey-cyan/10 text-express-navy">
                  <TrainTrack aria-hidden="true" size={19} />
                </span>
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-express-navy">
                    Find a train
                  </h2>
                  <p className="mt-0.5 text-sm leading-5 text-express-navy/60">
                    Published trips for a future date
                  </p>
                </div>
              </div>

              <form
                className="space-y-5 p-5 sm:p-6"
                onSubmit={handleSubmit}
                aria-label="Search for a train"
              >
                <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <label
                      htmlFor="trip-origin"
                      className="mb-2 block text-sm font-medium text-express-navy"
                    >
                      From
                    </label>
                    <div className="flex h-11 items-center gap-2.5 rounded-lg border border-express-navy/15 bg-white px-3 transition focus-within:border-journey-cyan focus-within:ring-2 focus-within:ring-journey-cyan/20">
                      <MapPin
                        aria-hidden="true"
                        size={16}
                        className="shrink-0 text-express-navy/45"
                      />
                      <input
                        id="trip-origin"
                        name="origin"
                        type="text"
                        autoComplete="address-level2"
                        placeholder="Enter a city"
                        value={origin}
                        onChange={(event) => setOrigin(event.target.value)}
                        required
                        className="min-w-0 flex-1 bg-transparent text-sm text-express-navy outline-none placeholder:text-express-navy/40"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSwap}
                    aria-label="Swap origin and destination"
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-express-navy/65 transition hover:bg-platform-gray hover:text-express-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan sm:mb-0 sm:size-10 sm:w-10"
                  >
                    <ArrowRight
                      aria-hidden="true"
                      size={16}
                      className="rotate-180"
                    />
                    <span className="sm:sr-only">Swap cities</span>
                  </button>

                  <div className="min-w-0">
                    <label
                      htmlFor="trip-destination"
                      className="mb-2 block text-sm font-medium text-express-navy"
                    >
                      To
                    </label>
                    <div className="flex h-11 items-center gap-2.5 rounded-lg border border-express-navy/15 bg-white px-3 transition focus-within:border-journey-cyan focus-within:ring-2 focus-within:ring-journey-cyan/20">
                      <MapPin
                        aria-hidden="true"
                        size={16}
                        className="shrink-0 text-express-navy/45"
                      />
                      <input
                        id="trip-destination"
                        name="destination"
                        type="text"
                        autoComplete="address-level2"
                        placeholder="Enter a city"
                        value={destination}
                        onChange={(event) =>
                          setDestination(event.target.value)
                        }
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
                  <div className="flex h-11 items-center gap-2.5 rounded-lg border border-express-navy/15 bg-white px-3 transition focus-within:border-journey-cyan focus-within:ring-2 focus-within:ring-journey-cyan/20">
                    <CalendarDays
                      aria-hidden="true"
                      size={16}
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

                <div className="flex flex-col gap-3 border-t border-express-navy/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-5 text-express-navy/60">
                    <span className="block font-semibold text-express-navy">
                      DEMO – NOT VALID FOR TRAVEL
                    </span>
                    Sandbox checkout only. No real money is collected.
                  </p>
                  <Button
                    type="submit"
                    size="lg"
                    disabled={isPending}
                    className="h-11 w-full shrink-0 bg-express-navy px-5 text-white hover:bg-express-navy/90 sm:w-auto"
                  >
                    <Search aria-hidden="true" size={16} />
                    <span>{isPending ? "Searching..." : "Search trips"}</span>
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        </div>
      </section>
    </main>
  );
}
