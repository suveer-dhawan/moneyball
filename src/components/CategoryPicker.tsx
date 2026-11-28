"use client";

import { useState, useMemo } from "react";
import { Search } from "lucide-react";
import { hasCategoryGroup, getCategoryGroup, getCategorySubLabel } from "@/lib/categoryGroups";
import type { Category } from "@/lib/types";
import Sheet from "./Sheet";
import EmptyState from "./EmptyState";
import ListGroup from "./ListGroup";

interface CategoryPickerProps {
  open: boolean;
  categories: Category[];
  onSelect: (name: string) => void;
  onClose: () => void;
}

export default function CategoryPicker({ open, categories, onSelect, onClose }: CategoryPickerProps) {
  const [search, setSearch] = useState("");
  const [wasOpen, setWasOpen] = useState(open);

  // Start each opening with an empty search.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSearch("");
  }

  const grouped = useMemo(() => {
    if (search.trim()) {
      const q = search.toLowerCase();
      const results = categories.filter((c) => c.name.toLowerCase().includes(q));
      return [{ header: "Results", items: results }];
    }

    const groups: Record<string, Category[]> = {};
    for (const cat of categories) {
      const key = hasCategoryGroup(cat.name) ? getCategoryGroup(cat.name) : "Other";
      if (!groups[key]) groups[key] = [];
      groups[key].push(cat);
    }

    const keys = Object.keys(groups).sort((a, b) => {
      if (a === "Other") return 1;
      if (b === "Other") return -1;
      return a.localeCompare(b);
    });

    return keys.map((key) => ({ header: key, items: groups[key] }));
  }, [categories, search]);

  const isFlat = search.trim() !== "";

  const handleSelect = (name: string) => {
    onSelect(name);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="All categories" className="h-[70dvh]">
      <div className="shrink-0 px-4 pb-3">
        <label className="flex min-h-10 items-center gap-2 rounded-xl bg-surface-card px-3 focus-within:ring-2 focus-within:ring-focus-ring">
          <Search size={16} aria-hidden="true" className="shrink-0 text-fg-muted" />
          <input
            type="search"
            aria-label="Search categories"
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-[16px] text-fg-base outline-none placeholder:text-fg-muted"
          />
        </label>
      </div>

      <div className="overflow-y-auto overscroll-contain px-4 pb-8">
        {grouped.map(({ header, items }) => items.length > 0 && (
          <section key={header} className="mb-5">
            <h3 className="mb-2 px-1 text-[13px] font-medium text-fg-secondary">{header}</h3>
            <ListGroup>
              {items.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(cat.name)}
                    className="flex min-h-12 w-full items-center px-4 text-left text-base text-fg-base transition-colors active:bg-pressed"
                  >
                    {!isFlat && header !== "Other" ? getCategorySubLabel(cat.name) : cat.name}
                  </button>
                </li>
              ))}
            </ListGroup>
          </section>
        ))}
        {grouped.every((g) => g.items.length === 0) && (
          <EmptyState title="No matching categories" hint="Add new categories in Settings." />
        )}
      </div>
    </Sheet>
  );
}
