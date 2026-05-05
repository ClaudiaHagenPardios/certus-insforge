-- Chart annotations table for multi-user annotation collaboration
-- Spec Section 5.7: Separate DB table, last-write-wins per annotation ID

CREATE TABLE IF NOT EXISTS chart_annotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  chart_id TEXT NOT NULL,

  -- Annotation data (matches TypeScript Annotation interface)
  tool TEXT NOT NULL,
  points JSONB NOT NULL DEFAULT '[]',
  style JSONB NOT NULL DEFAULT '{}',
  text TEXT,
  tool_config JSONB,

  -- Coordinate system
  coordinate_space TEXT NOT NULL DEFAULT 'data-anchored',
  fallback_policy TEXT NOT NULL DEFAULT 'hide',

  -- Alert integration
  alert_config JSONB,

  -- Sub-panel / indicator binding
  target_sub_panel_id TEXT,
  bound_to_indicator_id TEXT,

  -- Ownership & sharing
  created_by UUID NOT NULL,
  modified_by UUID NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'private', -- private | team | shared
  shared_with UUID[] DEFAULT '{}',

  -- State
  visible BOOLEAN NOT NULL DEFAULT true,
  locked BOOLEAN NOT NULL DEFAULT false,
  z_order INTEGER NOT NULL DEFAULT 0,
  group_id TEXT,

  -- Metadata
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  modified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  deleted_at TIMESTAMPTZ,
  deleted_by UUID
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_chart_annotations_tenant ON chart_annotations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_chart_annotations_chart ON chart_annotations(chart_id);
CREATE INDEX IF NOT EXISTS idx_chart_annotations_created_by ON chart_annotations(created_by);
CREATE INDEX IF NOT EXISTS idx_chart_annotations_group ON chart_annotations(group_id) WHERE group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_chart_annotations_not_deleted ON chart_annotations(tenant_id, chart_id) WHERE is_deleted = false;

-- RLS
ALTER TABLE chart_annotations ENABLE ROW LEVEL SECURITY;

-- Tenant isolation: users can only see annotations in their tenant
CREATE POLICY chart_annotations_tenant_select ON chart_annotations
  FOR SELECT USING (
    tenant_id = (current_setting('app.tenant_id', true))::UUID
    AND is_deleted = false
    AND (
      visibility = 'shared'
      OR created_by = (current_setting('app.user_id', true))::UUID
      OR visibility = 'team'
    )
  );

CREATE POLICY chart_annotations_tenant_insert ON chart_annotations
  FOR INSERT WITH CHECK (
    tenant_id = (current_setting('app.tenant_id', true))::UUID
  );

CREATE POLICY chart_annotations_tenant_update ON chart_annotations
  FOR UPDATE USING (
    tenant_id = (current_setting('app.tenant_id', true))::UUID
    AND (
      created_by = (current_setting('app.user_id', true))::UUID
      OR visibility = 'shared'
    )
  );

-- Trigger: update modified_at on every UPDATE
CREATE OR REPLACE FUNCTION update_chart_annotations_modified_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.modified_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER chart_annotations_modified_at
  BEFORE UPDATE ON chart_annotations
  FOR EACH ROW
  EXECUTE FUNCTION update_chart_annotations_modified_at();

-- Enable Realtime for this table
ALTER PUBLICATION supabase_realtime ADD TABLE chart_annotations;
