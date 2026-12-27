"use client";
import { createContext } from "react";
export const CardLayout = createContext({ list: false, compact: false, sidebar: false });
type Trait = "family" | "facet" | "purpose";
export const TraitFilters = createContext<{
  selected: Record<Trait, string[]>;
  highlighted: (label: string) => boolean;
  flip: (field: Trait, id: string) => void;
} | null>(null);
