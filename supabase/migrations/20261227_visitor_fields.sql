-- EM 어린이부서 실험판(em-attendance-lab / xmtilpllhjjmiudilbyt) 방문 학생 관리 컬럼 추가
-- 2026-12-27 사용자가 Supabase SQL Editor에서 실행 완료한 내용을 기록용으로 보관합니다.
-- (여러 번 실행해도 안전하도록 IF NOT EXISTS 사용)

-- 1) 방문 유형: 'one_time'(1회 체험) | 'short_term'(단기 방문) | 'pending'(등록 대기) | NULL(정규 학생)
ALTER TABLE students ADD COLUMN IF NOT EXISTS visit_type TEXT;

-- 2) 단기 방문 종료 예정일 (예: 첫 방문일 + 14일)
ALTER TABLE students ADD COLUMN IF NOT EXISTS visit_end_date DATE;

-- 3) 자유 메모 (예: "미국에서 2주 방문 · 이름 확인 필요")
ALTER TABLE students ADD COLUMN IF NOT EXISTS note TEXT;

-- Supabase API 역할(anon / authenticated) 권한 (기존 students 권한에 포함되지만 멱등하게 재부여)
GRANT ALL PRIVILEGES ON TABLE students TO anon, authenticated, service_role;
