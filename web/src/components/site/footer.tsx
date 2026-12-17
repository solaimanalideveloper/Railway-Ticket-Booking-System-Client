import Link from "next/link";
import {
  TrainTrack,
  Mail,
  Phone,
  Share2,
  X,
  AtSign,
} from "lucide-react";
const socialLinks = [
  { label: "Facebook", href: "#", Icon: Share2 },
  { label: "X", href: "#", Icon: X },
  { label: "Instagram", href: "#", Icon: AtSign },
] as const;

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "Train Routes", href: "#" },
  { label: "My Bookings", href: "/bookings" },
  { label: "About Us", href: "#" },
  { label: "Contact Us", href: "#" },
] as const;

const supportLinks = [
  { label: "Help Center", href: "#" },
  { label: "Booking Guide", href: "#" },
  { label: "Cancellation Policy", href: "#" },
  { label: "Refund Policy", href: "#" },
  { label: "FAQs", href: "#" },
] as const;

const contactItems = [
  {
    Icon: Mail,
    label: "support@railwayx.example",
    href: "mailto:support@railwayx.example",
    title: "Customer support",
  },
  {
    Icon: Phone,
    label: "+880 1000 000000",
    href: "tel:+8801000000000",
    title: "Customer support",
  },
] as const;

const bottomLinks = [
  { label: "Privacy Policy", href: "#" },
  { label: "Terms & Conditions", href: "#" },
] as const;

export function Footer() {
  return (
    <footer
      aria-label="Site footer"
      className="border-t border-white/5 bg-express-navy text-white"
    >
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-4 lg:gap-16">
          {/* Brand */}
          <div>
            <Link
              href="/"
              aria-label="RailwayX home"
              className="inline-flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan focus-visible:rounded-sm"
            >
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white"
              >
                <TrainTrack aria-hidden="true" size={20} />
              </span>
              <span className="block text-lg font-semibold leading-5 tracking-tight">
                RailwayX
              </span>
            </Link>
            <p className="mt-5 max-w-[28ch] text-sm leading-6 text-white/70">
              Convenient online train ticket booking across Bangladesh. Search
              routes, reserve seats, and confirm your journey in a few taps.
            </p>
            <div className="mt-8 flex gap-3">
              {socialLinks.map((link) => {
                const Icon = link.Icon;
                return (
                  <a
                    key={link.label}
                    href={link.href}
                    aria-label={link.label}
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-journey-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan"
                  >
                    <Icon aria-hidden="true" size={18} />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h2 className="mb-6 text-sm font-semibold tracking-tight text-white">
              Quick links
            </h2>
            {quickLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                aria-current={link.href === "/" ? "page" : undefined}
                className="mb-2.5 block text-sm text-white/70 transition-colors hover:text-journey-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan focus-visible:rounded-sm"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Passenger Support */}
          <div>
            <h2 className="mb-6 text-sm font-semibold tracking-tight text-white">
              Passenger support
            </h2>
            {supportLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="mb-2.5 block text-sm text-white/70 transition-colors hover:text-journey-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan focus-visible:rounded-sm"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Contact Information */}
          <div>
            <h2 className="mb-6 text-sm font-semibold tracking-tight text-white">
              Contact us
            </h2>
            {contactItems.map((item) => {
              const Icon = item.Icon;
              return (
                <div key={item.label} className="flex items-start gap-3 mb-4">
                  <Icon
                    aria-hidden="true"
                    className="shrink-0 size-5 mt-0.5 text-journey-cyan"
                  />
                  <div className="leading-5">
                    <a
                      href={item.href}
                      className="text-sm text-white/80 transition-colors hover:text-journey-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-journey-cyan"
                    >
                      {item.label}
                    </a>
                    <p className="mt-0.5 text-xs text-white/50 leading-4">
                      {item.title}
                    </p>
                  </div>
                </div>
              );
            })}
            <p className="mt-6 text-xs text-white/50 leading-5">
              Need help with a Bangladesh Railway booking? Reach our support
              team and we will get you on the right train.
            </p>
          </div>
        </div>

        {/* Bottom bar */}
        <div
          className="mt-16 border-t border-white/10 pt-10 sm:flex sm:items-center sm:justify-between sm:gap-4"
        >
          <p className="text-xs text-white/50">
            © 2026 RailwayX. All rights reserved.
          </p>
          <div className="mt-6 flex flex-wrap gap-6 text-xs sm:mt-0">
            {bottomLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-white/60 transition-colors hover:text-journey-cyan"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
