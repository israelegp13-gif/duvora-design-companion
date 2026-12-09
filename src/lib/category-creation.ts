import { z } from "zod";

// Persist actual colors, not CSS variable names: charts also consume this data.
export const categoryColors = [
  { name: "Verde floresta", value: "oklch(0.344 0.035 169.5)" },
  { name: "Verde suave", value: "oklch(0.56 0.06 160)" },
  { name: "Terracota", value: "oklch(0.52 0.1 45)" },
  { name: "Dourado", value: "oklch(0.48 0.09 70)" },
  { name: "Verde folha", value: "oklch(0.45 0.09 155)" },
  { name: "Azul", value: "oklch(0.398 0.07 227.392)" },
] as const;
export const categoryIcons = [
  { name: "Casa", path: "M3 11l9-8 9 8v9H3zM9 20v-6h6v6" },
  { name: "Compras", path: "M6 7h12l2 14H4zM9 7V5a3 3 0 0 1 6 0v2" },
  { name: "Coração", path: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" },
  { name: "Estudos", path: "M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5" },
  { name: "Trabalho", path: "M4 6h16v14H4zM8 6V3h8v3M4 11h16" },
  { name: "Mais", path: "M12 5v14M5 12h14" },
] as const;

export const categoryCreationSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da categoria").max(60, "Use até 60 caracteres"),
  type: z.enum(["expense", "income"]),
  color: z.string().refine((v) => categoryColors.some((c) => c.value === v), "Escolha uma cor"),
  icon: z.string().refine((v) => categoryIcons.some((i) => i.path === v), "Escolha um ícone"),
  limitCents: z.number().int().min(0, "O limite não pode ser negativo").max(100000000000, "Limite muito alto"),
}).refine((v) => v.type === "expense" || v.limitCents === 0, { message: "Receitas não têm limite", path: ["limitCents"] });