import { rateTextColor } from "@/lib/attendance";
import { groupTeacherLabel } from "@/lib/groups";
import {
  buildAcademicGroupSummary,
  isIncludedInAcademicReport,
  sortByGroup,
  type ReportData,
  type ReportStudentRow,
} from "@/lib/report";
import { FirstVisitCell, RateBadge, TableShell, Td, Th, TalentCell } from "./shared";

export function GroupReport({ data }: { data: ReportData }) {
  const rows = sortByGroup(data.students.filter(isIncludedInAcademicReport));
  const summary = buildAcademicGroupSummary(data.students);

  const sections = summary.map((s) => ({
    ...s,
    rows: rows.filter((r) => r.groupId === s.groupId),
  }));

  return (
    <div className="space-y-3">
      {/* 반별 인원·평균 출석률 요약 카드 */}
      <div className="grid grid-cols-3 gap-2">
        {summary.map((s) => (
          <div
            key={s.groupId}
            className="rounded-xl bg-white p-2.5 text-center shadow-sm ring-1 ring-stone-200/60"
          >
            <p className="text-[11px] font-semibold text-stone-500">{s.short}</p>
            <p className="mt-0.5 text-base font-bold text-stone-800">
              {s.count}
              <span className="text-[11px] font-normal text-stone-400">명</span>
            </p>
            <p className={`text-[11px] font-semibold ${rateTextColor(s.avgPct)}`}>
              {s.avgPct === null ? "평균 -" : `평균 ${s.avgPct}%`}
            </p>
            {s.teacher && (
              <p className="truncate text-[10px] text-stone-400">{s.teacher}</p>
            )}
          </div>
        ))}
      </div>

      {sections.map((section) => (
        <GroupSection key={section.groupId} section={section} />
      ))}

      <p className="px-1 text-[11px] leading-relaxed text-stone-400">
        ※ 반별(A~E + G 방문) → 학년 → 이름 순 · 1~6학년 대상만 표시 · 출석률은 첫 방문일
        이후 기록 주수 기준. 단기 방문·1회 체험 학생은 정규 명단과 평균에서 빠지고 출석률
        탭에서 배지와 함께 볼 수 있어요.
      </p>
    </div>
  );
}

function GroupSection({
  section,
}: {
  section: {
    groupId: string;
    short: string;
    teacher: string | null;
    count: number;
    avgPct: number | null;
    rows: ReportStudentRow[];
  };
}) {
  const label = groupTeacherLabel(section.groupId, section.teacher);
  return (
    <TableShell
      title={`${section.short}${section.teacher ? ` · ${section.teacher}` : ""} (${section.count}명)`}
      subtitle={section.avgPct === null ? "평균 -" : `평균 ${section.avgPct}%`}
    >
      {section.rows.length === 0 ? (
        <p className="px-3 py-5 text-center text-xs text-stone-400">
          1~6학년 학생이 없어요.
        </p>
      ) : (
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="bg-stone-50 text-[11px] text-stone-500">
            <tr>
              <Th>반/담임</Th>
              <Th>학년</Th>
              <Th>이름</Th>
              <Th>첫 방문일</Th>
              <Th align="right">출석률</Th>
              <Th align="right">달란트</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {section.rows.map((r) => (
              <tr key={r.id}>
                <Td className="text-stone-500">{label}</Td>
                <Td className="font-medium text-stone-600">{r.gradeLabel}</Td>
                <Td className="font-semibold text-stone-800">{r.displayName}</Td>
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
          </tbody>
        </table>
      )}
    </TableShell>
  );
}
