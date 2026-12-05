import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function deleteAccount(userId: string) {
  const { data: mem } = await supabaseAdmin.from("couple_members").select("couple_id").eq("user_id", userId).maybeSingle();
  if (mem) {
    const { data: members } = await supabaseAdmin.from("couple_members").select("user_id").eq("couple_id", mem.couple_id);
    const partner = (members ?? []).find((m) => m.user_id !== userId);
    await supabaseAdmin.from("couple_members").delete().eq("user_id", userId);
    if (!partner) {
      await supabaseAdmin.from("couples").delete().eq("id", mem.couple_id);
    } else {
      const { data: p } = await supabaseAdmin.from("profiles").select("name").eq("id", userId).maybeSingle();
      await supabaseAdmin.from("invitations").update({ status: "revoked" }).eq("couple_id", mem.couple_id).eq("status", "pending");
      await supabaseAdmin.from("notifications").insert({
        couple_id: mem.couple_id,
        recipient_id: partner.user_id,
        sender_id: null,
        type: "account_deleted",
        title: "Conta encerrada",
        message: `${p?.name || "Seu parceiro"} excluiu a conta. As movimentações de vocês continuam aqui.`,
      });
    }
  }
  await supabaseAdmin.from("notifications").delete().eq("recipient_id", userId);
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) throw new Error("Não foi possível excluir a conta");
}
