-- Booking history is append-only. The application never issues UPDATE or DELETE
-- on booking_events, but this makes it impossible rather than merely unused.
CREATE OR REPLACE FUNCTION booking_events_reject_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'booking_events is append-only: % is not allowed', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER booking_events_no_update_delete
  BEFORE UPDATE OR DELETE ON booking_events
  FOR EACH ROW EXECUTE FUNCTION booking_events_reject_change();
--> statement-breakpoint
CREATE TRIGGER booking_events_no_truncate
  BEFORE TRUNCATE ON booking_events
  FOR EACH STATEMENT EXECUTE FUNCTION booking_events_reject_change();
