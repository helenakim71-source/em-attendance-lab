import { rateTextColor } from "@/lib/attendance";
import { groupTeacherLabel } from "@/lib/groups";
import {
  buildGradeSummary,
  isIncludedInAcademicReport,
  sortByGrade,
  type ReportData,
} from "@/lib/report";
import { FirstVisitCell, RateBadge, TableShell, Td, Th, TalentCell } from "./shared";

export function GradeReport({ data }: { data: ReportData }) {
  const rows = sortByGrade(data.students.filter(isIncludedInAcademicReport));
  const summary = buildGradeSummary(data.students);

  return (
    <div className="space-y-3">
      {/* 학년별 인원 요약 카드 */}
      <div className="grid grid-cols-3 gap-2">
        {summary.map((s) => (
          <div
            key={s.grade}
            className="rounded-xl bg-white p-2.5 text-center shadow-sm ring-1 ring-stone-200/60"
          >
            <p className="text-[11px] font-medium text-stone-400">{s.label}</p>
            <p className="mt-0.5 text-base font-bold text-stone-800">
              {s.count}
              <span className="text-[11px] font-normal text-stone-400">명</span>
            </p>
            <p className={`text-[11px] font-semibold ${rateTextColor(s.avgPct)}`}>
              {s.avgPct === null ? "평균 -" : `평균 ${s.avgPct}%`}
            </p>
          </div>
        ))}
      </div>

      <TableShell
        title={`학년별 명단 (${rows.length}명)`}
        subtitle="1~6학년 · 정규 A~E + 방문 G · 단기·1회 방문 제외"
      >
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="bg-stone-50 text-[11px] text-stone-500">
            <tr>
              <Th>학년</Th>
              <Th>이름</Th>
              <Th>반/담임</Th>
              <Th>첫 방문일</Th>
              <Th align="right">출석률</Th>
              <Th align="right">달란트</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="font-medium text-stone-600">{r.gradeLabel}</Td>
                <Td className="font-semibold text-stone-800">{r.displayName}</Td>
                <Td className="text-stone-600">{groupTeacherLabel(r.groupId, r.teacher)}</Td>
                <Td>
                  <FirstVisitCell date={r.firstVisitDate} />
                </Td>
                <Td align="right">
                  <RateBadge
                    percentage={r.percentage}
                    present={r.presentCount}
                    eligible={r.eligibleWeeks}
                  />
                </Td>
                <Td align="right">
                  <TalentCell total={r.totalTalent} />
                </Td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-stone-400">
                  대상 학생이 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </TableShell>

      <p className="px-1 text-[11px] leading-relaxed text-stone-400">
        ※ 학년은 2027학년 기준 DB 값을 {data.year}년 기준으로 보정해 표시해요 (연도가 1씩
        바뀔 때마다 ±1학년 · 1학년 → Kinder · K → 미취학 · 10+는 그대로). 출석률 = 첫 방문일
        이후 기록된 주일 중 출석 비율 · 달란트 = 출석 1회당 1개 + 추가 달란트. Alumni ·
        Teachers · New 반과 1~6학년 밖 학생은 제외했어요. 단기 방문·1회 체험 학생은 정규
        명단과 평균에서 빠지고 출석률 탭에서 배지와 함께 볼 수 있어요.
      </p>
    </div>
  );
}
