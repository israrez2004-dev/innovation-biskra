-- Trigger 1: date every modification.
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_projects_updated_at BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Trigger 2: record status and stage changes (old/new JSONB, author, date).
CREATE OR REPLACE FUNCTION log_project_state() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO history (project_id, user_id, old_values, new_values)
    VALUES (NEW.id,
            nullif(current_setting('app.user_id', true), '')::bigint,
            jsonb_build_object('validation_status', OLD.validation_status,
                               'progress_stage', OLD.progress_stage),
            jsonb_build_object('validation_status', NEW.validation_status,
                               'progress_stage', NEW.progress_stage));
    RETURN NULL;
END;
$$;
CREATE OR REPLACE TRIGGER trg_projects_history AFTER UPDATE ON projects
    FOR EACH ROW
    WHEN (OLD.validation_status IS DISTINCT FROM NEW.validation_status
          OR OLD.progress_stage IS DISTINCT FROM NEW.progress_stage)
    EXECUTE FUNCTION log_project_state();
