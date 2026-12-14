-- Migration 061: optional comment/notes on student score reports

ALTER TABLE public.student_score_reports
  ADD COLUMN IF NOT EXISTS notes TEXT;
