<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Money is integer cents end to end (`amount_cents`); format only at display via `brl()` in src/lib/finance.ts. Why: exact arithmetic.
- Balance/forecast math lives in pure functions in src/lib/finance.ts, covered by src/test/finance.test.ts. Why: keeps formulas testable.
- Couple joins/invites/disconnects go through SECURITY DEFINER RPCs (ensure_couple, create_invitation, accept_invitation, disconnect_partner); clients never write couple_members. Why: atomic checks for the 2-member limit.
- Live sync uses data-free broadcasts on private topics `couple:<id>` and `user:<id>` rung by DB triggers; clients refetch on ring. Why: deletes and RLS-safe updates.
- Partner notifications are created by DB triggers on transactions and category limits, not by client code. Why: can't be skipped or forged.
- Signed-in pages live under src/routes/_authenticated/; `/` redirects to `/inicio`.

- Category-limit math and adaptive slider mapping live in pure functions in src/lib/finance.ts; history-based pace is separate from the scheduled forecast. Why: testable budgets without changing the forecast formula.
- Category limits are persistent monthly caps shared by couple; their UI lives at /limites under the authenticated layout and mutations invalidate the limits query. Why: both partners see the same budget.
- Categories retain globally unique text IDs; NULL ownership means defaults, otherwise RLS scopes to the couple. Creation uses an invoker RPC with a stable request UUID and atomic optional limit; category-reference triggers prevent cross-couple links. Why: preserve historical foreign keys and make retries safe.
- useCategories scopes its cache by user/couple and refetches on private category doorbells; all consumers use this hook. Why: shared selectors stay current without exposing another household's categories.
- Bank accounts belong to the couple (owner_id NULL = shared); balance = initial + audited adjustments + paid entries dated ≤ today + transfers, via accountBalance() in finance.ts. Transfers live in account_transfers, never in transactions. Why: real balances without touching income/expense math.
- Email auth uses AuthEmailForm for all screen sizes; /auth owns post-session invitation/welcome navigation, and recovery blocks that navigation until finished. Why: one form and no competing redirects.
- Signup sends full_name metadata to the existing profile trigger; no client profile inserts or identity linking. Why: preserve existing users and ownership.


## Frontend design skill
- For any task that creates or materially changes user-facing UI, read and apply `.agents/skills/frontend-design/SKILL.md` before implementation.
- The upstream Anthropic Frontend Design skill is preserved there with a DUVORA-specific adaptation. The DUVORA adaptation is authoritative whenever generic guidance conflicts with the approved brand, product behavior, accessibility, or existing architecture.
- Keep the approved DUVORA palette (deep green `#263F36`, ivory `#EDE9DF`, sage `#A9B9A6`, terracotta `#C98F72`) and typography (Manrope + Inter). Do not introduce a new visual identity without explicit user approval.
- This skill applies to frontend and visual work, not backend-only tasks.
