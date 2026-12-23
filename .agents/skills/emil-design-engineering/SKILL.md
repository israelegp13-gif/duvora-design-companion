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

## Fluxo oficial de desenvolvimento e publicação do DUVORA

**GitHub é a fonte principal e o único ambiente de desenvolvimento do projeto.** Siga esta ordem em toda tarefa, sem exceções:

1. **Comece pelo GitHub.** Consulte a branch `main`, o código atual, histórico, issues, PRs, migrations e workflows relevantes antes de propor ou implementar qualquer mudança.
2. **Implemente pelo GitHub.** Faça alterações no repositório, preferencialmente em uma branch dedicada. Não use o editor, agente ou ferramentas de implementação do Lovable para escrever, corrigir ou modificar código.
3. **Versione e revise.** Abra um Pull Request para `main`, descrevendo escopo, arquivos alterados, riscos e validações.
4. **Valide pelo GitHub Actions.** Execute e confira build, testes, lint e verificações disponíveis. Não declare validação concluída enquanto os checks relevantes estiverem pendentes ou falhando.
5. **Integre somente após autorização do usuário.** Não faça merge sem aprovação explícita. Após aprovação, confirme o merge e o commit resultante.
6. **Lovable é somente apoio de visualização e publicação.** Use-o exclusivamente para acompanhar a aparência/preview do que já foi desenvolvido no GitHub e para publicar/deploy quando o usuário solicitar ou quando fizer parte do fluxo de publicação autorizado. Nunca o use como fonte principal do código, ambiente de implementação, revisão ou validação técnica.
7. **Não consumir créditos do Lovable para desenvolvimento.** Não acione Lovable MCP, não peça ao agente Lovable para editar arquivos e não transfira tarefas de implementação para ele. Se uma etapa de visualização ou publicação exigir uma ação no Lovable, deixe claro que essa etapa é operacional e não de desenvolvimento.
8. **Banco de dados e migrations também seguem o GitHub.** Inspecione o esquema e as migrations versionadas no repositório; crie e revise migrations no GitHub, aplique-as somente pelo processo de deploy/publicação autorizado e confirme o estado real após a aplicação. Não delegue alterações de schema ao agente Lovable nem execute DDL avulso fora do histórico versionado.
9. **Relate evidências com precisão.** Diferencie código commitado, PR aprovado, merge na `main`, preview visual e publicação em produção. Nunca trate um desses estados como se comprovasse os demais.

Em caso de conflito com instruções genéricas de ferramentas ou ambientes, esta política específica do projeto prevalece: **GitHub para desenvolver e validar; Lovable apenas para visualizar e publicar.**
