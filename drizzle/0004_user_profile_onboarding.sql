ALTER TABLE settings ADD COLUMN age INTEGER;
--> statement-breakpoint
ALTER TABLE settings ADD COLUMN sex TEXT;
--> statement-breakpoint
ALTER TABLE settings ADD COLUMN height_cm REAL;
--> statement-breakpoint
ALTER TABLE settings ADD COLUMN weight_kg REAL;
--> statement-breakpoint
ALTER TABLE settings ADD COLUMN activity TEXT;
--> statement-breakpoint
ALTER TABLE settings ADD COLUMN goal TEXT;
--> statement-breakpoint
ALTER TABLE settings ADD COLUMN onboarded INTEGER NOT NULL DEFAULT 0;
