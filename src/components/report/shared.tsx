import { formatRate, rateTextColor } from "@/lib/attendance";

export function RateBadge({
  percentage,
  present,
  eligible,
}: {
  percentage: number | null;
  present: number;
  eligible: number;
}) {
  return (
    <span className="inline-flex items-baseline justify-end gap-1 whitespace-nowrap">
      <span className={`text-xs font-bold ${rateTextColor(percentage)}`}>
        {formatRate(percentage)}
      </span>
      <span className="text-[10px] font-normal text-stone-400">
        ({present}/{eligible})
      </span>
    </span>
  );
}

export function TalentCell({ total }: { total: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-xs font-bold text-amber-700">
      ⭐ {total}
    </span>
  );
}

export function FirstVisitCell({ date }: { date: string | null }) {
  if (!date) return <span className="text-stone-300">-</span>;
  return <span className="whitespace-nowrap text-[11px] font-medium text-sky-700">{date}</span>;
}

export function TableShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-white shadow-sm ring-1 ring-stone-200/60">
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-stone-100 px-3 py-2.5">
        <p className="text-sm font-semibold text-stone-700">{title}</p>
        {subtitle && <p className="text-[11px] text-stone-400">{subtitle}</p>}
      </div>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function Th({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right" | "center";
}) {
  return (
    <th
      className={`whitespace-nowrap px-3 py-2 font-semibold ${
        align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  align = "left",
  className = "",
}: {
  children: React.ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
}) {
  return (
    <td
      className={`whitespace-nowrap px-3 py-2 ${
        align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
      } ${className}`}
    >
      {children}
    </td>
  );
}
