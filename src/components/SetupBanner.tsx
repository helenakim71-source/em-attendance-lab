import Link from "next/link";

export function SetupBanner() {
  return (
    <div className="mx-4 mt-4 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-[14px] text-gray-700">
      <p className="font-semibold text-gray-900">설정이 필요해요</p>
      <ol className="mt-2 list-decimal space-y-1 pl-4 text-gray-600">
        <li>
          <code className="rounded border border-gray-200 bg-white px-1">.env.local</code>에{" "}
          <code className="rounded border border-gray-200 bg-white px-1">anon key</code>를 넣어 주세요
          (Supabase → Settings → API)
        </li>
        <li>
          SQL Editor에서{" "}
          <code className="rounded border border-gray-200 bg-white px-1">supabase/schema.sql</code>을
          실행해 주세요
        </li>
      </ol>
      <Link
        href="https://supabase.com/dashboard/project/wiwuatjbilylliinzruq/settings/api"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-block font-semibold text-honey-700 underline underline-offset-2"
      >
        Supabase API 설정 열기 →
      </Link>
    </div>
  );
}
