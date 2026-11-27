-- 1. schedules 테이블에 종료일(end_date) 컬럼 추가
ALTER TABLE schedules
ADD COLUMN IF NOT EXISTS end_date DATE;

-- 종료일이 시작일보다 빠르지 않도록 제약 조건 추가 (이미 존재하면 무시)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'schedules_end_date_check'
  ) THEN
    ALTER TABLE schedules
    ADD CONSTRAINT schedules_end_date_check
    CHECK (end_date IS NULL OR end_date >= date);
  END IF;
END $$;

-- 2. 오사카 비전트립 금식기도 일정 등록 (2026-12-01 ~ 2027-01-09, 행사)
INSERT INTO schedules (date, end_date, time, category, title, is_public)
SELECT '2026-12-01', '2027-01-09', '', '행사', '오사카 비전트립 금식기도', true
WHERE NOT EXISTS (
  SELECT 1 FROM schedules
  WHERE date = '2026-12-01'
    AND end_date = '2027-01-09'
    AND title = '오사카 비전트립 금식기도'
);
