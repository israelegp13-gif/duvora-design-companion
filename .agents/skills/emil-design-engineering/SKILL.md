---
name: emil-design-engineering
description: Workflow de design engineering específico do DUVORA.
---

# Emil Design Engineering — DUVORA

Referência de trabalho versionada no repositório; não representa instalação de um agente externo.

## Antes de implementar
1. Inspecione rota, componentes, tokens, persistência, permissões e comportamento responsivo.
2. Defina a tarefa principal e implemente a menor mudança coerente.
3. Preserve a paleta aprovada (#263F36, #EDE9DF, #A9B9A6, #C98F72) e Manrope/Inter.
4. Preserve Aura como entidade luminosa, não humana e etérea.
5. Mapeie o estado real de cada interação antes de desenhar feedback.

## Padrões
- Mobile-first, com revisão em telas largas.
- Hierarquia e respiro antes de adicionar cards ou decoração.
- Movimento apenas quando comunica ação ou mudança de estado; respeitar prefers-reduced-motion.
- Foco visível, rótulos semânticos, áreas de toque confortáveis e mensagens acessíveis.
- Português brasileiro claro, ativo e sem julgamentos.

## Confiança e dados
- Preservar ownership, RLS, consentimento e privacidade.
- Confirmar sucesso visual somente depois da confirmação do backend.
- Durante gravações, explicar o que acontece; em falhas, preservar entradas e permitir nova tentativa.
- Nunca afirmar que uma sugestão alterou configurações financeiras.
- Manter compatibilidade com respostas legadas ao simplificar fluxos.

## Revisão
- [ ] Fluxo e contratos de dados inspecionados.
- [ ] Nenhum cálculo financeiro ou permissão alterado sem necessidade.
- [ ] Mobile/desktop, teclado e movimento reduzido revisados.
- [ ] Testes, lint e build executados quando disponíveis.
- [ ] PR descreve exatamente o que foi validado.