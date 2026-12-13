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

export type QuestionId = "name" | "children" | "children_details" | "accounts" | "dates" | "autonomy" | "feeling" | "contribution" | "expectations" | "unexpected" | "home" | "finances";
export const QUICK_STEPS: QuestionId[] = ["accounts", "dates", "autonomy", "unexpected", "home"];

export function questionnaireSteps(answers: AlignmentAnswers, quick = false): QuestionId[] {
  if (quick) return QUICK_STEPS;
  return [
    "name", "children",
    ...(answers.children === "yes" ? ["children_details" as const] : []),
    "accounts", "dates", "autonomy", "feeling", "contribution", "expectations", "unexpected", "home", "finances",
  ];
}

export function questionnaireProgress(answers: AlignmentAnswers, currentStep: string, quick = false) {
  const steps = questionnaireSteps(answers, quick);
  const index = Math.max(0, steps.indexOf(currentStep as QuestionId));
  return { current: index + 1, total: steps.length, percent: Math.round(((index + 1) / steps.length) * 100) };
}

export function canContinue(step: QuestionId, answers: AlignmentAnswers): boolean {
  switch (step) {
    case "name": return !!answers.name?.trim() && answers.name.trim().length <= 80;
    case "children": return !!answers.children;
    case "children_details": return !!answers.children_count && !!answers.child_phases?.length && !!answers.child_expenses;
    case "accounts": return !!answers.accounts;
    case "dates": return !!answers.dates;
    case "autonomy": return !!answers.autonomy;
    case "feeling": return !!answers.feeling;
    case "contribution": return !!answers.contribution?.length;
    case "expectations": return !!answers.owe?.length && !!answers.expect?.length;
    case "unexpected": return !!answers.unexpected;
    case "home": return !!answers.home && (answers.home_note?.length ?? 0) <= 500;
    case "finances": return true;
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

export type ComparisonTheme = "accounts" | "dates" | "autonomy" | "unexpected" | "home";
export type ComparisonPerson = { name: string } & Pick<AlignmentAnswers, ComparisonTheme>;
export type ComparisonStatus = "aligned" | "almost" | "talk";
export type ComparisonTopic = { theme: ComparisonTheme; mine: string; theirs: string; status: ComparisonStatus; prompt: string };

export const THEME_LABELS: Record<ComparisonTheme, string> = {
  accounts: "Divisão das contas", dates: "Dates e presentes", autonomy: "Autonomia financeira", unexpected: "Imprevistos", home: "Casa e cuidado",
};

const LABELS: Record<ComparisonTheme, Record<string, string>> = {
  accounts: { one: "Um paga a maior parte", half: "Meio a meio", proportional: "Proporcional à renda", undecided: "Ainda não combinamos" },
  dates: { me: "Eu costumo pagar", partner: "Meu parceiro(a) costuma pagar", split: "Dividimos", depends: "Depende da ocasião ou da renda" },
  autonomy: { none: "Nenhum valor separado", small: "Uma parte pequena, até 5%", medium: "Uma parte média, de 10% a 15%", large: "Bastante, 20% ou mais" },
  unexpected: { nothing: "Nada muda", recalculate: "Recalculamos pela renda", worker_covers: "Quem trabalha banca mais", never: "Nunca falamos disso" },
  home: { valuable: "Sim, tem muito valor", partly: "Em parte", separate: "Não, cada um cuida do seu", talk: "Quero conversar sobre isso" },
};
export function answerLabel(theme: ComparisonTheme, value: string | undefined) {
  return value ? LABELS[theme][value] ?? "Resposta não informada" : "Resposta não informada";
}

const PROMPTS: Record<ComparisonTheme, string> = {
  accounts: "O que faria a divisão das contas parecer justa e tranquila para cada um de vocês?",
  dates: "Como vocês podem combinar carinho, dates e presentes sem transformar afeto em obrigação?",
  autonomy: "Qual valor livre deixaria cada um confortável, sem perder de vista os planos em comum?",
  unexpected: "Se a renda mudar, qual seria o primeiro combinado que vocês gostariam de revisar juntos?",
  home: "Que formas de cuidado — dinheiro, tempo ou tarefas — cada um gostaria de ver reconhecidas?",
};

export function compareAlignment(me: ComparisonPerson, partner: ComparisonPerson): { topics: ComparisonTopic[]; aligned: number; title: string } {
  const themes: ComparisonTheme[] = ["accounts", "dates", "autonomy", "unexpected", "home"];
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
  const accountRule = a.accounts === "half" ? "50/50" : a.accounts === "proportional" ? "proporcional à renda" : a.accounts === "one" ? "70/30 ou outra proporção a combinar" : "a definir juntos";
  const autonomy = a.autonomy === "none" ? "conversar sobre um primeiro valor livre" : a.autonomy === "small" ? "até 5% livres para cada um" : a.autonomy === "medium" ? "de 10% a 15% livres para cada um" : a.autonomy === "large" ? "20% ou mais livres para cada um" : "um valor livre a combinar";
  const feeling = a.feeling === "calm" ? "manter um tom direto e sereno" : a.feeling === "anxious" ? "usar um ritmo mais pausado e previsível" : a.feeling === "guilt" ? "evitar cobranças e começar por fatos e necessidades" : "começar por conversas curtas, sem exigir falar de tudo de uma vez";
  const suggestions: AlignmentSuggestion[] = [
    { id: "accounts", title: "Contas e potes", detail: `Conversem sobre potes separados e uma regra ${accountRule}. Nenhuma regra foi alterada.` },
    { id: "dates", title: "Pote de afeto", detail: "Criem, se quiserem, um pote para dates e presentes com um teto combinado por vocês — sem valor automático." },
    { id: "autonomy", title: "Autonomia", detail: `Uma possibilidade é ${autonomy}, com contas privadas ligadas ou não ao ambiente comum. É apenas uma sugestão.` },
    { id: "feeling", title: "Ritmo e tom da Aura", detail: `Para futuras conversas, vocês podem ${feeling}. Nenhuma preferência foi alterada.` },
    { id: "contribution", title: "Contrapartidas", detail: "Vale montar uma tela de contribuições que reconheça dinheiro, tempo, organização e cuidado da casa." },
    { id: "unexpected", title: "Revisão dos combinados", detail: a.unexpected === "never" ? "Que tal marcar uma primeira conversa sobre imprevistos e definir quando revisar o combinado?" : "Combinem uma revisão periódica para ajustar o acordo quando a renda ou a rotina mudar." },
  ];
  if (a.children === "yes" || a.children === "planning") suggestions.push({ id: "children", title: "Filhos e educação", detail: "Vocês podem criar a categoria Filhos, um pote dos filhos, o objetivo Educação e avisos de mensalidades ou parcelas escolares. Nada foi criado automaticamente." });
  return suggestions;
}

export function alignmentStatus(input: { exists: boolean; completed: boolean; hasPartner: boolean; comparisonAvailable: boolean; partnerCompleted?: boolean | undefined }) {
  if (input.comparisonAvailable) return "Alinhamento disponível";
  if (input.completed && input.hasPartner && !input.partnerCompleted) return "Aguardando parceiro";
  if (input.completed) return "Concluído";
  return input.exists ? "Em andamento" : "Não iniciado";
}
