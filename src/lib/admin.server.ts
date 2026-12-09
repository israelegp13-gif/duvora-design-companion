const ADMIN_EMAIL = "israel.egp13@gmail.com";

function assertAdmin(email: unknown) {
  if (typeof email !== "string" || email.trim().toLowerCase() !== ADMIN_EMAIL) {
    throw new Error("ADMIN_FORBIDDEN");
  }
}

function dateLabel(month: Date) {
  return new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(month).replace(".", "");
}

export async function loadAdminSnapshot(email: unknown) {
  assertAdmin(email);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date();
  const nowIso = now.toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const [usersCount, couplesCount, membersResult, pendingInvites, acceptedInvites, expiredInvites, recentUsers, recentCouples, recentInvites] =
    await Promise.all([
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("couples").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("couple_members").select("couple_id"),
      supabaseAdmin.from("invitations").select("id", { count: "exact", head: true }).eq("status", "pending").gt("expires_at", nowIso),
      supabaseAdmin.from("invitations").select("id", { count: "exact", head: true }).eq("status", "accepted"),
      supabaseAdmin.from("invitations").select("id", { count: "exact", head: true }).eq("status", "expired"),
      supabaseAdmin.from("profiles").select("id,name,email,created_at").order("created_at", { ascending: false }).limit(6),
      supabaseAdmin.from("couples").select("id,name,created_at").order("created_at", { ascending: false }).limit(6),
      supabaseAdmin.from("invitations").select("id,status,created_at,expires_at,accepted_at,couple_id").order("created_at", { ascending: false }).limit(8),
    ]);

  const initialResults = [usersCount, couplesCount, membersResult, pendingInvites, acceptedInvites, expiredInvites, recentUsers, recentCouples, recentInvites];
  const initialError = initialResults.find((result) => result.error)?.error;
  if (initialError) throw new Error("Não foi possível carregar os indicadores administrativos.");

  const memberCounts = new Map<string, number>();
  for (const member of membersResult.data ?? []) {
    memberCounts.set(member.couple_id, (memberCounts.get(member.couple_id) ?? 0) + 1);
  }
  const totalCouples = couplesCount.count ?? 0;
  const connectedCouples = [...memberCounts.values()].filter((count) => count >= 2).length;
  const soloCouples = [...memberCounts.values()].filter((count) => count === 1).length;

  const months = Array.from({ length: 12 }, (_, index) => {
    const start = new Date(monthStart.getFullYear(), monthStart.getMonth() + index, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    return { start, end, label: dateLabel(start) };
  });

  const trend = await Promise.all(
    months.map(async (month) => {
      const [users, couples] = await Promise.all([
        supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", month.start.toISOString()).lt("created_at", month.end.toISOString()),
        supabaseAdmin.from("couples").select("id", { count: "exact", head: true }).gte("created_at", month.start.toISOString()).lt("created_at", month.end.toISOString()),
      ]);
      if (users.error || couples.error) throw new Error("Não foi possível carregar o histórico de crescimento.");
      return { label: month.label, users: users.count ?? 0, couples: couples.count ?? 0 };
    }),
  );

  return {
    totals: {
      users: usersCount.count ?? 0,
      couples: totalCouples,
      connectedCouples,
      soloCouples,
      pendingInvitations: pendingInvites.count ?? 0,
      acceptedInvitations: acceptedInvites.count ?? 0,
      expiredInvitations: expiredInvites.count ?? 0,
    },
    trend,
    recentUsers: recentUsers.data ?? [],
    recentCouples: (recentCouples.data ?? []).map((couple) => ({
      ...couple,
      memberCount: memberCounts.get(couple.id) ?? 0,
    })),
    recentInvitations: recentInvites.data ?? [],
    lastUpdated: now.toISOString(),
  };
}

export async function loadAdminTable(
  email: unknown,
  section: "users" | "couples" | "invitations",
  search: string,
  page: number,
) {
  assertAdmin(email);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const pageSize = 20;
  const from = Math.max(0, page) * pageSize;
  const to = from + pageSize - 1;
  const term = search.trim().replace(/[(),.*]/g, "").slice(0, 80);

  if (section === "users") {
    let query = supabaseAdmin.from("profiles").select("id,name,email,created_at", { count: "exact" });
    if (term) query = query.or("name.ilike.%" + term + "%,email.ilike.%" + term + "%");
    const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, to);
    if (error) throw new Error("Não foi possível carregar a lista de usuários.");
    return { section, rows: data ?? [], total: count ?? 0, page, pageSize };
  }

  if (section === "couples") {
    let query = supabaseAdmin.from("couples").select("id,name,created_at", { count: "exact" });
    if (term) query = query.ilike("name", "%" + term + "%");
    const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, to);
    if (error) throw new Error("Não foi possível carregar a lista de casais.");
    const ids = (data ?? []).map((couple) => couple.id);
    const members = ids.length
      ? await supabaseAdmin.from("couple_members").select("couple_id").in("couple_id", ids)
      : { data: [], error: null };
    if (members.error) throw new Error("Não foi possível carregar as conexões dos casais.");
    const memberCounts = new Map<string, number>();
    for (const member of members.data ?? []) memberCounts.set(member.couple_id, (memberCounts.get(member.couple_id) ?? 0) + 1);
    return {
      section,
      rows: (data ?? []).map((couple) => ({ ...couple, memberCount: memberCounts.get(couple.id) ?? 0 })),
      total: count ?? 0,
      page,
      pageSize,
    };
  }

  let query = supabaseAdmin.from("invitations").select("id,status,created_at,expires_at,accepted_at,couple_id", { count: "exact" });
  if (term) query = query.or("id.ilike.%" + term + "%,couple_id.ilike.%" + term + "%");
  const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw new Error("Não foi possível carregar a lista de convites.");
  return { section, rows: data ?? [], total: count ?? 0, page, pageSize };
}
