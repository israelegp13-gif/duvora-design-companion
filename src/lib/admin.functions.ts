import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const adminTableInput = z.object({
  section: z.enum(["users", "couples", "invitations"]),
  search: z.string().max(80).default(""),
  page: z.number().int().min(0).max(1000).default(0),
});

export const getAdminSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { loadAdminSnapshot } = await import("@/lib/admin.server");
    return loadAdminSnapshot(context.claims.email);
  });

export const getAdminTable = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => adminTableInput.parse(input))
  .handler(async ({ context, data }) => {
    const { loadAdminTable } = await import("@/lib/admin.server");
    return loadAdminTable(context.claims.email, data.section, data.search, data.page);
  });
