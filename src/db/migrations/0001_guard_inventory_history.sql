CREATE OR REPLACE FUNCTION "public"."prevent_inventory_history_hard_delete"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF current_setting('paw_stock.allow_history_delete', true) = 'on' THEN
		RETURN OLD;
	END IF;

	RAISE EXCEPTION 'inventory history rows cannot be hard-deleted'
		USING ERRCODE = '23514',
			CONSTRAINT = 'inventory_history_hard_delete_forbidden';
END;
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "stock_lots_prevent_hard_delete" ON "public"."stock_lots";--> statement-breakpoint
CREATE TRIGGER "stock_lots_prevent_hard_delete"
BEFORE DELETE ON "public"."stock_lots"
FOR EACH ROW
EXECUTE FUNCTION "public"."prevent_inventory_history_hard_delete"();--> statement-breakpoint
DROP TRIGGER IF EXISTS "stock_movements_prevent_hard_delete" ON "public"."stock_movements";--> statement-breakpoint
CREATE TRIGGER "stock_movements_prevent_hard_delete"
BEFORE DELETE ON "public"."stock_movements"
FOR EACH ROW
EXECUTE FUNCTION "public"."prevent_inventory_history_hard_delete"();
