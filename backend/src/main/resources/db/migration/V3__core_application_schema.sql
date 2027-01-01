-- Core relational schema derived from the JPA entities.
-- IF NOT EXISTS keeps this additive for databases whose tables were previously
-- created by Hibernate. V1 remains the legacy baseline and V2 remains the
-- existing knowledge/pgvector migration.

CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    tier VARCHAR(30) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL,
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    role VARCHAR(30) NOT NULL,
    department VARCHAR(100),
    avatar_url VARCHAR(500),
    is_active BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL,
    ticket_number VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(30) NOT NULL,
    priority VARCHAR(30) NOT NULL,
    category VARCHAR(30) NOT NULL,
    customer_id UUID NOT NULL,
    assigned_agent_id UUID,
    assigned_team VARCHAR(100),
    sentiment VARCHAR(30),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY,
    ticket_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    sender_id UUID NOT NULL,
    message_type VARCHAR(30) NOT NULL,
    body TEXT NOT NULL,
    is_internal BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_analyses (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL,
    ticket_id UUID NOT NULL,
    summary TEXT NOT NULL,
    sentiment VARCHAR(30) NOT NULL,
    recommended_priority VARCHAR(30) NOT NULL,
    priority_rationale TEXT NOT NULL,
    predicted_category VARCHAR(30) NOT NULL,
    suggested_reply TEXT NOT NULL,
    model_name VARCHAR(100) NOT NULL,
    ai_generated BOOLEAN NOT NULL,
    fallback_reason VARCHAR(255),
    approved_by_user_id UUID,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL,
    user_id UUID,
    user_name VARCHAR(150),
    entity_name VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL,
    details TEXT,
    timestamp TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_slug
    ON organizations (slug);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_org_email
    ON users (organization_id, email);
CREATE INDEX IF NOT EXISTS idx_users_org_role
    ON users (organization_id, role);

CREATE INDEX IF NOT EXISTS idx_tickets_org_status
    ON tickets (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_tickets_org_priority
    ON tickets (organization_id, priority);
CREATE INDEX IF NOT EXISTS idx_tickets_org_created
    ON tickets (organization_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tickets_ticket_number
    ON tickets (ticket_number);

CREATE INDEX IF NOT EXISTS idx_messages_ticket_created
    ON messages (ticket_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_messages_org
    ON messages (organization_id);

CREATE INDEX IF NOT EXISTS idx_ai_analyses_org_ticket
    ON ai_analyses (organization_id, ticket_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_org_timestamp
    ON audit_logs (organization_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity
    ON audit_logs (entity_name, entity_id);

-- Do not duplicate equivalent Hibernate-created foreign keys on legacy data.
-- NOT VALID preserves deployments with historic orphan rows while enforcing
-- the relationship for all new inserts and updates.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint c
        WHERE c.conrelid = 'users'::regclass AND c.contype = 'f'
          AND c.conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'users'::regclass AND attname = 'organization_id')]::smallint[]
          AND c.confrelid = 'organizations'::regclass
          AND c.confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'organizations'::regclass AND attname = 'id')]::smallint[]
    ) THEN
        ALTER TABLE users ADD CONSTRAINT fk_users_organization
            FOREIGN KEY (organization_id) REFERENCES organizations (id) NOT VALID;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint c
        WHERE c.conrelid = 'tickets'::regclass AND c.contype = 'f'
          AND c.conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'tickets'::regclass AND attname = 'customer_id')]::smallint[]
          AND c.confrelid = 'users'::regclass
          AND c.confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'users'::regclass AND attname = 'id')]::smallint[]
    ) THEN
        ALTER TABLE tickets ADD CONSTRAINT fk_tickets_customer
            FOREIGN KEY (customer_id) REFERENCES users (id) NOT VALID;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint c
        WHERE c.conrelid = 'tickets'::regclass AND c.contype = 'f'
          AND c.conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'tickets'::regclass AND attname = 'assigned_agent_id')]::smallint[]
          AND c.confrelid = 'users'::regclass
          AND c.confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'users'::regclass AND attname = 'id')]::smallint[]
    ) THEN
        ALTER TABLE tickets ADD CONSTRAINT fk_tickets_assigned_agent
            FOREIGN KEY (assigned_agent_id) REFERENCES users (id) NOT VALID;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint c
        WHERE c.conrelid = 'messages'::regclass AND c.contype = 'f'
          AND c.conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'messages'::regclass AND attname = 'sender_id')]::smallint[]
          AND c.confrelid = 'users'::regclass
          AND c.confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'users'::regclass AND attname = 'id')]::smallint[]
    ) THEN
        ALTER TABLE messages ADD CONSTRAINT fk_messages_sender
            FOREIGN KEY (sender_id) REFERENCES users (id) NOT VALID;
    END IF;
END;
$$;
