export type GroupId = "A" | "B" | "C" | "D" | "E" | "G" | "H" | "N" | "TEACHER";
export type AttendanceStatus = "present" | "absent";

/** 방문 학생 유형 (null = 기존 정규 학생) */
export type VisitType = "one_time" | "short_term" | "pending";

export interface Group {
  id: GroupId;
  name: string;
  teacher: string | null;
  studentCount: number;
  teacherCount: number;
  badgeLabel: string;
  memberLabel: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

export interface Student {
  id: string;
  groupId: GroupId;
  name: string;
  grade: string | null;
  dob: string | null;
  contactInfo: string | null;
  /** 첫 방문일(등록일). 출석률 분모 계산에 사용 (YYYY-MM-DD) */
  firstVisitDate: string | null;
  /** 방문 유형: one_time(1회 체험) · short_term(단기 방문) · pending(등록 대기) · null(정규) */
  visitType: VisitType | null;
  /** 단기 방문 종료 예정일 (YYYY-MM-DD) */
  visitEndDate: string | null;
  /** 자유 메모 (예: "미국에서 2주 방문 · 이름 확인 필요") */
  note: string | null;
  /** 새친구 체크리스트: 밴드 초대일 (YYYY-MM-DD, null = 미초대) */
  bandInvitedAt: string | null;
}

export interface TalentLog {
  id: string;
  studentId: string;
  logDate: string;
  amount: number;
  reason: string | null;
  createdAt?: string | null;
}

export interface AttendanceRecord {
  studentId: string;
  status: AttendanceStatus;
}

export interface WeeklyOffering {
  amount: number;
  note: string | null;
}

export interface Notice {
  id: string;
  date: string;
  title: string;
  description: string | null;
  type: "event" | "announcement" | "holiday";
}

/** 주일 기도·찬양·액티비티 담당판 (sunday_duties 1행 = 주일 1개) */
export interface SundayDuty {
  weekDate: string;
  openingPrayer: string | null;
  offeringPrayer: string | null;
  praiseLead: string | null;
  praiseSong: string | null;
  activityLead: string | null;
  note: string | null;
}
