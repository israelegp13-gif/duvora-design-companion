import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Deletes the caller's account. Shared data stays with the partner (entries keep
 * their history, shown as "Ex-parceiro"); a couple with no partner is removed.
 */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { deleteAccount } = await import("./account.server");
    await deleteAccount(context.userId);
    return { ok: true };
  });
