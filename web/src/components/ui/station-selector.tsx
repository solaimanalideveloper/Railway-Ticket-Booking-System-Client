"use client";

import { useState, useCallback, useRef } from "react";
import { ChevronDown, MapPin } from "lucide-react";

const BANGLADESH_STATIONS = [
  { name: "Dhaka", code: "DAC", bn: "ঢাকা" },
  { name: "Chattogram", code: "CGP", bn: "চট্টগ্রাম" },
  { name: "Sylhet", code: "ZYL", bn: "সিলেট" },
  { name: "Khulna", code: "KHL", bn: "খুলনা" },
  { name: "Rajshahi", code: "RSH", bn: "রাজশাহী" },
  { name: "Barishal", code: "BHS", bn: "বরিশাল" },
  { name: "Rangpur", code: "RGP", bn: "রংপুর" },
  { name: "Mymensingh", code: "MYM", bn: "ময়মনসিংহ" },
  { name: "Comilla", code: "CLA", bn: "কুমিল্লা" },
  { name: "Narayanganj", code: "NGJ", bn: "নারায়ণগঞ্জ" },
  { name: "Gazipur", code: "GZP", bn: "গাজীপুর" },
  { name: "Jessore", code: "JSR", bn: "যশোর" },
  { name: "Bogra", code: "BGA", bn: "বগুড়া" },
  { name: "Dinajpur", code: "DJP", bn: "দিনাজপুর" },
  { name: "Saidpur", code: "SPD", bn: "সৈয়দপুর" },
];

interface StationSelectorProps {
  label: string;
  value: string;
  onChange: (station: { name: string; code: string; bn: string } | null) => void;
  placeholder?: string;
  required?: boolean;
}

export function StationSelector({
  label,
  value,
  onChange,
  placeholder = "Select a station",
  required = false,
}: StationSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const selected = BANGLADESH_STATIONS.find((s) => s.name === value);
  const filtered = BANGLADESH_STATIONS.filter(
    (s) =>
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.bn.includes(query) ||
      s.code.toLowerCase().includes(query.toLowerCase()),
  );

  const select = useCallback(
    (station: { name: string; code: string; bn: string }) => {
      onChange(station);
      setQuery("");
      setOpen(false);
      setHighlighted(0);
      inputRef.current?.focus();
    },
    [onChange],
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setQuery("");
        setHighlighted(0);
        setOpen(true);
      }
      return;
    }
    if (filtered.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((p) => (p + 1) % filtered.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((p) => (p - 1 + filtered.length) % filtered.length);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[highlighted]) select(filtered[highlighted]);
      return;
    }
  };

  return (
    <div className="relative w-full" data-slot="station-selector">
      <label
        htmlFor="station-select"
        className="text-sm font-medium text-foreground mb-1.5 block"
      >
        {label}
      </label>

      <div className="relative w-full">
        <input
          ref={inputRef}
          id="station-select"
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls="station-list"
          value={open ? query : selected ? `${selected.name} (${selected.code})` : ""}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlighted(0);
            setOpen(true);
          }}
          onFocus={() => {
            setQuery("");
            setHighlighted(0);
            setOpen(true);
          }}
          onBlur={() => {
            // delay so click on menu item registers
            setTimeout(() => setOpen(false), 150);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          required={required}
          className="w-full px-4 py-3 text-sm leading-none rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        />
        <MapPin className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
        <ChevronDown
          className={`absolute right-3 top-1/2 -translate-y-1/2 size-4 transition-transform ${
            open ? "rotate-180" : ""
          } text-muted-foreground pointer-events-none`}
        />
      </div>

      {open && filtered.length > 0 && (
        <ul
          ref={menuRef}
          id="station-list"
          role="listbox"
          className="absolute z-50 mt-1 w-full max-h-60 overflow-auto rounded-lg border border-input bg-background text-foreground shadow-lg focus:outline-none"
        >
          {filtered.map((station, index) => {
            const active = index === highlighted;
            return (
              <li
                key={station.code}
                role="option"
                aria-selected={active}
                id={`station-${station.code}`}
                onClick={() => select(station)}
                onMouseMove={() => setHighlighted(index)}
                className={`cursor-pointer select-none py-2.5 px-4 text-sm ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                <div className="font-medium">{station.name}</div>
                <div className="text-xs text-muted-foreground">
                  <span className="font-bangla">{station.bn}</span>{" · "}
                  {station.code}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
