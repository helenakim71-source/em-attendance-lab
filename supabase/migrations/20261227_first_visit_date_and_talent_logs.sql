-- EM 어린이부서 실험판(em-attendance-lab / xmtilpllhjjmiudilbyt) 업그레이드 SQL
-- 2026-12-27 사용자가 Supabase SQL Editor에서 실행 완료한 내용을 기록용으로 보관합니다.
-- (여러 번 실행해도 안전하도록 IF NOT EXISTS / DROP POLICY IF EXISTS 사용)

-- 1) 학생 첫 방문일(등록일) 컬럼 — 출석률 분모(첫 방문일 이후 주수) 계산에 사용
ALTER TABLE students ADD COLUMN IF NOT EXISTS first_visit_date DATE;

-- 2) 학생별 추가 달란트 기록장
CREATE TABLE IF NOT EXISTS talent_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  amount INT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_talent_logs_student ON talent_logs(student_id, log_date);

-- 공개 접근 (앱 로그인 없음 — 기존 테이블과 동일한 정책)
ALTER TABLE talent_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public read talent_logs" ON talent_logs;
CREATE POLICY "public read talent_logs" ON talent_logs FOR SELECT USING (true);

DROP POLICY IF EXISTS "public write talent_logs" ON talent_logs;
CREATE POLICY "public write talent_logs" ON talent_logs FOR ALL USING (true) WITH CHECK (true);

-- Supabase API 역할(anon / authenticated)에 권한 부여
GRANT ALL PRIVILEGES ON TABLE talent_logs TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON TABLE students TO anon, authenticated, service_role;
