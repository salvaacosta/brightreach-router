BEGIN;

-- 1. Habilitar extensión para UUIDs (Identificadores únicos universales seguros)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Tabla Principal: LEADS
-- Diseñada para alta concurrencia y flexibilidad de datos
CREATE TABLE IF NOT EXISTS leads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    company_name VARCHAR(255),
    role VARCHAR(100),
    
    -- Control de Flujo y Estado
    status VARCHAR(50) DEFAULT 'NEW', -- NEW -> ENRICHED -> SCORING -> SYNCED
    process_stage VARCHAR(50) DEFAULT 'INGESTION',
    
    -- Scoring y Análisis
    lead_score INT DEFAULT 0,
    ai_qualification_summary TEXT,
    
    -- Capa NoSQL (JSONB) para datos variables sin alterar esquema
    raw_input_data JSONB DEFAULT '{}'::jsonb, -- Lo que llega del webhook
    enrichment_data JSONB DEFAULT '{}'::jsonb, -- Lo que obtenemos de APIs
    
    -- Auditoría Automática
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT uq_leads_email UNIQUE (email)
);

-- 3. Índices de Rendimiento
-- B-Tree para búsquedas rápidas por email (login/duplicados)
CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);
-- GIN para búsquedas dentro del JSON (Ej: buscar leads por un campo oscuro del formulario)
CREATE INDEX IF NOT EXISTS idx_leads_raw_data ON leads USING GIN (raw_input_data);

-- 4. Automatización de 'updated_at'
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_timestamp ON leads;
CREATE TRIGGER set_timestamp
BEFORE UPDATE ON leads
FOR EACH ROW
EXECUTE PROCEDURE trigger_set_timestamp();

COMMIT;

-- 5. Tabla de Errores y Logs (Mejora de Estabilidad)
CREATE TABLE IF NOT EXISTS sync_errors (
    error_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    workflow_name VARCHAR(100),
    error_message TEXT,
    node_name VARCHAR(100),
    execution_id VARCHAR(100)
);

