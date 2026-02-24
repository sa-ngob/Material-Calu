-- Material Calculator Pro — PostgreSQL Schema
-- Run this once to initialize the database

CREATE TABLE IF NOT EXISTS calculations (
  id SERIAL PRIMARY KEY,
  customer VARCHAR(255),
  model VARCHAR(255),
  qty INTEGER DEFAULT 0,
  remark TEXT,
  calc_date DATE,
  rev VARCHAR(50) DEFAULT '0',
  loss_percent NUMERIC(5,2) DEFAULT 3.0,
  materials JSONB NOT NULL DEFAULT '[]'::jsonb,
  parts JSONB NOT NULL DEFAULT '[]'::jsonb,
  additional_items JSONB DEFAULT '[]'::jsonb,
  part_image_url TEXT,
  result_summary JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_calculations_customer ON calculations(customer);
CREATE INDEX IF NOT EXISTS idx_calculations_created_at ON calculations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_calculations_model ON calculations(model);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_calculations_updated_at ON calculations;
CREATE TRIGGER update_calculations_updated_at
  BEFORE UPDATE ON calculations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
