import { formatCurrency } from "@/lib/dates";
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
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 p-4 text-white shadow-lg shadow-amber-200/40">
          <p className="text-xs font-medium text-amber-100">
            {data.year}년 연간 헌금 총합계
          </p>
          <p className="mt-1 text-2xl font-bold">{formatCurrency(offering.totalOffering)}</p>
          <p className="mt-1 text-[11px] text-amber-100/90">
            헌금 기록 {offering.offeringWeekCount}주 · {offering.rangeStart ?? "-"} ~{" "}
            {offering.rangeEnd ?? "-"}
          </p>
        </div>
        <div className="rounded-xl bg-white p-3 text-center shadow-sm ring-1 ring-stone-200/60">
          <p className="text-[11px] font-medium text-stone-400">헌금 기록 월평균</p>
          <p className="mt-0.5 text-base font-bold text-stone-800">
            {offering.offeringMonthAvg === null
              ? "-"
              : formatCurrency(offering.offeringMonthAvg)}
          </p>
          <p className="text-[10px] text-stone-400">
            기록 있는 {offering.offeringMonthCount}개월 기준
          </p>
        </div>
        <div className="rounded-xl bg-white p-3 text-center shadow-sm ring-1 ring-stone-200/60">
          <p className="text-[11px] font-medium text-stone-400">주간 평균 출석</p>
          <p className="mt-0.5 text-base font-bold text-stone-800">
            {offering.weeklyAvgAttendance === null
              ? "-"
              : `${offering.weeklyAvgAttendance}명`}
          </p>
          <p className="text-[10px] text-stone-400">
            출석 기록 {offering.attendanceWeekCount}주 · 학생+교사
          </p>
        </div>
      </div>

      {/* 월별 헌금·평균 출석 */}
      <TableShell title="월별 헌금 · 주간 평균 출석" subtitle="기록 없는 달은 기록 없음">
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="bg-stone-50 text-[11px] text-stone-500">
            <tr>
              <Th>월</Th>
              <Th align="right">주간 평균 출석</Th>
              <Th align="right">월별 헌금</Th>
              <Th align="right">헌금 기록 주수</Th>
              <Th align="right">출석 기록 주수</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {offering.months.map((m) => (
              <tr key={m.month}>
                <Td className="font-semibold text-stone-700">{m.monthLabel}</Td>
                <Td align="right" className={m.avgAttendance === null ? "text-stone-300" : "text-stone-700"}>
                  {formatCount(m.avgAttendance)}
                </Td>
                <Td align="right" className={m.offering === null ? "text-stone-300" : "font-medium text-stone-700"}>
                  {formatWon(m.offering)}
                </Td>
                <Td align="right" className={m.offering === null ? "text-stone-300" : "text-stone-700"}>
                  {m.offering === null ? "-" : `${m.offeringWeeks}주`}
                </Td>
                <Td align="right" className={m.attendanceWeeks === 0 ? "text-stone-300" : "text-stone-700"}>
                  {m.attendanceWeeks === 0 ? "-" : `${m.attendanceWeeks}주`}
                </Td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-stone-300 bg-stone-50 text-xs">
            <tr>
              <Td className="font-bold text-stone-700">합계</Td>
              <Td align="right" className="font-bold text-stone-700">
                월평균 {averages.monthlyAvgAttendance === null ? "-" : `${averages.monthlyAvgAttendance}명`}
              </Td>
              <Td align="right" className="font-bold text-stone-800">
                {formatWon(offering.totalOffering)}
              </Td>
              <Td align="right" className="font-semibold text-stone-600">
                {offering.offeringWeekCount}주
              </Td>
              <Td align="right" className="font-semibold text-stone-600">
                {offering.attendanceWeekCount}주
              </Td>
            </tr>
            <tr>
              <Td className="font-bold text-stone-700">월평균</Td>
              <Td align="right" className="text-stone-500">
                —
              </Td>
              <Td align="right" className="font-bold text-stone-800">
                {formatWon(offering.offeringMonthAvg)}
              </Td>
              <Td align="right" className="text-stone-500">
                —
              </Td>
              <Td align="right" className="text-stone-500">
                —
              </Td>
            </tr>
          </tfoot>
        </table>
      </TableShell>

      <p className="px-1 text-[11px] leading-relaxed text-stone-400">
        ※ 기록 없는 달(헌금 0건)은 0원으로 계산하지 않고 &apos;기록 없음&apos;으로 표시해
        월평균에서 빼요. 월평균 헌금은 기록 있는 달만, 월평균 출석은 출석 기록이 있는 달만
        평균했어요.
      </p>

      {/* 주별 헌금 내역 */}
      <TableShell
        title={`주별 헌금 · 출석 내역 (${offering.weeks.length}주)`}
        subtitle={`${offering.rangeStart ?? "-"} ~ ${offering.rangeEnd ?? "-"}`}
      >
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-stone-50 text-[11px] text-stone-500">
            <tr>
              <Th align="center">주차</Th>
              <Th>주일 날짜</Th>
              <Th align="right">학생 출석</Th>
              <Th align="right">학생 정원</Th>
              <Th align="right">교사 출석</Th>
              <Th align="right">교사 정원</Th>
              <Th align="right">총 출석</Th>
              <Th align="right">헌금</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {offering.weeks.map((w) => (
              <tr key={w.weekDate}>
                <Td align="center" className="text-stone-400">
                  {w.weekNo}
                </Td>
                <Td className="font-medium text-stone-700">{w.weekDate}</Td>
                <Td align="right" className={w.studentPresent === null ? "text-stone-300" : ""}>
                  {w.studentPresent ?? "-"}
                </Td>
                <Td align="right" className={w.studentTotal === null ? "text-stone-300" : ""}>
                  {w.studentTotal ?? "-"}
                </Td>
                <Td align="right" className={w.teacherPresent === null ? "text-stone-300" : ""}>
                  {w.teacherPresent ?? "-"}
                </Td>
                <Td align="right" className={w.teacherTotal === null ? "text-stone-300" : ""}>
                  {w.teacherTotal ?? "-"}
                </Td>
                <Td align="right" className="font-bold text-stone-800">
                  {w.totalPresent ?? "-"}
                </Td>
                <Td align="right" className={w.offering === null ? "text-stone-300" : "font-medium text-stone-700"}>
                  {w.offering === null ? "기록 없음" : formatWon(w.offering)}
                </Td>
              </tr>
            ))}
            {offering.weeks.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-stone-400">
                  올해 헌금·출석 기록이 없어요.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="border-t-2 border-stone-300 bg-stone-50 text-xs">
            <tr>
              <Td align="center" className="font-bold text-stone-700">
                합계
              </Td>
              <Td className="font-bold text-stone-700">헌금 {offering.offeringWeekCount}주</Td>
              <Td align="right" className="font-semibold text-stone-600">
                평균 {averages.studentAvg === null ? "-" : `${averages.studentAvg}명`}
              </Td>
              <Td align="right" className="text-stone-500">
                —
              </Td>
              <Td align="right" className="font-semibold text-stone-600">
                평균 {averages.teacherAvg === null ? "-" : `${averages.teacherAvg}명`}
              </Td>
              <Td align="right" className="text-stone-500">
                —
              </Td>
              <Td align="right" className="font-bold text-stone-800">
                평균 {averages.totalAvg === null ? "-" : `${averages.totalAvg}명`}
              </Td>
              <Td align="right" className="font-bold text-stone-800">
                {formatWon(offering.totalOffering)}
              </Td>
            </tr>
          </tfoot>
        </table>
      </TableShell>

      <p className="px-1 text-[11px] leading-relaxed text-stone-400">
        ※ 주간 평균 출석은 출석 기록이 있는 주의 Total(학생+교사) 평균이에요. 학생·교사 정원은
        그 주에 출석 기록이 남은 인원 기준이고, 출석 기록 전 주는 비어 있어요.
      </p>
    </div>
  );
}
