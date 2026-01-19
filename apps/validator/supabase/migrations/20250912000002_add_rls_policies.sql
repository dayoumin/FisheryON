-- Add RLS policies for search analytics tables
-- This migration adds Row Level Security policies to protect analytics data
-- 
-- Prerequisites: Tables must already exist (created by create_search_analytics_tables.sql)
-- This migration only adds security policies to existing tables

-- Ensure pgcrypto extension is available for UUID generation  
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Enable RLS on analytics tables (only if they exist)
DO $$
BEGIN
    -- Enable RLS on search_logs table if it exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'search_logs') THEN
        ALTER TABLE search_logs ENABLE ROW LEVEL SECURITY;
    END IF;
    
    -- Enable RLS on daily_stats table if it exists  
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'daily_stats') THEN
        ALTER TABLE daily_stats ENABLE ROW LEVEL SECURITY;
    END IF;
    
    -- Enable RLS on hourly_stats table if it exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'hourly_stats') THEN
        ALTER TABLE hourly_stats ENABLE ROW LEVEL SECURITY;
    END IF;
END $$;

-- Enable RLS on feedback table if it exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'feedback') THEN
        ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
    END IF;
END $$;

-- RLS Policies for search_logs (only if table exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'search_logs') THEN
        -- Only service role can write search logs
        EXECUTE 'CREATE POLICY "Service role can insert search logs" 
                 ON search_logs 
                 FOR INSERT 
                 TO service_role
                 WITH CHECK (true)';
        
        -- Only service role can read search logs (for admin dashboard)
        EXECUTE 'CREATE POLICY "Service role can read search logs" 
                 ON search_logs 
                 FOR SELECT 
                 TO service_role
                 USING (true)';
    END IF;
END $$;

-- RLS Policies for daily_stats (only if table exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'daily_stats') THEN
        -- Service role can read/write for admin dashboard and aggregation
        EXECUTE 'CREATE POLICY "Service role can manage daily stats" 
                 ON daily_stats 
                 FOR ALL 
                 TO service_role
                 USING (true)
                 WITH CHECK (true)';

        -- Anonymous users can read daily stats for public statistics
        EXECUTE 'CREATE POLICY "Anonymous can read daily stats" 
                 ON daily_stats 
                 FOR SELECT 
                 TO anon, authenticated
                 USING (true)';
    END IF;
END $$;

-- RLS Policies for hourly_stats (only if table exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'hourly_stats') THEN
        -- Service role can read/write for admin dashboard and aggregation
        EXECUTE 'CREATE POLICY "Service role can manage hourly stats" 
                 ON hourly_stats 
                 FOR ALL 
                 TO service_role
                 USING (true)
                 WITH CHECK (true)';

        -- Anonymous users can read hourly stats for public statistics
        EXECUTE 'CREATE POLICY "Anonymous can read hourly stats" 
                 ON hourly_stats 
                 FOR SELECT 
                 TO anon, authenticated
                 USING (true)';
    END IF;
END $$;

-- RLS Policies for feedback table (if it exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'feedback') THEN
        -- Only service role can insert feedback
        EXECUTE 'CREATE POLICY "Service role can insert feedback" 
                 ON feedback 
                 FOR INSERT 
                 TO service_role
                 WITH CHECK (true)';
        
        -- Only service role can read feedback
        EXECUTE 'CREATE POLICY "Service role can read feedback" 
                 ON feedback 
                 FOR SELECT 
                 TO service_role
                 USING (true)';
    END IF;
END $$;

-- Add indexes for better performance if they don't exist
DO $$
BEGIN
    -- Indexes for search_logs
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'search_logs') THEN
        CREATE INDEX IF NOT EXISTS idx_search_logs_created_at ON search_logs(created_at);
        CREATE INDEX IF NOT EXISTS idx_search_logs_database ON search_logs(database);
        CREATE INDEX IF NOT EXISTS idx_search_logs_scientific_name ON search_logs(scientific_name);
    END IF;
    
    -- Indexes for daily_stats
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'daily_stats') THEN
        CREATE INDEX IF NOT EXISTS idx_daily_stats_date ON daily_stats(date);
    END IF;
    
    -- Indexes for hourly_stats  
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'hourly_stats') THEN
        CREATE INDEX IF NOT EXISTS idx_hourly_stats_hour ON hourly_stats(hour);
    END IF;
END $$;

-- Add comments for documentation (only if tables/policies exist)
DO $$
BEGIN
    -- Comments for search_logs policies
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'search_logs') THEN
        EXECUTE 'COMMENT ON POLICY "Service role can insert search logs" ON search_logs IS 
                 ''Only server-side API routes with service role can insert search logs to prevent abuse''';
    END IF;
    
    -- Comments for daily_stats policies  
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'daily_stats') THEN
        EXECUTE 'COMMENT ON POLICY "Anonymous can read daily stats" ON daily_stats IS 
                 ''Public access to aggregated daily statistics for transparency''';
    END IF;
    
    -- Comments for hourly_stats policies
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'hourly_stats') THEN
        EXECUTE 'COMMENT ON POLICY "Anonymous can read hourly stats" ON hourly_stats IS 
                 ''Public access to aggregated hourly statistics for monitoring''';
    END IF;
END $$;