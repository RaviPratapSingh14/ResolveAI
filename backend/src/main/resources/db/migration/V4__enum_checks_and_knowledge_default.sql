-- Align Flyway-created core tables with Hibernate's enum value constraints.
-- Reuse Hibernate's generated constraint names so legacy schemas are not
-- given duplicate checks.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'organizations'::regclass
          AND conname = 'organizations_tier_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE organizations
            ADD CONSTRAINT organizations_tier_check
            CHECK (tier IN ('STARTER', 'PROFESSIONAL', 'ENTERPRISE'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'users'::regclass
          AND conname = 'users_role_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT users_role_check
            CHECK (role IN ('ADMIN', 'AGENT', 'CUSTOMER'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'tickets'::regclass
          AND conname = 'tickets_status_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE tickets
            ADD CONSTRAINT tickets_status_check
            CHECK (status IN ('OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'RESOLVED', 'CLOSED'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'tickets'::regclass
          AND conname = 'tickets_priority_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE tickets
            ADD CONSTRAINT tickets_priority_check
            CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'tickets'::regclass
          AND conname = 'tickets_category_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE tickets
            ADD CONSTRAINT tickets_category_check
            CHECK (category IN ('BILLING', 'TECHNICAL', 'ACCOUNT', 'SECURITY', 'FEATURE_REQUEST', 'GENERAL'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'tickets'::regclass
          AND conname = 'tickets_sentiment_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE tickets
            ADD CONSTRAINT tickets_sentiment_check
            CHECK (sentiment IN ('POSITIVE', 'NEUTRAL', 'NEGATIVE', 'FRUSTRATED', 'URGENT'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'messages'::regclass
          AND conname = 'messages_message_type_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE messages
            ADD CONSTRAINT messages_message_type_check
            CHECK (message_type IN ('CUSTOMER_MESSAGE', 'AGENT_REPLY', 'INTERNAL_NOTE', 'SYSTEM_EVENT'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'ai_analyses'::regclass
          AND conname = 'ai_analyses_sentiment_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE ai_analyses
            ADD CONSTRAINT ai_analyses_sentiment_check
            CHECK (sentiment IN ('POSITIVE', 'NEUTRAL', 'NEGATIVE', 'FRUSTRATED', 'URGENT'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'ai_analyses'::regclass
          AND conname = 'ai_analyses_recommended_priority_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE ai_analyses
            ADD CONSTRAINT ai_analyses_recommended_priority_check
            CHECK (recommended_priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'ai_analyses'::regclass
          AND conname = 'ai_analyses_predicted_category_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE ai_analyses
            ADD CONSTRAINT ai_analyses_predicted_category_check
            CHECK (predicted_category IN ('BILLING', 'TECHNICAL', 'ACCOUNT', 'SECURITY', 'FEATURE_REQUEST', 'GENERAL'));
    END IF;
END;
$$;

-- V2 creates this default on fresh schemas; Hibernate-created legacy tables
-- may not have it. SET DEFAULT affects future inserts only, not existing rows.
ALTER TABLE knowledge_documents
    ALTER COLUMN chunk_count SET DEFAULT 0;
