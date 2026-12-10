CREATE TABLE "instructor_pay_rates" (
	"instructor_id" integer NOT NULL,
	"effective_from" date NOT NULL,
	"amount_paise" integer NOT NULL,
	"set_by_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "instructor_pay_rates_instructor_id_effective_from_pk" PRIMARY KEY("instructor_id","effective_from"),
	CONSTRAINT "pay_rate_not_negative" CHECK ("instructor_pay_rates"."amount_paise" >= 0)
);
--> statement-breakpoint
ALTER TABLE "instructor_pay_rates" ADD CONSTRAINT "instructor_pay_rates_instructor_id_users_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "instructor_pay_rates" ADD CONSTRAINT "instructor_pay_rates_set_by_id_users_id_fk" FOREIGN KEY ("set_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;