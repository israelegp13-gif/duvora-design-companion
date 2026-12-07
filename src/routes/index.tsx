import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Duvora — Finanças a dois" },
    { name: "description", content: "Organize receitas, despesas e limites mensais do casal no Duvora." },
    { property: "og:title", content: "Duvora — Finanças a dois" },
    { property: "og:description", content: "Organize receitas, despesas e limites mensais do casal no Duvora." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  beforeLoad: () => {
    throw redirect({ to: "/inicio" });
  },
});
