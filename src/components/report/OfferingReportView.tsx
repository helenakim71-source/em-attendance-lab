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
        <div className="col-span-2 rounded-2xl border border-butter-200 bg-butter-100 p-4">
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
        <div className="rounded-2xl bg-white p-3.5 text-center border border-gray-200">
          <p className="text-[13px] font-semibold text-gray-500">헌금 기록 월평균</p>
          <p className="mt-1 text-[17px] font-bold text-gray-900">
            {offering.offeringMonthAvg === null
              ? "-"
              : formatCurrency(offering.offeringMonthAvg)}
          </p>
          <p className="text-[13px] text-gray-500">
            기록 있는 {offering.offeringMonthCount}개월 기준
          </p>
        </div>
        <div className="rounded-2xl bg-white p-3.5 text-center border border-gray-200">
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

      {/* 월별 헌금·평균 출석 */}
      <TableShell title="월별 헌금 · 주간 평균 출석" subtitle="기록 없는 달은 기록 없음">
        <table className="w-full min-w-[620px] text-left text-[13px]">
          <thead className="bg-gray-50 text-[13px] text-gray-500">
            <tr>
              <Th>월</Th>
              <Th align="right">주간 평균 출석</Th>
              <Th align="right">월별 헌금</Th>
              <Th align="right">헌금 기록 주수</Th>
              <Th align="right">출석 기록 주수</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {offering.months.map((m) => (
              <tr key={m.month}>
                <Td className="font-semibold text-gray-700">{m.monthLabel}</Td>
                <Td align="right" className={m.avgAttendance === null ? "text-gray-400" : "text-gray-700"}>
                  {formatCount(m.avgAttendance)}
                </Td>
                <Td align="right" className={m.offering === null ? "text-gray-400" : "font-medium text-gray-700"}>
                  {formatWon(m.offering)}
                </Td>
                <Td align="right" className={m.offering === null ? "text-gray-400" : "text-gray-700"}>
                  {m.offering === null ? "-" : `${m.offeringWeeks}주`}
                </Td>
                <Td align="right" className={m.attendanceWeeks === 0 ? "text-gray-400" : "text-gray-700"}>
                  {m.attendanceWeeks === 0 ? "-" : `${m.attendanceWeeks}주`}
                </Td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-gray-300 bg-gray-50 text-[13px]">
            <tr>
              <Td className="font-bold text-gray-700">합계</Td>
              <Td align="right" className="font-bold text-gray-700">
                월평균 {averages.monthlyAvgAttendance === null ? "-" : `${averages.monthlyAvgAttendance}명`}
              </Td>
              <Td align="right" className="font-bold text-gray-800">
                {formatWon(offering.totalOffering)}
              </Td>
              <Td align="right" className="font-semibold text-gray-600">
                {offering.offeringWeekCount}주
              </Td>
              <Td align="right" className="font-semibold text-gray-600">
                {offering.attendanceWeekCount}주
              </Td>
            </tr>
            <tr>
              <Td className="font-bold text-gray-700">월평균</Td>
              <Td align="right" className="text-gray-500">
                —
              </Td>
              <Td align="right" className="font-bold text-gray-800">
                {formatWon(offering.offeringMonthAvg)}
              </Td>
              <Td align="right" className="text-gray-500">
                —
              </Td>
              <Td align="right" className="text-gray-500">
                —
              </Td>
            </tr>
          </tfoot>
        </table>
      </TableShell>

      <p className="px-1.5 text-[13px] leading-relaxed text-gray-500">
        ※ 기록 없는 달(헌금 0건)은 0원으로 계산하지 않고 &apos;기록 없음&apos;으로 표시해
        월평균에서 빼요. 월평균 헌금은 기록 있는 달만, 월평균 출석은 출석 기록이 있는 달만
        평균했어요.
      </p>

      {/* 주별 헌금 내역 */}
      <TableShell
        title={`주별 헌금 · 출석 내역 (${offering.weeks.length}주)`}
        subtitle={`${offering.rangeStart ?? "-"} ~ ${offering.rangeEnd ?? "-"}`}
      >
        <table className="w-full min-w-[720px] text-left text-[13px]">
          <thead className="bg-gray-50 text-[13px] text-gray-500">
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
          <tbody className="divide-y divide-gray-100">
            {offering.weeks.map((w) => (
              <tr key={w.weekDate}>
                <Td align="center" className="text-gray-500">
                  {w.weekNo}
                </Td>
                <Td className="font-medium text-gray-700">{w.weekDate}</Td>
                <Td align="right" className={w.studentPresent === null ? "text-gray-400" : ""}>
                  {w.studentPresent ?? "-"}
                </Td>
                <Td align="right" className={w.studentTotal === null ? "text-gray-400" : ""}>
                  {w.studentTotal ?? "-"}
                </Td>
                <Td align="right" className={w.teacherPresent === null ? "text-gray-400" : ""}>
                  {w.teacherPresent ?? "-"}
                </Td>
                <Td align="right" className={w.teacherTotal === null ? "text-gray-400" : ""}>
                  {w.teacherTotal ?? "-"}
                </Td>
                <Td align="right" className="font-bold text-gray-800">
                  {w.totalPresent ?? "-"}
                </Td>
                <Td align="right" className={w.offering === null ? "text-gray-400" : "font-medium text-gray-700"}>
                  {w.offering === null ? "기록 없음" : formatWon(w.offering)}
                </Td>
              </tr>
            ))}
            {offering.weeks.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-gray-500">
                  {data.year}년 헌금·출석 기록이 없어요.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="border-t-2 border-gray-300 bg-gray-50 text-[13px]">
            <tr>
              <Td align="center" className="font-bold text-gray-700">
                합계
              </Td>
              <Td className="font-bold text-gray-700">헌금 {offering.offeringWeekCount}주</Td>
              <Td align="right" className="font-semibold text-gray-600">
                평균 {averages.studentAvg === null ? "-" : `${averages.studentAvg}명`}
              </Td>
              <Td align="right" className="text-gray-500">
                —
              </Td>
              <Td align="right" className="font-semibold text-gray-600">
                평균 {averages.teacherAvg === null ? "-" : `${averages.teacherAvg}명`}
              </Td>
              <Td align="right" className="text-gray-500">
                —
              </Td>
              <Td align="right" className="font-bold text-gray-800">
                평균 {averages.totalAvg === null ? "-" : `${averages.totalAvg}명`}
              </Td>
              <Td align="right" className="font-bold text-gray-800">
                {formatWon(offering.totalOffering)}
              </Td>
            </tr>
          </tfoot>
        </table>
      </TableShell>

      <p className="px-1.5 text-[13px] leading-relaxed text-gray-500">
        ※ 주간 평균 출석은 출석 기록이 있는 주의 Total(학생+교사) 평균이에요. 학생·교사 정원은
        그 주에 출석 기록이 남은 인원 기준이고, 출석 기록 전 주는 비어 있어요.
      </p>
    </div>
  );
}
