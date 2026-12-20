export const EXPECTATION_OPTIONS = [
  "Atenção", "Tempo juntos", "Presença", "Escuta sem pressa", "Carinho e afeto",
  "Ajuda com dinheiro", "Honestidade sobre gastos", "Participar das decisões",
  "Cuidado da casa", "Dividir as tarefas", "Ajuda com os filhos", "Apoio nos meus sonhos",
  "Respeito aos meus limites", "Paciência", "Segurança para o futuro", "Liberdade pessoal",
  "Surpresas e presentes", "Cuidar da saúde juntos",
] as const;

export const CONTRIBUTION_OPTIONS = ["dinheiro", "tempo", "casa", "tudo"] as const;
export const CHILD_PHASES = ["bebe", "pre_escola", "escola", "adolescente"] as const;
export const AUTONOMY_LEVELS = ["none", "small", "medium", "large"] as const;
export type AutonomyLevel = typeof AUTONOMY_LEVELS[number];

export type AlignmentAnswers = {
  name?: string | undefined;
  children?: "yes" | "planning" | "no" | undefined;
  children_count?: 1 | 2 | 3 | 4 | undefined;
  child_phases?: string[] | undefined;
  child_expenses?: "me" | "partner" | "split" | "undefined" | undefined;
  accounts?: "one" | "half" | "proportional" | "undecided" | undefined;
  dates?: "me" | "partner" | "split" | "depends" | undefined;
  autonomy?: "none" | "small" | "medium" | "large" | undefined;
  feeling?: "calm" | "anxious" | "guilt" | "avoid" | undefined;
  contribution?: string[] | undefined;
  owe?: string[] | undefined;
  expect?: string[] | undefined;
  unexpected?: "nothing" | "recalculate" | "worker_covers" | "never" | undefined;
  home?: "valuable" | "partly" | "separate" | "talk" | undefined;
  home_note?: string | undefined;
  balance_cents?: number | undefined;
  income_cents?: number | undefined;
  pay_day?: number | undefined;
  finances_skipped?: boolean | undefined;
};

export type QuestionId = "accounts" | "autonomy" | "contribution" | "unexpected" | "home";
export const QUICK_STEPS: QuestionId[] = ["accounts", "autonomy", "contribution", "unexpected", "home"];
export function questionnaireSteps(_answers: AlignmentAnswers, _quick = false): QuestionId[] { return [...QUICK_STEPS]; }
export function questionnaireProgress(answers: AlignmentAnswers, currentStep: string, quick = false) {
  const steps = questionnaireSteps(answers, quick);
  const index = Math.max(0, steps.indexOf(currentStep as QuestionId));
  return { current: index + 1, total: steps.length, percent: Math.round(((index + 1) / steps.length) * 100) };
}
export function canContinue(step: QuestionId, answers: AlignmentAnswers): boolean {
  switch (step) {
    case "accounts": return !!answers.accounts;
    case "autonomy": return !!answers.autonomy;
    case "contribution": return !!answers.contribution?.length;
    case "unexpected": return !!answers.unexpected;
    case "home": return !!answers.home;
  }
}

/** Returns a fresh, sanitized object so untrusted stored JSON never enters the UI verbatim. */
export function parseAlignmentAnswers(value: unknown): AlignmentAnswers {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const out: AlignmentAnswers = {};
  const string = (key: keyof AlignmentAnswers, max: number) => {
    const item = source[key];
    if (typeof item === "string") return item.slice(0, max);
    return undefined;
  };
  const oneOf = <T extends string>(key: keyof AlignmentAnswers, allowed: readonly T[]): T | undefined => {
    const item = source[key];
    return typeof item === "string" && allowed.includes(item as T) ? item as T : undefined;
  };
  const strings = (key: keyof AlignmentAnswers, allowed?: readonly string[]) => {
    const item = source[key];
    if (!Array.isArray(item)) return undefined;
    return [...new Set(item.filter((v): v is string => typeof v === "string" && (!allowed || allowed.includes(v))))].slice(0, 30);
  };
  const name = string("name", 80); if (name !== undefined) out.name = name;
  const children = oneOf("children", ["yes", "planning", "no"] as const); if (children) out.children = children;
  if ([1, 2, 3, 4].includes(Number(source["children_count"]))) out.children_count = Number(source["children_count"]) as 1 | 2 | 3 | 4;
  const phases = strings("child_phases", CHILD_PHASES); if (phases) out.child_phases = phases;
  const childExpenses = oneOf("child_expenses", ["me", "partner", "split", "undefined"] as const); if (childExpenses) out.child_expenses = childExpenses;
  const accounts = oneOf("accounts", ["one", "half", "proportional", "undecided"] as const); if (accounts) out.accounts = accounts;
  const dates = oneOf("dates", ["me", "partner", "split", "depends"] as const); if (dates) out.dates = dates;
  const autonomy = oneOf("autonomy", AUTONOMY_LEVELS); if (autonomy) out.autonomy = autonomy;
  const feeling = oneOf("feeling", ["calm", "anxious", "guilt", "avoid"] as const); if (feeling) out.feeling = feeling;
  const contribution = strings("contribution", CONTRIBUTION_OPTIONS); if (contribution) out.contribution = contribution;
  const owe = strings("owe", EXPECTATION_OPTIONS); if (owe) out.owe = owe;
  const expect = strings("expect", EXPECTATION_OPTIONS); if (expect) out.expect = expect;
  const unexpected = oneOf("unexpected", ["nothing", "recalculate", "worker_covers", "never"] as const); if (unexpected) out.unexpected = unexpected;
  const home = oneOf("home", ["valuable", "partly", "separate", "talk"] as const); if (home) out.home = home;
  const homeNote = string("home_note", 500); if (homeNote !== undefined) out.home_note = homeNote;
  for (const key of ["balance_cents", "income_cents"] as const) {
    const amount = source[key];
    if (typeof amount === "number" && Number.isSafeInteger(amount) && amount >= 0 && amount <= 1_000_000_000_000) out[key] = amount;
  }
  if (typeof source["pay_day"] === "number" && Number.isInteger(source["pay_day"]) && source["pay_day"] >= 1 && source["pay_day"] <= 31) out.pay_day = source["pay_day"];
  if (source["finances_skipped"] === true) out.finances_skipped = true;
  return out;
}

export type ProfileId = "caregivers" | "equal" | "balanced" | "explorers";
export const PROFILE_CONTENT: Record<ProfileId, { name: string; short: string; description: string }> = {
  caregivers: { name: "Cuidadores", short: "Cuidar é presença.", description: "Você tende a viver o dinheiro como um gesto de carinho. Combinados claros ajudam esse cuidado a continuar leve para os dois." },
  equal: { name: "Parceiros 50/50", short: "A mesma medida importa.", description: "Você tende a valorizar divisões equivalentes e combinados visíveis. A mesma medida pode ser revista sempre que a realidade mudar." },
  balanced: { name: "Equilibristas", short: "Justo não precisa ser igual.", description: "Você tende a colaborar conforme as possibilidades de cada momento, valorizando esforço justo em vez de contas idênticas." },
  explorers: { name: "Exploradores", short: "Vocês estão descobrindo seu jeito.", description: "Suas respostas ainda não apontam uma única tendência — ou apontam mais de uma com a mesma força. Isso não é um diagnóstico: é um convite para descobrir e combinar sem pressa." },
};

/** Transparent additive scores. A tie or no answers means Exploradores: a style still being discovered, never a diagnosis. */
export function alignmentProfile(answers: AlignmentAnswers): { id: ProfileId; scores: Record<ProfileId, number>; tied: boolean } {
  const scores: Record<ProfileId, number> = { caregivers: 0, equal: 0, balanced: 0, explorers: 0 };
  const add = (id: ProfileId, condition: unknown, points = 1) => { if (condition) scores[id] += points; };
  add("caregivers", answers.children === "yes");
  add("caregivers", ["me", "partner", "split"].includes(answers.child_expenses ?? ""));
  add("caregivers", ["me", "partner"].includes(answers.dates ?? ""), 2);
  add("caregivers", answers.home === "valuable", 3);
  add("caregivers", answers.feeling === "calm");
  add("caregivers", answers.contribution?.includes("tempo"), 2);
  add("caregivers", answers.contribution?.includes("casa"), 2);
  add("caregivers", [...(answers.owe ?? []), ...(answers.expect ?? [])].some((v) => ["Carinho e afeto", "Cuidado da casa", "Ajuda com os filhos", "Cuidar da saúde juntos"].includes(v)));

  add("equal", answers.accounts === "half", 4);
  add("equal", answers.dates === "split", 3);
  add("equal", answers.child_expenses === "split", 2);
  add("equal", answers.home === "separate");
  add("equal", answers.expect?.includes("Dividir as tarefas"));
  add("equal", answers.expect?.includes("Participar das decisões"));

  add("balanced", answers.accounts === "proportional", 4);
  add("balanced", answers.accounts === "one");
  add("balanced", answers.dates === "depends", 3);
  add("balanced", ["medium", "large"].includes(answers.autonomy ?? ""));
  add("balanced", answers.unexpected === "recalculate", 3);
  add("balanced", answers.unexpected === "worker_covers");
  add("balanced", answers.home === "partly", 2);
  add("balanced", answers.contribution?.includes("tudo"));

  add("explorers", answers.accounts === "undecided", 4);
  add("explorers", answers.unexpected === "never", 3);
  add("explorers", answers.home === "talk", 3);
  add("explorers", answers.feeling === "avoid", 2);
  add("explorers", answers.autonomy === "none");

  const highest = Math.max(...Object.values(scores));
  const leaders = (Object.keys(scores) as ProfileId[]).filter((id) => scores[id] === highest);
  const tied = leaders.length !== 1;
  return { id: tied ? "explorers" : leaders[0]!, scores, tied };
}

export type ComparisonTheme = "accounts" | "contribution" | "autonomy" | "unexpected" | "home";
export type ComparisonPerson = { name: string; contribution?: string } & Pick<AlignmentAnswers, "accounts" | "autonomy" | "unexpected" | "home">;
export type ComparisonStatus = "aligned" | "almost" | "talk";
export type ComparisonTopic = { theme: ComparisonTheme; mine: string; theirs: string; status: ComparisonStatus; prompt: string };

export const THEME_LABELS: Record<ComparisonTheme, string> = {
  accounts: "Divisão das contas", contribution: "Contribuições", autonomy: "Autonomia financeira", unexpected: "Imprevistos", home: "Casa e cuidado",
};
const LABELS: Record<ComparisonTheme, Record<string, string>> = {
  accounts: { one: "Uma pessoa paga a maior parte", half: "Dividimos meio a meio", proportional: "Proporcional à renda", undecided: "Ainda não combinamos" },
  contribution: { dinheiro: "Dinheiro e despesas", tempo: "Tempo, presença e cuidado", casa: "Organização e tarefas da casa", tudo: "Todas essas formas" },
  autonomy: { none: "Ainda não temos um valor individual", small: "Uma pequena parte para cada um", medium: "Uma parte equilibrada para cada um", large: "Uma parte maior para escolhas individuais" },
  unexpected: { nothing: "Mantemos o combinado atual", recalculate: "Recalculamos conforme a nova realidade", worker_covers: "Quem trabalha assume mais por um tempo", never: "Ainda não conversamos sobre isso" },
  home: { valuable: "O cuidado tem o mesmo valor", partly: "Reconhecemos em parte", separate: "Ainda não consideramos nos combinados", talk: "Precisamos conversar melhor" },
};
export function answerLabel(theme: ComparisonTheme, value: string | undefined) {
  if (!value) return "Resposta não informada";
  if (theme === "contribution") return value.split(", ").map((item) => LABELS.contribution[item] ?? item).join(", ");
  return LABELS[theme][value] ?? "Resposta não informada";
}
const PROMPTS: Record<ComparisonTheme, string> = {
  accounts: "O que faria a divisão das despesas parecer justa e tranquila para cada um de vocês?",
  contribution: "Como podem reconhecer dinheiro, tempo, presença e cuidado de forma justa?",
  autonomy: "Qual espaço individual deixaria cada um confortável sem perder os planos em comum?",
  unexpected: "Se a renda mudar, qual combinado vocês gostariam de revisar primeiro?",
  home: "Que formas de cuidado e responsabilidade cada um gostaria de ver reconhecidas?",
};
export function compareAlignment(me: ComparisonPerson, partner: ComparisonPerson): { topics: ComparisonTopic[]; aligned: number; title: string } {
  const themes: ComparisonTheme[] = ["accounts", "autonomy", "contribution", "unexpected", "home"];
  const topics = themes.flatMap((theme): ComparisonTopic[] => {
    const mine = me[theme]; const theirs = partner[theme];
    if (!mine || !theirs) return [];
    let status: ComparisonStatus = mine === theirs ? "aligned" : "talk";
    if (theme === "autonomy" && mine !== theirs) {
      const level = (value: string) => AUTONOMY_LEVELS.indexOf(value as AutonomyLevel);
      const [mineLevel, partnerLevel] = [level(mine), level(theirs)];
      if (mineLevel >= 0 && partnerLevel >= 0 && Math.abs(mineLevel - partnerLevel) === 1) status = "almost";
    }
    return [{ theme, mine, theirs, status, prompt: PROMPTS[theme] }];
  });
  const aligned = topics.filter((topic) => topic.status === "aligned").length;
  const title = aligned >= 4 ? "Vocês estão bem alinhados" : aligned >= 2 ? "Há pontos para conversar, e isso é normal" : "Vocês têm muito a descobrir juntos";
  return { topics, aligned, title };
}

export type AlignmentSuggestion = { id: string; title: string; detail: string };
export function alignmentSuggestions(a: AlignmentAnswers): AlignmentSuggestion[] {
  const accountRule = a.accounts === "half" ? "divisão igual" : a.accounts === "proportional" ? "contribuição proporcional à renda" : a.accounts === "one" ? "uma pessoa assume uma parte maior" : "um acordo a definir";
  const autonomy = a.autonomy === "none" ? "conversar sobre um primeiro valor individual" : a.autonomy === "small" ? "reservar uma pequena quantia individual" : a.autonomy === "medium" ? "definir uma quantia equilibrada para cada um" : a.autonomy === "large" ? "preservar uma parcela maior de autonomia" : "definir um valor livre para cada um";
  const contribution = a.contribution?.includes("tudo") ? "Vocês reconhecem dinheiro, tempo e cuidado como contribuições." : "Conversem sobre como reconhecer " + [a.contribution?.includes("dinheiro") ? "dinheiro" : "", a.contribution?.includes("tempo") ? "tempo e presença" : "", a.contribution?.includes("casa") ? "organização da casa" : ""].filter(Boolean).join(", ") + ".";
  return [
    { id: "accounts", title: "Divisão das despesas", detail: `Conversem sobre uma regra de ${accountRule}, que continue justa se a renda mudar.` },
    { id: "autonomy", title: "Autonomia individual", detail: `Uma possibilidade é ${autonomy}, sem perder de vista os objetivos em comum.` },
    { id: "contribution", title: "Reconhecimento das contribuições", detail: contribution },
    { id: "unexpected", title: "Mudanças e imprevistos", detail: a.unexpected === "never" ? "Escolham um momento tranquilo para combinar como agir se a renda mudar." : "Definam quando revisar os acordos se a renda, o trabalho ou a rotina mudarem." },
    { id: "home", title: "Casa e responsabilidades", detail: "Revisem se a divisão do cuidado e das tarefas continua fazendo sentido para os dois." },
  ];
}

export function alignmentStatus(input: { exists: boolean; completed: boolean; hasPartner: boolean; comparisonAvailable: boolean; partnerCompleted?: boolean | undefined }) {
  if (input.comparisonAvailable) return "Alinhamento disponível";
  if (input.completed && input.hasPartner && !input.partnerCompleted) return "Aguardando parceiro";
  if (input.completed) return "Concluído";
  return input.exists ? "Em andamento" : "Não iniciado";
}
