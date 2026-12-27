import Link from "next/link";

export function AppHeader({
  title,
  subtitle,
  backHref,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-[#FDFCF9]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-4">
        {backHref && (
          <Link
            href={backHref}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gray-300 bg-white text-gray-700 shadow-sm transition-all hover:border-honey-300 hover:bg-honey-100 hover:text-honey-700 active:scale-[0.96]"
            aria-label="뒤로 가기"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 19.5 8.25 12l7.5-7.5"
              />
            </svg>
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-honey-600">
            EM Children
          </p>
          <h1 className="truncate text-[21px] font-bold leading-snug text-gray-900">
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-[14px] text-gray-500">{subtitle}</p>
          )}
        </div>
      </div>
    </header>
  );
}
