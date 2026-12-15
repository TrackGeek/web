import { type ClassValue, clsx } from "clsx";
import type { ChangeEvent, KeyboardEvent } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const NON_INTEGER_KEYS = [".", ",", "e", "E", "+", "-"];

export function blockNonIntegerKeys(event: KeyboardEvent<HTMLInputElement>) {
  if (NON_INTEGER_KEYS.includes(event.key)) {
    event.preventDefault();
  }
}

export function toIntegerValue(value: string): string {
  return value.split(/[.,]/)[0].replace(/[^0-9]/g, "");
}

export function registerInteger<T extends string>(field: UseFormRegisterReturn<T>) {
  return {
    ...field,
    step: 1,
    onKeyDown: blockNonIntegerKeys,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      event.target.value = toIntegerValue(event.target.value);
      return field.onChange(event);
    },
  };
}

export function franchiseSlug(id: number, name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug ? `${id}-${slug}` : String(id);
}

const NAME_SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv", "v"]);

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter() : null;

function firstGrapheme(word: string): string {
  const first = segmenter ? (segmenter.segment(word)[Symbol.iterator]().next().value?.segment ?? "") : [...word][0];

  return (first ?? "").toLocaleUpperCase();
}

export function getInitialsFromName(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const meaningful = words.filter(
    (word, index) => index === 0 || !NAME_SUFFIXES.has(word.replace(/\./g, "").toLowerCase()),
  );

  if (meaningful.length === 0) return "";
  if (meaningful.length === 1) return firstGrapheme(meaningful[0]);

  return firstGrapheme(meaningful[0]) + firstGrapheme(meaningful[meaningful.length - 1]);
}

export function safeExternalUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value, "https://placeholder.invalid");
    return url.protocol === "http:" || url.protocol === "https:" ? value : undefined;
  } catch {
    return undefined;
  }
}

export function cssUrl(value: string): string {
  return `url("${value.replace(/["\\\n\r]/g, (char) => encodeURIComponent(char))}")`;
}
