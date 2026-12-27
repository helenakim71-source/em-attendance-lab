export type GroupId = "A" | "B" | "C" | "D" | "E" | "G" | "H" | "N" | "TEACHER";
export type AttendanceStatus = "present" | "absent";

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
