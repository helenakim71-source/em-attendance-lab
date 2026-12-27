-- EM 어린이부서 실험판(em-attendance-lab / xmtilpllhjjmiudilbyt) 업그레이드 SQL
-- 2026-12-28 사용자가 Supabase SQL Editor에서 실행 완료한 내용을 기록용으로 보관합니다.
-- (여러 번 실행해도 안전하도록 IF NOT EXISTS / DROP POLICY IF EXISTS 사용)

-- 1) 새친구 체크리스트: 밴드 초대일 (NULL = 미초대)
ALTER TABLE students ADD COLUMN IF NOT EXISTS band_invited_at DATE;

-- 2) 주일 기도·찬양·액티비티 담당판 (주일 1개 = 1행)
CREATE TABLE IF NOT EXISTS sunday_duties (
  week_date DATE PRIMARY KEY,
  opening_prayer TEXT,
  offering_prayer TEXT,
  praise_lead TEXT,
  praise_song TEXT,
  activity_lead TEXT,
  note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 공개 접근 (앱 로그인 없음 — 기존 테이블과 동일한 정책)
ALTER TABLE sunday_duties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public read sunday_duties" ON sunday_duties;
CREATE POLICY "public read sunday_duties" ON sunday_duties FOR SELECT USING (true);

DROP POLICY IF EXISTS "public write sunday_duties" ON sunday_duties;
CREATE POLICY "public write sunday_duties" ON sunday_duties FOR ALL USING (true) WITH CHECK (true);

-- Supabase API 역할(anon / authenticated)에 권한 부여
GRANT ALL PRIVILEGES ON TABLE sunday_duties TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON TABLE students TO anon, authenticated, service_role;
