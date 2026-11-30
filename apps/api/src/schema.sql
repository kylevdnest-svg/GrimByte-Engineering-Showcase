CREATE TABLE IF NOT EXISTS work_items (
  id text PRIMARY KEY CHECK (id ~ '^W-[0-9]{3}$'),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  team text NOT NULL CHECK (team IN ('Platform','Operations','Product')),
  status text NOT NULL CHECK (status IN ('resolved','active','queued')),
  hours integer NOT NULL CHECK (hours BETWEEN 0 AND 100),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0)
);
CREATE TABLE IF NOT EXISTS work_item_audit (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id text NOT NULL REFERENCES work_items(id),
  old_status text NOT NULL CHECK (old_status IN ('resolved','active','queued')),
  new_status text NOT NULL CHECK (new_status IN ('resolved','active','queued')),
  version integer NOT NULL CHECK (version > 1),
  changed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(item_id, version)
);
CREATE INDEX IF NOT EXISTS work_items_team_status_idx ON work_items(team, status);
