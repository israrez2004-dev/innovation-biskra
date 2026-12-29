-- Approve or reject a submitted project, inside the caller's transaction.
-- SQLSTATE: 42501 not an admin, P0002 unknown project, 55000 wrong status.
CREATE OR REPLACE PROCEDURE decide_project(
    p_project_id UUID, p_admin_id BIGINT, p_decision VARCHAR, p_reason TEXT DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
    v_status projects.validation_status%TYPE;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users u
                     JOIN user_roles ur ON ur.user_id = u.id
                     JOIN roles r ON r.id = ur.role_id
                    WHERE u.id = p_admin_id AND u.enabled AND r.code = 'ADMIN') THEN
        RAISE EXCEPTION 'User is not an administrator' USING ERRCODE = '42501';
    END IF;

    SELECT validation_status INTO v_status FROM projects WHERE id = p_project_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Project not found' USING ERRCODE = 'P0002';
    END IF;
    IF v_status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'Only a submitted project can be decided' USING ERRCODE = '55000';
    END IF;

    INSERT INTO validations (project_id, admin_id, decision, reason)
    VALUES (p_project_id, p_admin_id, p_decision, p_reason);

    PERFORM set_config('app.user_id', p_admin_id::text, true);  -- read by the history trigger
    UPDATE projects SET validation_status = p_decision WHERE id = p_project_id;
END;
$$;
