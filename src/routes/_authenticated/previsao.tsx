import { createFileRoute } from "@tanstack/react-router";
import { Reports } from "@/components/app/Reports";

export const Route = createFileRoute("/_authenticated/previsao")({
  head: () => ({ meta: [{ title: "Relatórios — Duvora" }, { name: "description", content: "Acompanhe os resultados e a projeção das finanças do casal." }, { property: "og:title", content: "Relatórios — Duvora" }, { property: "og:description", content: "Acompanhe os resultados e a projeção das finanças do casal." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Reports,
});
