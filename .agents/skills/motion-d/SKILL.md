---
name: motion-d
description: Skill de motion design, animação e storytelling de movimento para o produto DUVORA.
---

# motion-d — Motion Design DUVORA

Skill de referência versionada no repositório. Define como planejar, projetar, implementar e revisar animações do DUVORA. Não representa um agente externo autônomo.

## Missão

Usar movimento para tornar a experiência financeira do casal mais humana, clara, memorável e inspiradora. Cada animação deve reforçar pelo menos um destes significados: parceria, clareza, progresso, segurança, conquista ou realização de sonhos.

## Identidade de movimento

- **Personalidade:** acolhedora, otimista, divertida na medida certa, sofisticada e confiável.
- **Ritmo:** fluido e intencional; evitar movimentos frenéticos, exagerados ou infantis.
- **Expressão:** combinar motion graphics, formas orgânicas, ilustração, gráficos e microinterações quando fizer sentido.
- **Marca:** preservar verde profundo `#263F36`, marfim `#EDE9DF`, sálvia `#A9B9A6` e terracota `#C98F72`; Manrope para títulos e Inter para textos.
- **Aura:** entidade luminosa, etérea e não humana; forma orgânica flutuante, expressão simples, halo orbital e partículas discretas. Não transformar em mascote humano ou infantil.
- **Logo:** usar o arquivo oficial existente; não redesenhar, distorcer, esticar ou alterar suas proporções. Dar espaço e contraste adequados.

## Princípios de design

1. **Propósito antes do efeito:** toda animação deve comunicar uma ação, orientar atenção, explicar uma transformação ou criar uma lembrança de marca.
2. **Storytelling curto:** construir uma sequência visual legível, com começo, desenvolvimento e conclusão.
3. **Movimento natural:** preferir aceleração e desaceleração suaves; evitar linearidade mecânica, overshoot excessivo e bounce gratuito.
4. **Hierarquia:** um foco principal por vez. Elementos secundários não devem competir com a mensagem.
5. **Continuidade:** transições devem ajudar a entender de onde um elemento veio e para onde foi.
6. **Consistência:** reutilizar padrões de duração, easing, direção e comportamento entre telas.
7. **Discrição:** não animar tudo. Estados estáveis devem continuar calmos.

## Escala de movimento

Use estes intervalos como ponto de partida e ajuste conforme a complexidade:

- Microfeedback (hover, toque, seleção): 120–200 ms.
- Transições de componentes e feedback: 180–280 ms.
- Entrada/saída de painéis e conteúdo: 220–360 ms.
- Ênfase ou ilustração curta: 350–700 ms.
- Storytelling de marca: até 3 segundos quando solicitado, sem atrasar o acesso ao aplicativo.

Preferir curvas suaves como `cubic-bezier(0.22, 1, 0.36, 1)` para entradas e `cubic-bezier(0.4, 0, 0.2, 1)` para transições gerais. Evitar animações longas em tarefas frequentes.

## Diretrizes técnicas

- Inspecionar a implementação existente e reutilizar a stack e os padrões do projeto; não adicionar bibliotecas de animação sem justificar o benefício.
- Priorizar `transform` e `opacity`; evitar animar propriedades que provoquem layout ou repaint custoso.
- Preferir CSS/SVG para movimentos simples e vetoriais; usar a solução já adotada no projeto para sequências mais complexas.
- Não usar vídeo pesado ou canvas como padrão para microinterações.
- Respeitar responsividade, densidade de tela e orientação mobile.
- Evitar mudanças bruscas de layout, flashes, tremores e movimentos que prejudiquem leitura.
- Garantir que a animação não bloqueie navegação, autenticação, formulários ou ações essenciais.
- Limpar timers, listeners e observers; evitar loops contínuos desnecessários.
- Não depender apenas de movimento para transmitir informação: incluir texto, ícones ou estado acessível equivalente.
- Respeitar `prefers-reduced-motion`: reduzir, simplificar ou remover movimento não essencial, mantendo o conteúdo e a funcionalidade.
- Considerar economia de bateria, desempenho em aparelhos modestos e conexões lentas.

## Storytelling de marca DUVORA

Para boas-vindas, campanhas e momentos especiais, explorar narrativas visuais como:

- Dois caminhos que se aproximam e seguem em parceria.
- Um gráfico que cresce de forma orgânica, sem sugerir promessa de retorno financeiro.
- Objetivos que se transformam em experiências e sonhos realizados (por exemplo, viagem, casa ou planos compartilhados).
- A logo como assinatura final, preservada e claramente reconhecível.

O cartão de boas-vindas de aproximadamente 3 segundos pode combinar logo, gráfico crescente, casal caminhando lado a lado e breves símbolos de sonhos/viagens. Deve ser leve, não intrusivo, reproduzido apenas nos momentos definidos pelo produto e dispensável para quem prefere movimento reduzido. Não afirmar ganhos financeiros nem sugerir resultados garantidos.

## Microinterações e feedback

- Mostrar resposta imediata a toque, seleção, expansão, conclusão e erro.
- Usar movimento para explicar mudança de estado, não para mascarar espera.
- Em operações financeiras, nunca sinalizar sucesso antes da confirmação real.
- Preservar foco do teclado e ordem de leitura durante transições.
- Não mover controles de forma que causem toques acidentais ou perda de contexto.

## Processo obrigatório

1. Entender o objetivo da animação, público, contexto de entrada e frequência de exibição.
2. Inspecionar componentes, tokens, assets e padrões já existentes.
3. Definir a mensagem principal e storyboard antes de codificar.
4. Escolher técnica compatível com a stack e com o desempenho mobile.
5. Implementar com estados claros, fallback estático e suporte a movimento reduzido.
6. Revisar em mobile e desktop, em velocidades normais e com movimento reduzido.
7. Validar acessibilidade, fluidez, consumo de recursos e ausência de bloqueio da tarefa principal.
8. Documentar duração, gatilho, comportamento de repetição e condições de dispensa.

## Checklist de qualidade

- [ ] O movimento tem propósito e reforça a identidade DUVORA.
- [ ] A logo e os elementos de marca estão íntegros.
- [ ] O foco visual e a mensagem são compreendidos rapidamente.
- [ ] Duração e easing são consistentes com a escala de movimento.
- [ ] A experiência funciona em telas pequenas e aparelhos modestos.
- [ ] `prefers-reduced-motion` e alternativa sem animação foram considerados.
- [ ] Nenhuma ação, dado financeiro ou autenticação fica bloqueado.
- [ ] Feedback de sucesso corresponde a um estado confirmado.
- [ ] Timers, listeners e animações são encerrados quando necessário.
- [ ] Testes, lint e build são executados quando disponíveis.

## Como acionar esta skill

Ao iniciar uma tarefa de animação no DUVORA, leia este arquivo e combine suas diretrizes com o **Manual de Marca DUVORA**, **Frontend Design** e **Emil Design Engineering**. Em caso de conflito, preservar acessibilidade, segurança, clareza funcional e identidade oficial da marca.
