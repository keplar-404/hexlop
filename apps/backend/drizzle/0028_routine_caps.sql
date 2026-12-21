-- Routine caps (MAX_ROUTINES = 10 per user, MAX_PER_AGENT = 5 in packages/shared/src/routines.ts), race-proof:
-- the app checks first for a friendly message; this lock-and-count is the backstop for parallel requests.
CREATE OR REPLACE FUNCTION user_routine_cap() RETURNS trigger AS $$
BEGIN
	PERFORM pg_advisory_xact_lock(hashtext('user_routine:' || NEW.user_id));
	IF TG_OP = 'INSERT' AND (SELECT count(*) FROM user_routine WHERE user_id = NEW.user_id) >= 10 THEN
		RAISE EXCEPTION 'routine_cap: You can have up to 10 routines.';
	END IF;
	IF NEW.agent_id IS NOT NULL AND (SELECT count(*) FROM user_routine
		WHERE agent_id = NEW.agent_id AND id <> NEW.id) >= 5 THEN
		RAISE EXCEPTION 'routine_cap: An agent can have up to 5 routines.';
	END IF;
	RETURN NEW;
END $$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER user_routine_cap BEFORE INSERT OR UPDATE OF agent_id ON user_routine
	FOR EACH ROW EXECUTE FUNCTION user_routine_cap();
