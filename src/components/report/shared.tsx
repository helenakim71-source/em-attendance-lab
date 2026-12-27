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
      <span className={`text-[14px] font-bold ${rateTextColor(percentage)}`}>
        {formatRate(percentage)}
      </span>
      <span className="text-[13px] font-normal text-gray-500">
        ({present}/{eligible})
      </span>
    </span>
  );
}

export function TalentCell({ total }: { total: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-[14px] font-bold text-gray-700">
      ⭐ {total}
    </span>
  );
}

export function FirstVisitCell({ date }: { date: string | null }) {
  if (!date) return <span className="text-gray-400">-</span>;
  return <span className="whitespace-nowrap text-[13px] font-medium text-gray-600">{date}</span>;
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
    <div className="rounded-2xl border border-gray-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-gray-100 px-3.5 py-3">
        <p className="text-[15px] font-bold text-gray-900">{title}</p>
        {subtitle && <p className="text-[13px] text-gray-500">{subtitle}</p>}
      </div>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function Th({
  children,
  align = "left",
  tight = false,
}: {
  children: React.ReactNode;
  align?: "left" | "right" | "center";
  tight?: boolean;
}) {
  return (
    <th
      className={`whitespace-nowrap ${tight ? "px-2" : "px-3"} py-2.5 text-[13px] font-semibold ${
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
  tight = false,
  className = "",
}: {
  children: React.ReactNode;
  align?: "left" | "right" | "center";
  tight?: boolean;
  className?: string;
}) {
  return (
    <td
      className={`whitespace-nowrap ${tight ? "px-2" : "px-3"} py-2.5 text-[13px] ${
        align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
      } ${className}`}
    >
      {children}
    </td>
  );
}
