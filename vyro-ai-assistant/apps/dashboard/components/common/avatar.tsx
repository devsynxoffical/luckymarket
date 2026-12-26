import { cn, initials } from "@/lib/utils";

const TINTS = [
  "bg-[#EDE7FF] text-[#5B2BD6]",
  "bg-[#E0F2FE] text-[#0369A1]",
  "bg-[#FCE7F9] text-[#A21CAF]",
  "bg-[#DCFCE7] text-[#15803D]",
  "bg-[#FFEDD5] text-[#C2410C]",
];

function hash(input: string): number {
  // FNV-1a: spreads similar inputs (phone numbers that differ in one digit) across the tints.
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function Avatar({ name, seed, className }: { name: string | null | undefined; seed?: string; className?: string }) {
  const tint = TINTS[hash(seed ?? name ?? "?") % TINTS.length];
  return (
    <span aria-hidden className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold", tint, className)}>
      {initials(name, "#")}
    </span>
  );
}
