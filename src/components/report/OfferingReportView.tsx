import { formatCurrency, formatMonthDay } from "@/lib/dates";
import { offeringAverages, type OfferingSummary, type ReportData } from "@/lib/report";
import { TableShell, Td, Th } from "./shared";

function formatWon(value: number | null): string {
  if (value === null) return "기록 없음";
  return `${value.toLocaleString("ko-KR")}원`;
}

function formatCount(value: number | null, suffix = "명"): string {
  if (value === null) return "기록 없음";
  return `${value}${suffix}`;
}

export function OfferingReportView({ data }: { data: ReportData }) {
  const offering: OfferingSummary = data.offering;
  const averages = offeringAverages(offering);

  return (
    <div className="space-y-3">
      {/* 연간 총합계 카드 */}
      <div className="rounded-2xl border border-butter-200 bg-butter-100 p-4">
        <p className="text-[13px] font-bold text-ink-soft">
          {data.year}년 연간 헌금 총합계
        </p>
        <p className="mt-1 text-[26px] font-bold text-gray-900">
          {formatCurrency(offering.totalOffering)}
        </p>
        <p className="mt-1.5 text-[13px] text-ink-soft">
          헌금 기록 {offering.offeringWeekCount}주 · {offering.rangeStart ?? "-"} ~{" "}
          {offering.rangeEnd ?? "-"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-3.5 text-center">
          <p className="text-[13px] font-semibold text-gray-500">헌금 월평균</p>
          <p className="mt-1 text-[17px] font-bold text-gray-900">
            {offering.offeringMonthAvg === null
              ? "-"
              : formatCurrency(offering.offeringMonthAvg)}
          </p>
          <p className="text-[13px] text-gray-500">
            기록 있는 {offering.offeringMonthCount}개월 기준
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-3.5 text-center">
          <p className="text-[13px] font-semibold text-gray-500">주간 평균 출석</p>
          <p className="mt-1 text-[17px] font-bold text-gray-900">
            {offering.weeklyAvgAttendance === null
              ? "-"
              : `${offering.weeklyAvgAttendance}명`}
          </p>
          <p className="text-[13px] text-gray-500">
            출석 기록 {offering.attendanceWeekCount}주 · 학생+교사
          </p>
        </div>
      </div>

      {/* 월별 헌금 · 평균 출석 */}
      <TableShell title="월별 헌금 · 주간 평균 출석">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-gray-50 text-[13px] text-gray-500">
            <tr>
              <Th tight>월</Th>
              <Th tight align="right">주간 평균</Th>
              <Th tight align="right">월별 헌금</Th>
              <Th tight align="right">헌금 주</Th>
              <Th tight align="right">출석 주</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {offering.months.map((m) => (
              <tr key={m.month}>
                <Td tight className="font-semibold text-gray-700">{m.monthLabel}</Td>
                <Td tight align="right" className={m.avgAttendance === null ? "text-gray-400" : "text-gray-700"}>
                  {formatCount(m.avgAttendance)}
                </Td>
                <Td tight align="right" className={m.offering === null ? "text-gray-400" : "font-medium text-gray-700"}>
                  {formatWon(m.offering)}
                </Td>
                <Td tight align="right" className={m.offering === null ? "text-gray-400" : "text-gray-700"}>
                  {m.offering === null ? "-" : `${m.offeringWeeks}주`}
                </Td>
                <Td tight align="right" className={m.attendanceWeeks === 0 ? "text-gray-400" : "text-gray-700"}>
                  {m.attendanceWeeks === 0 ? "-" : `${m.attendanceWeeks}주`}
                </Td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-gray-300 bg-gray-50 text-[13px]">
            <tr>
              <Td tight className="font-bold text-gray-700">합계</Td>
              <Td tight align="right" className="font-bold text-gray-700">
                월평균 {averages.monthlyAvgAttendance === null ? "-" : `${averages.monthlyAvgAttendance}명`}
              </Td>
              <Td tight align="right" className="font-bold text-gray-800">
                {formatWon(offering.totalOffering)}
              </Td>
              <Td tight align="right" className="font-semibold text-gray-600">
                {offering.offeringWeekCount}주
              </Td>
              <Td tight align="right" className="font-semibold text-gray-600">
                {offering.attendanceWeekCount}주
              </Td>
            </tr>
          </tfoot>
        </table>
      </TableShell>

      {/* 주별 헌금 내역 */}
      <TableShell
        title={`주별 헌금 내역 (${offering.weeks.length}주)`}
        subtitle={`${offering.rangeStart ?? "-"} ~ ${offering.rangeEnd ?? "-"}`}
      >
        <table className="w-full text-left text-[13px]">
          <thead className="bg-gray-50 text-[13px] text-gray-500">
            <tr>
              <Th tight align="center">주차</Th>
              <Th tight>주일</Th>
              <Th tight align="right">학생</Th>
              <Th tight align="right">교사</Th>
              <Th tight align="right">총 출석</Th>
              <Th tight align="right">헌금</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {offering.weeks.map((w) => (
              <tr key={w.weekDate}>
                <Td tight align="center" className="text-gray-500">
                  {w.weekNo}
                </Td>
                <Td tight className="font-medium text-gray-700">
                  {formatMonthDay(w.weekDate, data.year)}
                </Td>
                <Td tight align="right" className={w.studentPresent === null ? "text-gray-400" : ""}>
                  {w.studentPresent ?? "-"}
                </Td>
                <Td tight align="right" className={w.teacherPresent === null ? "text-gray-400" : ""}>
                  {w.teacherPresent ?? "-"}
                </Td>
                <Td tight align="right" className="font-bold text-gray-800">
                  {w.totalPresent ?? "-"}
                </Td>
                <Td tight align="right" className={w.offering === null ? "text-gray-400" : "font-medium text-gray-700"}>
                  {w.offering === null ? "기록 없음" : formatWon(w.offering)}
                </Td>
              </tr>
            ))}
            {offering.weeks.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-gray-500">
                  {data.year}년 헌금·출석 기록이 없어요.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="border-t-2 border-gray-300 bg-gray-50 text-[13px]">
            <tr>
              <Td tight align="center" className="font-bold text-gray-700">
                합계
              </Td>
              <Td tight className="text-gray-400">
                —
              </Td>
              <Td tight align="right" className="text-gray-400">
                —
              </Td>
              <Td tight align="right" className="text-gray-400">
                —
              </Td>
              <Td tight align="right" className="font-semibold text-gray-600">
                평균 {averages.totalAvg === null ? "-" : `${averages.totalAvg}명`}
              </Td>
              <Td tight align="right" className="font-bold text-gray-800">
                {formatWon(offering.totalOffering)}
              </Td>
            </tr>
          </tfoot>
        </table>
        <p className="border-t border-gray-100 px-2 py-2 text-[13px] text-gray-500">
          주간 평균 출석 · 학생 {averages.studentAvg === null ? "-" : `${averages.studentAvg}명`} · 교사{" "}
          {averages.teacherAvg === null ? "-" : `${averages.teacherAvg}명`} · 총{" "}
          {averages.totalAvg === null ? "-" : `${averages.totalAvg}명`}
        </p>
      </TableShell>

      <p className="px-1.5 text-[13px] leading-relaxed text-gray-500">
        ※ 기록 없는 달은 &apos;기록 없음&apos;(0원 아님, 월평균 제외) · 엑셀에는 명단(정규 A~E·방문 G)·헌금 2개 시트가 담겨요
      </p>
    </div>
  );
}
