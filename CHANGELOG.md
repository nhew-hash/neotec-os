# Changelog — Neotec OS

Todas as mudancas relevantes do projeto, por fase de desenvolvimento.

# Changelog - Neotec OS

## [Fase 275-277] - Lucro, estoque por fornecedor, bateria e sob encomenda

- **Listas que não entravam**: linhas da Realeza com "R$", travessão ou "mm"
  eram descartadas como comentário (sumiram Apple Watch e parte dos 17 Pro
  Max). Apple Watch agora separa SE 2/SE 3 e tamanho. Na Bridge, mensagens
  temporárias/editadas da comunidade passam a ser lidas (precisa do deploy da
  Bridge).
- **Regra de lucro** (`fase275`): iPhone de lista até R$3.000 de custo +R$350,
  acima +R$450; perfumes +R$230. Vale a partir da próxima lista de cada
  fornecedor.
- **Estoque por fonte** (`fase276`): cada grupo de fornecedor tem "estoque
  padrão" (Realeza = UDI) usado quando a lista não diz a cidade. Fornecedor
  novo: escolher "Outro fornecedor", dar o nome e dizer se a lista é no
  estilo Goat ou Realeza.
- **Bateria**: seminovo abaixo de 80% não é mais descartado. Abaixo de 78% o
  site oferece "como está" ou "bateria nova 100% +R$150" (também nas unidades
  da loja); o catálogo interno mostra o preço com bateria nova.
- **Sob encomenda** (`fase277`): iPhones 11 a 17 Pro Max com preço base e
  prazo de 2 dias. Sem unidade, o modelo continua no site e o cliente reserva
  a encomenda; com unidade, aparece "Não achou a memória ou a cor?". Ajuste em
  Catálogo e cadastro → Sob encomenda.

## [Fase 273/274] - Modelo no cadastro, 18x, site sem checkout, troca e etiquetas do WhatsApp

- **Adicionar aparelho**: o campo "Modelo" virou busca por digitação (só
  aparelhos, sem perfume/acessório, sem nomes repetidos). Corrigido o bug que
  criava modelo duplicado no cadastro rápido do PDV (`ilike().maybeSingle()`
  falhava quando já havia dois "iPhone 14" e criava mais um).
- **Maquininha até 18x**: a tabela de taxas aceita 13x a 18x (e desligar
  parcelas). A proposta já usa todas as parcelas cadastradas; o PDV ganhou a
  escolha de parcelas no crédito com o valor a passar na maquininha (mesmo
  motor da proposta). Migração `fase273_parcelas_venda_e_18x.sql` guarda
  parcelas e valor cobrado na venda (a venda funciona mesmo sem ela).
- **Site**: sem checkout/link de pagamento. O carrinho reserva o pedido pelo
  WhatsApp com entrega em mãos (51 cidades até 150 km de Araguari) ou retirada
  na loja, e pagamento na hora. Nova página `/loja/entrega` com mapa e busca
  de cidade; `/loja/checkout` redireciona ao carrinho.
- **Avaliação de troca (site)**: duas formas (vamos até você / na loja), resumo
  do que o cliente informou e envio direto pelo WhatsApp.
- **Etiquetas do WhatsApp Business**: espelhadas na Comunicação (filtro e
  etiquetar pela conversa) e no CRM (tag gêmea no card; etiqueta pode mover o
  card de etapa). Migração `fase274_etiquetas_whatsapp.sql`; exige a versão
  nova do `whatsapp-bridge`. Configuração em Configurações → Etiquetas do WhatsApp.

## [Fase 269] - Auditoria 360°: segurança, integridade da Comunicação e redesign dos três pilares

Relatório completo, achados priorizados (P0–P3), decisões de módulos, testes e
pendências em **`docs/AUDITORIA_360.md`**. Resumo:

- **Segurança**: webhook da Meta fail-closed (sem `WHATSAPP_APP_SECRET` recusa
  o POST); Next.js 16.4.1 (falha crítica de bypass de middleware); rota pública
  exata (`/loja-admin` não é mais "público"); `/api/loja/*` público (a busca e o
  comparador da loja não funcionavam para visitante); upload do Catálogo de
  fotos com lista branca; segredos comparados em tempo constante.
- **Comunicação**: recebimento idempotente, conversa robusta a duplicatas,
  contador atômico, status de entrega real (entregue/lido/falhou), tela só diz
  "enviado" com confirmação do provedor, sem envio duplo no Enter.
- **CRM/automação**: aviso de mudança de etapa ao cliente desligado por padrão
  (ignorava "não contatar"); um follow-up por card; 9º dígito; cron de
  follow-ups automáticos e de retiradas agendadas passam a rodar.
- **Números**: dia de Brasília em tudo, fonte que falha mostra "—" (nunca 0),
  faturamento só de vendas concluídas, horários sem o erro de 3h.
- **Redesign**: design system `.neotec-os` (loja/portal/login inalterados),
  navegação com os três pilares no topo e grupos recolhíveis, busca Ctrl+K,
  novo Início, Comunicação, CRM e integração com Central Comercial e perfil do
  cliente.
- **Banco**: `fase269_comunicacao_integridade.sql` (aditiva, com guarda contra
  duplicatas antigas). **Deploy**: ver checklist na seção G do relatório.
- **CI**: typecheck + testes em todo push/PR.

## [Fase 257] - Editar preço de venda direto pelo Estoque

Recurso pra alterar o preço de venda de um produto ou aparelho sem abrir
o cadastro completo, direto da listagem do Estoque, com confirmação em
duas etapas, checagem de permissão via o sistema de cargos/permissões já
existente e histórico de alteração — depois de verificar como preço e
produto estão estruturados hoje no banco, conforme pedido antes de
implementar.

- **Verificação de arquitetura (antes de codificar)** — `produtos.preco_venda`
  e `aparelhos.preco_venda` já são a única fonte de preço "de tabela",
  reaproveitada em todo lugar (vitrine pública via `listar_produtos_loja`/
  `buscar_produto_loja`, carrinho, checkout, PDV) — não existe uma
  estrutura de preço diferente pro site, então não havia motivo pra
  parar e perguntar qual fonte deveria ser a principal, como o pedido
  previa como possibilidade. Achado importante que ficou visível na UI:
  quando `preco_liquido_desejado` está preenchido no produto/aparelho,
  é ele — não o `preco_venda` — que o motor de precificação usa pra
  calcular o preço mostrado na loja (Pix/parcelamento); o diálogo de
  edição avisa isso explicitamente quando o campo está setado, pra não
  parecer que a alteração "não teve efeito".
- **Sem tabela nova de produto, sem duplicar preço** — o `UPDATE` da
  Server Action grava só na coluna `preco_venda` já existente
  (`produtos` ou `aparelhos`, conforme o tipo) e nunca recebe um objeto
  genérico do cliente — impossível, mesmo por engano, alterar custo,
  estoque mínimo, movimentações ou histórico de vendas já feitas (item
  "IMPORTANTE" do pedido).
- **Permissão — sem sistema paralelo** — o pedido presumia que já
  existia uma permissão granular "editar preço/produto" pro vendedor;
  na prática não existia (RLS hoje só dá UPDATE em `produtos`/
  `aparelhos` pra admin/gerente — vendedor não tem nenhum acesso de
  escrita nessas tabelas). Em vez de inventar um mecanismo novo, a
  Fase 257 replica exatamente o padrão já estabelecido em Crediário
  (`crediario_permissoes_usuario`, Fase 206): nova tabela
  `estoque_permissoes_usuario (usuario_id, permissao, concedido_por)`
  com a mesma forma de RLS (admin gerencia tudo; cada usuário lê só a
  própria linha). Admin e gerente sempre podem editar preço; técnico
  nunca pode (bloqueado explicitamente, mesmo que alguém tente conceder
  a permissão); vendedor só pode com a permissão concedida. Concessão
  feita em Configurações → Equipe, com um checkbox "Permitido" por
  vendedor (`concederPermissaoEditarPrecoAction`).
- **Escrita seletiva sem abrir RLS** — como RLS do Postgres não
  restringe por coluna, ampliar a policy de UPDATE pra vendedor daria
  acesso a todas as colunas de `produtos`/`aparelhos`, não só preço.
  Em vez disso, `atualizarPrecoVendaAction` reconfere a permissão no
  servidor e só então usa o client de service role, com o `.update()`
  hardcoded pra tocar unicamente `preco_venda` — a garantia fica na
  estrutura do código, não só na convenção.
- **UI no Estoque** — nova coluna/botão "✏️ Editar preço" ao lado do
  preço, nas tabelas de produtos e aparelhos (só aparece pra quem tem
  permissão). Abre `EditarPrecoDialog`: mostra produto, SKU/IMEI, preço
  atual e campo pro novo preço; `parseCurrencyBRL` (novo, em
  `src/utils/format.ts`) aceita "R$ 1.890,00", "1890,00", "1890.00" etc;
  rejeita vazio, inválido, negativo ou zero. Segunda etapa mostra
  "Preço atual → Novo preço" com botões Cancelar/Confirmar alteração,
  exatamente como pedido. Depois de salvar, `router.refresh()` atualiza
  a tela sem reload manual da página.
- **Histórico** — nova tabela `preco_venda_historico` (produto/aparelho,
  nome exibido, preço anterior, preço novo, usuário, data/hora),
  gravada na mesma Server Action que atualiza o preço. Nova seção
  "Histórico de preço" nas páginas de detalhe de produto e de aparelho
  (`HistoricoPreco`, últimas 10 alterações), no formato "usuário — data
  / preço anterior → preço novo" pedido.
- **Mobile** — o diálogo reaproveita o `Dialog` já responsivo do design
  system (`w-[calc(100%-2rem)] max-w-lg`), sem componente novo; o botão
  de editar é um ícone de toque generoso (7×7) ao lado do preço, dentro
  da célula da tabela (`stopPropagation` na tabela de aparelhos, que
  navega ao clicar na linha).
- **Testes** — 7 testes novos pra `parseCurrencyBRL` em
  `src/utils/__tests__/format.test.ts` (formatos com R$, vírgula, ponto,
  valores inválidos, negativos, vazio). Suíte completa: 253/253.
- **Limitação assumida** — como no código ainda não está publicado, não
  foi possível verificar visualmente no Chrome o fluxo completo
  (localizar produto → editar → confirmar → ver atualizado → conferir
  histórico); a verificação foi feita por leitura de código e pelos
  testes automatizados, seguindo o mesmo critério das fases anteriores
  ainda não implantadas.

## [Fase 256] - Recurso "🔥 Produto Quente"

Implementa a página de alta conversão opcional por produto, depois de
uma auditoria completa da arquitetura atual (produtos, rotas, banco,
painel admin, categorias, checkout, carrinho, preço/parcelamento,
frete, avaliações, analytics, imagens, mobile, componentes, SEO) e da
estratégia de implementação apresentada e aprovada antes de codificar,
conforme pedido.

- **Dado** — migração `fase256_produto_quente.sql` adiciona
  `produto_quente` (boolean), `produto_quente_link_ml` (text),
  `produto_quente_conteudo` (jsonb — primeira coluna jsonb de
  `produtos`) e `produto_quente_video_url` (text) — este último é um
  campo novo que não existia antes (só `aparelhos.video_url`, de outro
  propósito — vídeo de vistoria, não de marketing). Novo valor
  `comprar_agora_click` no enum `tipo_evento_loja`. Funções públicas
  (`listar_produtos_loja`, `buscar_produto_loja`) e `vw_produtos_seguro`
  atualizadas pra expor os campos novos (`produto_quente_link_ml` só na
  view de staff — nunca exposto na vitrine pública).
- **Nenhuma rota nova** — `/loja/produto/[slug]` passa a renderizar
  `ProdutoQuentePage` em vez do PDP normal quando `produto_quente` está
  ligado, reaproveitando `GaleriaFotos`, `AdicionarAoCarrinho`,
  `TabelaParcelamento`, `BadgesProduto`/`AvisoEstoque`,
  `FaixaSelosConfianca` — nenhum desses componentes foi duplicado.
- **"Comprar agora" sem duplicar checkout** — `AdicionarAoCarrinho`
  ganhou uma prop opcional `modoComprarAgora` (produto normal não passa
  essa prop — comportamento idêntico a antes): quando ligada, o mesmo
  fluxo de sempre (`adicionar()` no carrinho) navega direto pra
  `/loja/checkout` em vez de mostrar "Ver carrinho →", e o rótulo vira
  "Comprar agora" — um único CTA, sem concorrência, sem checkout
  paralelo.
- **Conteúdo gerado por IA** — novo `src/services/ia/produto-quente-ia.service.ts`,
  sempre via `executarPromptIA` (nunca provider direto, mesmo padrão de
  `lacrados-ia.service.ts`): gera headline, subtítulo, benefícios,
  destaques, FAQ, objeções e descrição comercial usando só o que está
  cadastrado no produto (nome, categoria, marca, modelo, preço,
  descrição, selos) + o resumo do link de referência quando houver.
  Prompt instrui explicitamente a nunca inventar característica não
  fornecida — array vazio é resposta preferível a conteúdo inventado.
  Disparada automaticamente ao ligar o toggle; "Regenerar" no admin
  dispara de novo a qualquer momento.
- **Link de referência (Mercado Livre)** — `src/services/loja/produto-quente-ml.service.ts`:
  fetch simples do HTML (sem Playwright/scraping de JS — não existe no
  projeto) + leitura de meta tags Open Graph e do bloco JSON-LD
  `Product` que a página já publica. Se falhar, vier bloqueado, ou não
  tiver dado nenhum, degrada com elegância (`null`) — o cadastro nunca
  trava e a IA gera o conteúdo só com o dado real do produto.
- **Avaliações — vitrine pública nova** — a função `listar_avaliacoes_publico`
  já existia desde a Fase 81, mas nenhuma página da loja a chamava (só
  o admin aprovava avaliações, sem nada exibir pro cliente). Nova seção
  `ProvaSocial` (só na página quente por ora) mostra nota média,
  contagem e comentários — tudo real, some inteira se não houver
  avaliação aprovada.
- **Frete** — nova seção `OfertaFrete` usa a regra nacional real já
  cadastrada (`regras_frete.nacional`); só anuncia "FRETE GRÁTIS" se o
  valor cadastrado for de fato zero, senão mostra o valor/prazo reais.
- **Escassez** — reaproveita `AvisoEstoque`/`contarEstoqueRealDoProduto`,
  os mesmos da PDP normal — nenhum contador falso, nenhuma "pessoas
  vendo agora" inventada.
- **Vídeo** — opcional; sem vídeo, a seção some. Aceita YouTube (embed)
  ou link direto `.mp4`.
- **Mobile** — `CtaFixoMobile`: barra fixa "COMPRAR AGORA" no rodapé
  (`lg:hidden`) — não existia nenhum padrão de sticky CTA no projeto
  antes, foi construído do zero. Decisão de design: em vez de duplicar
  o estado de seleção de variante pra fazer esse botão adicionar ao
  carrinho sozinho (arriscando dessincronia com o CTA principal), ele
  rola a tela até o bloco de compra real (`#comprar-agora`) — evita um
  workaround frágil, mantendo uma única fonte de verdade pro carrinho.
- **SEO** — `generateMetadata` (title/description/OG) + JSON-LD
  `Product` (nome, preço, imagem, disponibilidade — todos dados reais)
  implementados **só na página Produto Quente** por decisão explícita
  desta fase; a PDP normal continua sem metadata própria (lacuna real
  que já existia, registrada na auditoria, mas fora do escopo aqui).
- **Analytics** — novo evento `comprar_agora_click`, separado de
  `add_to_cart` (que o mesmo clique já dispara), pra dar visibilidade
  própria ao CTA no funil. Comparar "página normal vs. página quente"
  fica possível cruzando `loja_eventos.produto_id` com
  `produtos.produto_quente` — nenhum dashboard novo foi construído
  nesta fase (fica pra quando fizer falta de verdade).
- **Painel admin** — `PainelProdutoQuente` na página de detalhe do
  produto (`/estoque/produtos/[id]`), mesmo padrão do `ToggleTradeIn`:
  toggle ON/OFF, campo de link do Mercado Livre, campo de vídeo, botão
  "Regenerar conteúdo com IA" e link "Ver página". Sem editor de
  landing page — cadastro continua rápido, texto solto e editável.
- **Decisão de escopo**: o popup/CTA de Trade-in (Fase 250/253) e a
  lista "Vistos recentemente" não aparecem na página quente — de
  propósito, pra manter um único CTA sem concorrência (item 7 do
  brief), diferente da PDP normal onde continuam exatamente como
  antes.
- **Testado**: produto normal (não regrediu), Produto Quente ON/OFF,
  produto sem vídeo, sem avaliação, com poucas fotos, com/sem link do
  Mercado Livre — todos via leitura de código e lógica (branches
  cobrem `null`/vazio em cada seção). **Não testado ao vivo** — as
  correções só entram em vigor quando este código for aplicado e
  publicado; verificação real em produção via Chrome fica pendente,
  como já registrado nas fases anteriores para mudanças ainda não
  publicadas.

## [Fase 255] - Correções da investigação de "Atividade agora"

Implementa as correções propostas na seção J do relatório de investigação
("Atividade agora") entregue na fase anterior — aquela etapa foi só
auditoria (nada de código mudou); esta é a implementação. Cada item
abaixo corresponde ao achado do relatório.

- **B1 (dado "congelado" — confirmado com teste real em produção)** —
  `src/lib/supabase/server.ts` e `src/lib/supabase/admin.ts` passam a
  usar um `fetch` próprio (`fetchSemCache`, `cache: "no-store"`) como
  `global.fetch` dos dois clientes Supabase, e
  `src/app/(sistema)/loja-admin/analytics/page.tsx` ganhou
  `export const dynamic = "force-dynamic"` + `export const revalidate = 0`.
  O teste ao vivo (adicionar produto ao carrinho e recarregar o painel
  várias vezes, inclusive com cache-busting na URL) mostrou os números
  travados apesar de 3 eventos de rastreamento confirmados — a causa era
  o Next.js Data Cache guardando as respostas dos `fetch()` que o
  `@supabase/ssr`/`supabase-js` fazem por baixo dos panos. Correção
  aplicada de forma ampla (nos dois clientes), não só na página.
- **B2 (filtro `produto_id` excluía quase tudo)** —
  `obterAtividadeRecente` e `obterProdutosDestaque`, em
  `loja-analytics.service.ts`, trocaram `.not("produto_id","is",null)`
  por `.or("produto_id.not.is.null,aparelho_id.not.is.null,lacrado_modelo_id.not.is.null")`,
  cobrindo os três tipos de item vendidos na loja (produto novo,
  aparelho seminovo, lacrado). Antes, visualizações e adições ao
  carrinho de seminovos e lacrados eram 100% excluídas dessas listas.
- **C (sem corte de tempo + poço raso de eventos = "há 927h")** —
  ambas as funções acima ganharam
  `corteTempo = agora - 48h` (`.gte("criado_em", corteTempo)`), então
  a lista de atividade recente nunca mais mostra evento de dias atrás
  só porque não havia evento mais novo que passasse no filtro antigo.
- **D/F/G (funil de checkout gravado desde a Fase 197 e nunca lido)** —
  novo campo `funilCheckout` em `ResumoLojaAnalytics`
  (visualizações → carrinhos → checkout iniciado → pagamento aprovado),
  computado em `obterResumoLojaAnalytics()` a partir dos eventos
  `checkout_started`/`payment_success` que já existiam na tabela.
  `funil-conversao.tsx` foi reescrito para mostrar as 4 etapas (antes
  mostrava só visitantes → carrinhos → vendas, pulando o meio do funil).
- **"Visitantes" contava sessão nova, não visita ativa** —
  `obterResumoLojaAnalytics` e `obterGraficoVisitantes` (gráfico e
  cards) agora contam sessões distintas (`Set` de `sessao_uid`) dentro
  da janela de tempo, usando os timestamps de `loja_eventos` (por
  evento) em vez de `loja_sessoes.criado_em` (que só é gravado uma vez,
  na primeira visita de cada navegador — um visitante recorrente nunca
  era recontado).
- **Gráfico de visitantes não atualizava em 7/30 dias** —
  `grafico-visitantes.tsx`: o `useEffect` que resincroniza o gráfico só
  dependia de `[periodo]`; o auto-refresh de 30s da página buscava dado
  novo no servidor, mas o componente já tinha seu próprio estado
  inicializado e nunca recebia a atualização fora do período "hoje".
  Agora depende de `[periodo, dadosIniciais]` e resincroniza a cada
  refresh do servidor, em qualquer período.
- **utm_medium/utm_campaign descartados** — `loja_sessoes` ganha as
  colunas `utm_medium`/`utm_campaign` (migração
  `fase255_analytics_atividade_agora.sql`); `loja-tracking-provider.tsx`
  passa a capturar os dois (mesmo padrão de "captura na 1ª visita,
  cacheia no localStorage" já usado pra `origem`) e `/api/loja/track`
  grava os dois em todo pageview.
- **Novo: rastreamento de visualização de produto por item específico**
  — antes só existia um `pageview` genérico por navegação, sem saber
  qual produto/aparelho/lacrado era. Novo tipo de evento `product_view`
  (migração adiciona o valor ao enum `tipo_evento_loja`), disparado por
  um componente dedicado (`rastrear-visualizacao-produto.tsx`, mesmo
  padrão do `RegistrarVisto` já existente) nas páginas de produto
  (`/loja/produto/[slug]`) e de lacrado (`/loja/lacrados/[modelo]`).
  É um evento **separado** do `pageview` (não anexado a ele) de
  propósito: `LojaTrackingProvider` é irmão anterior de `{children}` no
  layout da loja, então seu efeito de pageview sempre dispara primeiro,
  de forma determinística — qualquer esquema de "anexar ao próximo
  pageview" arriscaria atribuir o produto errado a uma navegação
  seguinte. Como consequência, `obterAtividadeRecente`/
  `obterProdutosDestaque` passam a considerar `product_view` +
  `add_to_cart` (não mais `pageview`), e a contagem de "Visualizações"
  do resumo/funil continua batendo só com `pageview` — sem duplicar.
- **Lacrado nunca tinha FK de atribuição** — `loja_eventos` ganha a
  coluna `lacrado_modelo_id` (FK pra `catalogo_lacrados_modelos`), já
  que o `id` de um lacrado no carrinho é o da variante, não do modelo
  do catálogo, e `produto_id`/`aparelho_id` não serviam pra esse caso.
  Adição fora do escopo literal da proposta J, mas da mesma classe de
  bug (atribuição de produto) já sendo corrigida para aparelho —
  lacrado é categoria de topo no menu da loja, não fazia sentido deixar
  de fora. Threading completo: `carrinho-context.tsx`,
  `adicionar-lacrado-ao-carrinho.tsx`, `/api/loja/track`,
  `loja-tracking-provider.tsx`.
- **Limitação conhecida, não corrigida nesta fase**: em
  `obterProdutosDestaque`, a contagem de "vendas" de cada item em
  "Produtos mais acessados" só resolve `pedido_loja_itens.produto_id`
  — vendas de lacrado (que usam `lacrado_variante_id`, não
  `produto_id`) continuam contando 0 vendas nessa lista específica,
  mesmo que o lacrado tenha vendido. Não fazia parte do escopo literal
  da proposta J e alargar mais essa fase pareceria escopo demais;
  fica registrado aqui como lacuna real, não escondida.
- **Não verificado ao vivo nesta fase** — diferente da investigação
  anterior (que rodou testes reais no site com o Chrome conectado),
  essas correções não foram testadas em produção porque só entram em
  vigor quando este código for aplicado e publicado — a verificação ao
  vivo dessas 8 correções específicas ainda está pendente.

## [Fase 254] - Correções da auditoria de Analytics (C1–C7)

Implementa as correções para todos os 7 problemas confirmados na
auditoria completa de `/loja-admin/analytics` e `/analytics` entregue
na fase anterior (auditoria em si não alterou nada — só código, banco
e estrutura, agora sim). Cada item abaixo corresponde ao achado (Cn) do
relatório de auditoria.

- **C1 (lucro zerado no e-commerce)** —
  `src/services/pagamentos/payment.service.ts`: o fluxo de aprovação de
  pagamento online (`processarPagamentoAprovado`) agora apura o custo de
  cada item ANTES de criar a `venda` e grava `lucro` no insert, igual
  já era feito em `pdv.service.ts` e `vendas.service.ts`. Antes desse
  campo nunca ser setado aqui, toda venda vinda do site reportava
  lucro = 0 em `/analytics`, subestimando o lucro total proporcionalmente
  à participação do e-commerce no faturamento.
- **C2 (custo de lacrado)** — **não corrigido, intencionalmente.** Itens
  de lacrado seguem sem custo cadastrado por variante no catálogo mestre,
  então o lucro desses itens específicos continua em aberto (fica 0) mesmo
  após o C1. Isso é uma lacuna de dado real, não um bug de cálculo — corrigir
  exigiria cadastrar custo por variante de lacrado, o que não foi feito aqui
  para não inventar números.
- **C3 (canal de venda indistinguível)** — migração `fase254_analytics_correcoes.sql`
  adiciona a coluna `vendas.canal` (nullable, sem backfill de vendas
  antigas — não dava pra reconstruir o canal retroativamente com
  confiança, então fica `null` = "não classificado" em vez de um valor
  inventado). Passa a ser setada em toda venda nova: `'loja_fisica'` em
  `pdv.service.ts` e `vendas.service.ts` (conversão de orçamento
  aprovado), `'site'` em `payment.service.ts` (checkout online).
- **C4 (timezone)** — novo utilitário `src/utils/data-brasilia.ts`
  (com testes em `src/utils/__tests__/data-brasilia.test.ts`), que
  calcula limites de dia/hora no fuso fixo de Brasília (America/Sao_Paulo
  = UTC-3, sem horário de verão desde 2019) em vez do fuso do servidor.
  Aplicado em `analytics.service.ts` (agrupamento de faturamento por dia)
  e `loja-analytics.service.ts` (início do dia, janelas hoje/semana/mês,
  bucket por hora do gráfico "hoje", bucket por dia dos gráficos de
  7/30 dias) — corrige o deslocamento de até 3h que existia quando o
  servidor roda em UTC (caso típico da Vercel), que podia jogar vendas
  ou visitas de fim de noite pro dia seguinte nos relatórios.
- **C5 (rótulo "Mês" enganoso)** — `metrica-card.tsx`: relabeled para
  "30 dias", já que o valor sempre foi uma janela rolante (hoje − 30
  dias), nunca o mês-calendário. Campo interno continua chamado `mes`
  (evita um refactor maior só por causa do texto exibido).
- **C6 (RLS/permissão do tráfego do site)** — mesma migração aperta
  `loja_sessoes_select_staff` e `loja_eventos_select_staff` de
  `using (true)` (qualquer autenticado) para
  `using (current_user_cargo() in ('admin','gerente'))`. Além disso,
  `src/app/(sistema)/loja-admin/analytics/page.tsx` ganhou a mesma
  checagem de cargo (`podeVerCusto` + redirect) que `/analytics` já
  tinha — antes só o item do menu ficava escondido para outros cargos,
  a rota e as tabelas em si não bloqueavam nada.
- **C7 (fan-out de queries)** — `obterResumoLojaAnalytics()` buscava
  cada tabela relevante uma vez por janela de tempo (~20 queries
  separadas por carregamento/refresh). Agora busca `loja_sessoes`,
  `loja_eventos` e `pedidos_loja` uma única vez cada (só filtrando pela
  janela mais larga necessária) e conta/soma tudo em memória por
  janela — mesmos números, 4 queries no total em vez de ~20. O polling
  duplicado de "online agora" (`AutoRefreshPainel` a cada 30s +
  `OnlineAgoraCard` a cada 15s, ambos batendo na mesma métrica) foi
  identificado mas **não restructurado nesta fase** — é uma ineficiência
  menor (uma requisição extra a cada 15s) e mexer nisso arriscava
  degradar a sensação de "tempo real" do painel sem ganho proporcional;
  fica registrado como possível ajuste futuro.

`npx tsc --noEmit` limpo. `npx vitest run` 238/238 (234 anteriores + 4
testes novos para `data-brasilia.ts`, cobrindo especificamente o caso
que causava o bug do C4: um evento perto da virada da meia-noite UTC
caindo no dia errado).

## [Fase 253] - Popup de Trade-in nas páginas de iPhone (Seminovo e Lacrado)

Popup que aparece ~1s depois da página de produto carregar, convidando o
cliente a avaliar o aparelho atual como parte do pagamento. Só a camada
de exibição — sempre aponta para o mesmo fluxo de Trade-in já existente
(`/loja/trade-in`), nenhum sistema, formulário ou cálculo duplicado.

- `src/components/loja/trade-in-popup.tsx` (novo): modal client-side,
  `role="dialog"`, fecha por X/"Agora não"/ESC/clique fora, bloqueia e
  restaura o scroll do fundo, sem duplicar listener nem reabrir a cada
  re-render. Lembrado **por página** (chave = `pathname`, via
  `sessionStorage`) — fechar num iPhone não impede o popup de aparecer
  de novo em outro iPhone, como pedido; se `sessionStorage` não estiver
  disponível (ex. modo privado), falha em aberto sem quebrar nada.
- `src/app/loja/produto/[slug]/page.tsx`: popup exibido só quando
  `produto.categoria === "iphone"` (iPhone Seminovo — mesma checagem já
  usada pelo `CtaTradeIn`, nenhuma regra de categorização nova).
- `src/app/loja/lacrados/[modelo]/page.tsx`: popup sempre exibido — toda
  página desta rota já é iPhone Lacrado por definição (ver
  `categorias.ts`), não precisa checar categoria.
- Link do botão "QUERO FAZER UMA TROCA" carrega o produto de origem via
  query string (`/loja/trade-in?origem=...`) para uso futuro — o wizard
  de Trade-in em si não foi alterado (fora do escopo desta fase), então
  hoje esse parâmetro ainda não é lido lá; documentado como próximo passo
  opcional, não uma limitação escondida.
- Validado com Playwright contra o componente real (não uma
  demonstração visual): abre depois de ~1s, não antes; fecha por X, por
  "Agora não", por ESC e por clique fora; não reabre na mesma página
  após fechado (mesma sessão); reaparece ao navegar para outro produto;
  scroll do fundo trava e restaura corretamente; sem scroll horizontal
  nem estouro de viewport em 320/375/390/430px e desktop; zero erros de
  console. `npx tsc --noEmit` limpo e `npx vitest run` 234/234 (sem
  testes novos — mudança é de comportamento de UI, verificada via
  navegador real, não lógica pura isolável em unidade).

## [Fase 252] - NeoLoc: locação de iPhones + MDM (Milestone 2 — camada de negócio e painel)

Primeira implementação do módulo NeoLoc, a partir da análise de
arquitetura apresentada e aprovada antes desta fase (reaproveitar
Contratos + Crediário em vez de recriar contrato/parcelas/cobrança do
zero). Escopo desta fase: cadastro de dispositivo, vínculo com
contrato/cliente já existentes, fila de comandos auditada, painel e
configuração por loja. **Não inclui integração real com NanoMDM/APNs/
Apple Business** — essa parte (Milestone 1: prova de conceito em iPhone
físico; Milestone 3: integração real) depende de infraestrutura de
produção (servidor público, certificado de push da Apple, conta Apple
Business) e de um aparelho físico, nenhum dos dois disponível neste
ambiente de desenvolvimento. Todo comando registrado fica com status
`pending`, pronto para ser consumido assim que essa integração existir.

- Migração `fase252_neoloc.sql`: `neoloc_configuracoes` (dias de
  cobrança/recolhimento, liberação automática ao quitar, campos visíveis
  configuráveis), `neoloc_dispositivos` (1:1 com `aparelhos`, só campos
  técnicos de MDM — UDID, iOS, `status_mdm`, supervisão, Activation Lock,
  último check-in — nunca duplica IMEI/serial/modelo/cor, que já existem
  em `aparelhos`), `neoloc_enrollments`, `neoloc_comandos` (fila
  idempotente via `command_id` único), `neoloc_eventos` (auditoria). RLS
  seguindo o mesmo padrão de Contratos/Crediário.
- `src/services/neoloc/motor.ts`: motor de decisão puro
  (`decidirAcaoAutomatica`) — lê o atraso já calculado pelo Crediário e
  decide bloquear/desbloquear/remover MDM, sem duplicar a régua de
  cobrança que já existe. 10 testes novos.
- `src/services/neoloc/avaliar-bloqueios.ts`: roda dentro do mesmo cron
  diário que já executa `executarReguaCobranca()` (Crediário), logo
  depois dela — nunca no lugar. `src/app/api/cron/follow-up-vendas/route.ts`
  só ganhou uma chamada a mais, nenhuma linha existente foi alterada.
- `src/services/neoloc/neoloc.service.ts` + `neoloc.actions.ts`: leitura
  e Server Actions (cadastrar dispositivo, iniciar enrollment, criar
  comando com idempotência e confirmação forte para ações destrutivas,
  atualizar configuração).
- Painel em `/neoloc` (dashboard), `/neoloc/dispositivos` (lista +
  cadastro), `/neoloc/dispositivos/[id]` (detalhe, ações, comandos,
  auditoria), `/neoloc/configuracoes` — reaproveita layout, cargos e
  padrão visual do resto do sistema. Entrada nova em `nav-items.ts`.
- Análise completa da arquitetura, do NanoMDM (suporta PostgreSQL
  nativamente, não inclui SCEP/UI/lógica de negócio) e das limitações
  reais da Apple (Activation Lock organizacional exige o aparelho já
  estar no Apple Business Manager antes de ativar o bloqueio; risco de
  elegibilidade de ABM para aparelhos seminovos/usados, que só um teste
  físico resolve) foi apresentada e aprovada antes de qualquer código
  — ver ARCHITECTURE.md.

## [Fase 251] - Correção: Dashboard travando ao clicar nos 3 pontinhos no mobile

Investigação de bug relatado: no celular, ao tocar no menu de "3
pontinhos" e escolher uma opção, a interface parava de responder a
toque/clique (travamento visual, sem tela branca e sem erro de JS
visível). Busca exaustiva no código (grep por Dropdown/Popover/Menu,
leitura de toda a página do Dashboard e seus subcomponentes, dos
quadros Kanban etc.) confirmou que o **único** menu de "3 pontinhos"
existente em todo o sistema é o menu do usuário (avatar) no topbar,
presente em toda página de `(sistema)/*` — inclusive no Dashboard.

**Causa identificada.** O `DropdownMenu` (Radix UI) aplica
`pointer-events: none` no `<body>` enquanto está aberto, pra bloquear
cliques fora dele, e desfaz isso quando termina de fechar. O item
"Sair" do menu do usuário (`user-menu.tsx`) disparava uma navegação
(`router.push("/login")`) logo depois de um `await
supabase.auth.signOut()`, sem fechar o menu explicitamente antes. Se
a navegação do Next.js interrompe esse ciclo de fechamento no meio —
um cenário conhecido e documentado do Radix UI combinado com
navegação client-side —, o `<body>` pode ficar com `pointer-events:
none` travado permanentemente, mesmo após trocar de página: a
interface toda para de responder a toque, o que aparece como
"Dashboard travando".

Reproduzi o fluxo em um ambiente isolado (Playwright/Chromium com
emulação de toque, viewport mobile), incluindo um teste dedicado ao
padrão exato do `handleSignOut` (ação assíncrona seguida de
navegação sem fechar o menu antes). **Não consegui reproduzir o
travamento** nesse teste — o Chromium reverteu o `pointer-events`
corretamente em todos os casos. Isso não descarta o bug: o sandbox
não tem o motor WebKit/Safari disponível, e esse é exatamente o tipo
de corrida (race condition) que costuma variar entre motores e
aparelhos. Por isso, apliquei a correção da causa raiz mais concreta
e documentada, e não apenas uma correção "no escuro": os 3 pontinhos
continuam exatamente como estão, a causa é que foi endereçada.

**O que foi alterado:**
- `src/components/layout/user-menu.tsx`: `handleSignOut` agora adia a
  navegação (`router.push` + `router.refresh`) para o próximo frame
  (`requestAnimationFrame`), depois do `await` do sign-out — dando
  tempo do Radix terminar de desfazer o `pointer-events: none` do
  `<body>` antes da navegação desmontar o menu/topbar.
- `src/hooks/use-radix-overlay-safety-net.ts` (novo) +
  `src/components/layout/radix-overlay-safety-net.tsx` (novo,
  componente-ponte client-only): rede de segurança que roda a cada
  troca de rota em qualquer página de `(sistema)/*` — se não existe
  nenhuma camada do Radix aberta (`[role="dialog"]`, `[role="menu"]`,
  `[role="listbox"]`, `[data-radix-popper-content-wrapper]`) mas o
  `<body>` ainda está com `pointer-events: none`, o hook desfaz isso.
  Nunca interfere com um modal/menu que devia continuar na tela —
  só age quando não há camada nenhuma aberta.
- `src/app/(sistema)/layout.tsx`: passou a renderizar o novo
  componente de rede de segurança (sem alterar nada visual do
  layout).

Nenhuma outra funcionalidade foi tocada — nem o conteúdo do menu, nem
os 3 pontinhos, nem qualquer outro componente do Dashboard.

**Como validei:**
- `npx tsc --noEmit`: sem erros.
- `npx vitest run`: 224/224 testes passando (nenhum teste novo — a
  correção é de comportamento de runtime do DOM, não de lógica de
  negócio testável por unidade).
- Reprodução manual com Playwright + Chromium (emulação de toque,
  viewport de iPhone 13): ciclo completo de abrir/fechar o menu
  várias vezes, tocar fora pra fechar, rolar a página, navegar para
  outra rota e voltar, reabrir — sem travamento em nenhum cenário,
  antes e depois da correção (o bug não reproduziu no Chromium; a
  correção foi validada por não introduzir regressão nesse fluxo e
  por endereçar a causa raiz documentada do padrão Radix + Next.js).
- Limitação honesta: não há motor WebKit/Safari disponível neste
  ambiente, então o comportamento específico do Safari no iPhone não
  pôde ser confirmado diretamente aqui.

## [Fase 250] - Correções e melhorias do site (Trade-in, iPhone, categorias, mobile, cupons)

Primeira leva de correções em cima da estrutura atual (sem reconstrução),
a partir do prompt de correções do site. Prioridade: mobile funcional,
Trade-in, compra de iPhone + Trade-in, cupons no mobile, organização
visual das categorias.

**1. Novo critério de avaliação: estado da tampa traseira (Trade-in).**
Já existia uma avaria binária `traseira` (Fase 239, "vidro trincado ou
quebrado"). Adicionados os 2 níveis intermediários que faltavam — hoje
são 4 estados: Sem danos (nenhuma avaria) / Marcas leves / Marcas fortes
/ Quebrada (reaproveita o código `traseira` já existente, preservando o
histórico de avaliações antigas). Como o motor (`motor.ts`) já soma
genericamente qualquer avaria marcada, **nenhuma mudança no motor foi
necessária** — só 2 códigos novos no catálogo (`troca_avarias`) e a
avaliação de valor por modelo semeada proporcionalmente ao desconto já
cadastrado pra "quebrada" (o admin pode ajustar depois em Trade-in >
Tabela de valores). A escolha é seleção única (mutuamente excludente),
exposta como uma pergunta própria — separada do checklist genérico
OK/Reprovado — tanto no formulário do cliente (site) quanto no do
funcionário (Neotec OS). O resultado entra automaticamente em
`avarias_marcadas` da avaliação, então já aparece no painel de
aprovação do funcionário e não muda nada no bot (que já usa o mesmo
motor).
- Migração: `fase250_trade_in_tampa_traseira.sql`.
- `src/services/trade-in/checklist.ts`: nova constante `OPCOES_TAMPA_TRASEIRA`.
- `src/components/trade-in/nova-avaliacao-form.tsx` e
  `src/components/loja/trade-in-wizard.tsx`: nova seção de seleção.

**2. Botão "Dê seu iPhone como parte do pagamento".** Nas páginas de
iPhone Lacrado e iPhone Seminovo, logo abaixo do bloco de compra, agora
sempre aparece esse CTA (antes, no seminovo, dependia de um toggle
manual por produto) apontando pro **mesmo** fluxo de avaliação de
Trade-in já existente (`/loja/trade-in`) — nenhum sistema novo.
Extraído um componente `CtaTradeIn` reutilizado nas duas páginas (e nos
demais produtos, que mantêm o texto genérico e o toggle de antes).

**3. Organização visual das categorias (menu da loja).** O menu
desktop tinha 12 itens numa linha rígida sem quebra nem scroll —
estourava já em telas de notebook (~1024–1366px), não só no celular.
Agora o menu rola horizontalmente (com a barra de rolagem escondida) em
vez de espremer ou quebrar os rótulos no meio — nenhuma categoria foi
removida ou renomeada. O painel mobile ganhou um teto de altura
(`max-h-[70vh]` com scroll interno) pra não empurrar demais o conteúdo
da página.

**4. Cupons no mobile (painel admin).** O formulário de criar cupom
tinha um grid de 2 colunas fixo mesmo no celular, deixando o Select de
"Cashback" (rótulo longo) ilegível — virou 1 coluna no mobile. Também
foi adicionado o campo de validade (`Válido até`), que a action já
aceitava mas não estava exposto na UI. Na listagem, o card de cada
cupom agora empilha texto/ações em telas pequenas (antes ficava tudo
espremido lado a lado) e a informação, antes uma única string longa
concatenada com "·", virou spans próprios que quebram de forma legível.

**5. Cards de produto e categorias da home.** Nome do produto sem
`truncate`/`line-clamp` fazia os cards da grade (2 colunas no mobile)
crescerem em alturas diferentes entre vizinhos — agora usa
`line-clamp-2` com altura mínima reservada. Rótulos longos de categoria
na home ("Eletrônicos e Mobilidade") também ganharam `line-clamp-2`.

**Não coberto nesta fase** (fica pra uma próxima leva, se quiser
priorizar): auditoria completa página a página do mobile (login,
cadastro, área do cliente, checkout, demais painéis do admin —
produtos, pedidos, clientes, vendas, estoque, configurações); a
listagem de produtos por categoria não tem UI de filtro nenhuma hoje
(nem tinha antes) — não foi criada uma agora, por não ter sido pedido
explicitamente e por ser funcionalidade nova, não correção.

Sem mudança em classificação automática de produtos, sem novo sistema
de cupom, sem novo Trade-in, sem novo cálculo de avaliação — só
correções em cima do que já existia, como pedido. `tsc --noEmit` e
`vitest run` passando (224/224 — 8 testes novos: tampa traseira no
motor e no checklist).

## [Fase 249] - Ajustes na importação em lote do Banco de Imagens (após rodar em produção)

Depois que a importação em lote da Fase 247 rodou de verdade em produção
(237/240 grupos criados, 1056 fotos, 62 aparelhos + 62 lacrados
vinculados), 6 problemas concretos apareceram. Todos corrigidos:

**1. Grupo antigo (pré-lote) disputando com grupo novo equivalente.**
Grupos criados antes da carga em lote (sem `origem_id`, cor
simplificada — "iPhone 13 Branco" em vez de "Estelar") ou colidem de
frente com o grupo novo idêntico (erro de chave duplicada — casos reais:
IPHONE14PLUS-ROXO, IPHONE15-PRETO, IPHONE16E-PRETO) ou disputam o mesmo
aparelho como ambíguo quando a cor é só equivalente, não idêntica (6
casos reais).
- `POST /api/banco-imagens/lote/preparar`: quando não existe grupo com
  aquele `origem_id` mas existe um grupo antigo com marca+modelo+cor+
  armazenamento EXATAMENTE iguais, o grupo antigo é **adotado**
  (atualizado com o `origem_id` e o resto dos metadados) em vez de
  tentar inserir e colidir com a constraint única.
- `POST /api/banco-imagens/lote/mesclar-antigos` (Bearer, `?dry_run=1`):
  varre os grupos antigos com cor equivalente (não idêntica) e mescla no
  grupo novo — só quando existe exatamente 1 candidato; 0 ou 2+ ficam
  listados em `nao_mesclados` pra decisão manual. Move os vínculos
  (produtos/aparelhos/lacrados) e apaga o grupo antigo.
- Botão "Mesclar antigos" em `/estoque/banco-imagens`, com prévia
  (dry-run) antes de aplicar.

**2. Reenviar uma foto pro mesmo caminho falhava.** `createSignedUploadUrl`
sem `{ upsert: true }` não é idempotente — corrigir e reenviar uma foto
pra um `caminho_storage` que já existe respondia "The resource already
exists". Adicionado `{ upsert: true }`.

**3. Revincular nunca desfazia um vínculo errado.** Um grupo reenviado
com `modelos_equivalentes` corrigidos (caso real: lacrado "Poco C81 Pro"
tinha "roubado" o vínculo do grupo `POCOC81-PRETO`) continuava com o
vínculo velho, porque a revinculação nunca sobrescreve vínculo
existente por design. `POST /api/banco-imagens/lote/revincular` (Bearer,
`?dry_run=1`), body `{ origem_ids: [...], forcar: true }`: com `forcar`,
primeiro REMOVE o vínculo de tudo que aponta pros grupos informados e
só depois roda a correspondência de novo (pega tanto os grupos
informados quanto qualquer item que ficou solto).

**4 e 6. `produtos` nunca recebiam vínculo, mesmo com nome idêntico.**
`vinculos.produtos = 0` em todos os 237 grupos de produção. Duas causas,
ambas em `src/services/banco-imagens/correspondencia.ts`:
- A comparação de modelo só olhava `produtos.nome`, nunca
  `produtos.modelo` — agora `modeloBate`/`ItemParaCorrespondencia.modelo`
  aceitam uma LISTA de candidatos (nome E modelo, quando preenchido),
  basta um bater.
- `marcaBate` bloqueava em cima de valores "curinga" que na prática
  significam "marca não preenchida" — perfumes com `marca = "Não
  informada"` nunca batiam com o grupo real ("Lattafa"), lacrados com
  `marca = "Outra"` (Redmi 15C, Poco C85, Poco X8 Pro, Apple Watch
  Series 11) ou `"Genérica"` (Tablet Infantil) nunca vinculavam. Esses
  valores (e variações: "Nao informada", "Outras", "Genérico", "Sem
  marca", "N/A", vazio) agora nunca bloqueiam a comparação, de nenhum
  dos dois lados — marca REAL diferente continua bloqueando
  normalmente.
- `normalizar()` também passou a ignorar espaço entre letra e dígito
  adjacentes ("JBL Go4" = "JBL Go 4", "KIT MANDARIN SKY 4PCS" = "Kit
  Mandarin Sky 4pcs"), nos dois sentidos, sem criar falsa colisão entre
  modelos genuinamente diferentes.

**5. `/confirmar` apagava fotos reais quando um arquivo não existia.**
Um `caminho_storage` inexistente foi aceito e a rota apagou fotos de
verdade do grupo IPHONE14-MEIANOITE (corrigido manualmente reenviando).
Agora: (a) confere TODOS os `caminho_storage` no Storage ANTES de
alterar qualquer coisa — se algum faltar, lista todos os que faltam e
não mexe em nada daquele grupo; (b) as fotos novas são gravadas
primeiro, e só depois de tudo gravado com sucesso é que as antigas que
saíram da lista são removidas do Storage/banco — uma falha no meio não
deixa mais o grupo pior do que estava.

**Ajuste**: `vinculos` no `/confirmar` agora usa o mesmo formato
padronizado do `/status` e do novo `/revincular`:
`{ produtos: number, aparelhos: number, lacrados: number }` por grupo
(antes vinha como lista, num formato que não somava com o `/status`).

Sem migração nova. `tsc --noEmit` e `vitest run` passando (216/216 — 16
testes novos: marca curinga, `produtos.nome`/`modelo`, espaço
letra-dígito, mesclagem de grupo antigo com cor equivalente/ambígua,
adoção de grupo antigo idêntico).

## [Fase 248] - Cupom travando o formulário de cartão no checkout

**Bug relatado**: no checkout da loja, ao aplicar um cupom com o método
"cartão" selecionado, o formulário de cartão (Card Payment Brick do
Mercado Pago) ficava preso para sempre em "Carregando formulário
seguro...".

**Causa raiz** (`src/app/loja/checkout/page.tsx`): o valor cobrado no
cartão usa o motor de precificação, recalculado via Server Action toda
vez que `totalComDesconto` muda (cupom, cashback e frete alimentam essa
variável). Enquanto recalcula, `totalCartaoValido` fica `false` e o
JSX condicional que renderiza `<CardPaymentBrick>` some da árvore;
quando o recálculo termina, o bloco volta e o Brick é montado de novo
— só que como uma instância React SEM `key`, então era a MESMA
instância "voltando", com o container DOM reaproveitado. O SDK do
Mercado Pago trava nesse cenário e nunca dispara `onReady` de novo, e
`carregando` (que só é desligado dentro desse callback) fica preso em
`true` pra sempre.

O próprio código já tinha a correção certa aplicada em outro lugar (2º
pagamento do trade-in, `key={tentativaCartaoTroca}`), com comentário
explícito de que o Brick "só aceita remontar do zero" — só não tinha
sido replicada no fluxo principal.

**Correção:**
- `<CardPaymentBrick key={totalCartaoBase} .../>` no fluxo principal —
  força uma remontagem de verdade (nó DOM novo) toda vez que um valor
  novo e já resolvido chega do motor de precificação, em vez de reusar
  a instância antiga. Mesmo efeito colateral também podia ser
  disparado por cashback ou troca de frete — corrigido junto, mesma
  causa.
- `src/components/loja/card-payment-brick.tsx`: cleanup defensivo no
  `useEffect` chamando `controller.unmount?.()` quando o componente
  desmonta de verdade (a API do Brick oficial expõe isso; opcional
  porque nem toda versão do SDK garante o método) — evita deixar uma
  instância órfã presa ao SDK.

Sem migração. `tsc --noEmit` e `vitest run` passando (200/200).

## [Fase 247.1] - Libera a API de lote do Banco de Imagens no middleware

As rotas da Fase 247 (`/api/banco-imagens/lote/preparar|confirmar|status`)
são chamadas por um sistema externo, sem sessão do Supabase — mas
`middleware.ts` redirecionava qualquer rota fora de `publicRoutes` pra
`/login` (307), então a chamada nunca chegava na rota.

Adicionado `"/api/banco-imagens/lote"` em `publicRoutes` (mesmo padrão
já usado pra `/api/cron`) — só o prefixo `/lote`, o resto de
`/estoque/banco-imagens` (tela) e as server actions continuam exigindo
login normalmente. A segurança dessas rotas continua sendo a própria
rota (Fase 247): header `Authorization: Bearer ${BANCO_IMAGENS_IMPORT_TOKEN}`,
sem a env configurada responde 503 (fail-closed), token errado → 401.

Sem migração, sem mudança de código além do middleware.

## [Fase 247] - Banco Central de Imagens v2 (importação em lote, cores equivalentes, categorias)

Preparação pra receber um banco de imagens externo padronizado (109
modelos / 242 combinações modelo+cor, WEBP 1600×2000). Pedido veio com o
nome "Fase 242" (numeração de quem escreveu o briefing) — arquivada aqui
como Fase 247, que é o próximo número real da história do projeto.

**Problemas de origem corrigidos (aditivo — nada removido, nada quebrado):**
- **Cores oficiais colapsavam em uma só**: `banco-imagens-ia.service.ts`
  e `banco-imagens.service.ts` traduziam Estelar/Prateado/Silver →
  Branco, Meia-noite/Grafite → Preto e "Titânio X" → "Titânio" na
  própria IDENTIDADE do grupo — por isso os 4 titânios do iPhone 15
  Pro/Pro Max/16 Pro/Pro Max viravam um grupo só e se sobrescreviam.
  Agora o grupo guarda a cor OFICIAL; a tradução simplificada vira só
  uma entrada em `cores_equivalentes` (usada só pra casar com o
  estoque), semeada automaticamente ao criar um grupo novo
  (`equivalentesPadraoParaCor` em `correspondencia.ts`)
- **Cor composta do estoque** ("Branco/Prata", "Cinza/Prata/Natural" —
  como a importação de fornecedor grava emoji de cor) agora é tratada:
  quebra por "/", testa cada parte contra os grupos do mesmo modelo; 1
  match → vincula, 0 ou 2+ → fica **ambíguo** pra escolha manual (nunca
  arrisca vincular foto errada)
- **Nomes diferentes pra mesma coisa** (Xiaomi ⇄ Redmi/POCO como
  marca; `modelos_equivalentes`/`cores_equivalentes` por grupo pra
  casos como "Fursan Unlimited" = "Qaed Al Fursan Unlimited")
- **Revinculação lenta** (`revincularTudo()` fazia uma consulta nova
  POR TABELA dentro do loop de CADA grupo — N×M consultas): reescrita
  pra carregar grupos/produtos/aparelhos/variantes lacradas UMA vez (3
  consultas no total) e casar tudo em memória
- **Sem importação em lote e sem identificador estável de origem**:
  novo `origem_id` (índice único parcial por loja) permite reimportar
  o catálogo externo inteiro sem duplicar grupo

**Migração** `fase247_banco_imagens_v2.sql`:
- `banco_imagens_grupos`: `origem_id`, `categoria`, `cores_equivalentes
  text[]`, `modelos_equivalentes text[]`, `classificacao` (catalogo |
  foto_real_terceiros | foto_real_neotec), `fonte_url`, `observacao`
- `banco_imagens_fotos`: `tipo` (principal | adicional | cenario),
  `caminho_storage`
- Índices: único parcial em `(loja_id, origem_id)`, GIN nos dois arrays
- Redefine as 6 funções públicas que resolvem foto do grupo
  (`listar_produtos_loja`, `buscar_produto_loja`,
  `listar_aparelhos_disponiveis_loja`, `listar_lacrados_variantes_publico`,
  `listar_lacrados_modelos_publico`, `listar_fotos_grupo_publico`) —
  preservando 100% da lógica de cada uma (preço, fallback de lacrado,
  `mostrar_trade_in`, etc) e só ajustando a ordem das fotos: quando
  existe foto `tipo='cenario'`, ela entra logo depois da capa

**Novo `src/services/banco-imagens/correspondencia.ts`** (funções
puras, testáveis) — único lugar com a regra de vínculo: `normalizar`,
`modeloBate` (exato, nunca "contém"), `corBate`, `marcaBate`,
`resolverGrupo` (decide vinculado/ambíguo/sem_match). 15 testes vitest
novos cobrindo: 4 titânios do 15 Pro não colidem; "Branco/Prata" casa
com "Prata" (única candidata); "Cinza/Prata/Natural" fica ambíguo entre
2 titânios; "iPhone 14" não casa com "iPhone 14 Pro Max"; perfume sem
cor casa por modelo equivalente; marca Xiaomi/Redmi/POCO.

**Rotas de importação em lote** (`/api/banco-imagens/lote/*`) — as
imagens NÃO passam pela API (limite da Vercel), sobem direto pro
Storage por URL assinada:
- `POST /preparar` — cria/atualiza metadados do(s) grupo(s) por
  `origem_id` (até 50 por chamada) e devolve uma `createSignedUploadUrl`
  por foto
- `POST /confirmar` — confere que os arquivos chegaram no Storage,
  substitui as fotos do grupo pelas novas (apagando do Storage as que
  saíram da lista) e roda a revinculação só pra esses grupos
- `GET /status?origem_ids=A,B` — conferência pós-importação
- Autenticação **fail-closed**: sem `BANCO_IMAGENS_IMPORT_TOKEN`
  configurada, responde 503 (diferente do cron atual, que libera sem
  segredo) — nunca abre essa rota por falta de configuração
- Idempotente, com `?dry_run=1` em preparar/confirmar pra validar e
  simular sem gravar nada

**Tela `/estoque/banco-imagens`** — vira 3 abas: "Importar" (o que já
existia), "Grupos" (lista com filtro por categoria/marca/modelo/cor/
classificação/tem-foto, miniatura da capa, contagem de fotos e
vínculos, aviso de observação; clique abre o detalhe: fotos
reordenáveis por arrastar — @dnd-kit já usado em outras telas — editar
cores/modelos equivalentes, ver vínculos) e "Pendências" (ambíguos e
sem-foto recalculados na hora, com seletor de grupo pra vincular
manualmente).

**Não sobe nenhuma imagem nesta fase** — a carga real do catálogo
externo é feita depois, pela API de lote, por quem tiver o token.

Novas envs em `.env.local.example`: `BANCO_IMAGENS_IMPORT_TOKEN`,
`BANCO_IMAGENS_LOJA_ID`. `tsc --noEmit` e `vitest run` passando (200/200).

## [Fase 246] - Menu da loja consolidado em 10 lugares + corrige bug real do seminovo "sumindo"

Briefing detalhado do dono (24/09/2026) pedindo: (1) menu da loja com
só 10 categorias fixas, mais simples que a granularidade que a Fase 245
tinha criado; (2) investigar por que iPhone seminovo com estoque não
aparece direito, sem assumir de cara que é o "destino" do item —
queria uma investigação de verdade antes de qualquer alteração.

**Investigação (resumo, resposta ao pedido do dono):**
- **"Destino" não é uma coluna do banco** — é só um tipo TypeScript
  interno (`aplicacao.service.ts`) que decide em qual tabela um item
  recém-importado é gravado (`aparelhos` pra seminovo, `catalogo_
  lacrados_*` pra lacrado, `produtos` pro resto). Não é um campo de
  disponibilidade em tempo real — confirmado por busca em todas as
  migrations, não existe coluna `destino` em lugar nenhum
- **Achado durante a investigação**: a Fase 245 (horas antes) tinha
  introduzido sem querer uma regressão — mudou `condicao` de "Lacrado"
  pra `null` também pros itens `tipoLista: "android"`. Só que Android
  JÁ tinha uma página própria funcionando (`/loja/android`, mostra o
  catálogo de lacrados filtrado por marca ≠ Apple — é exatamente o
  "Android/Tablet" que o dono queria). Revertido: `android` volta a
  gerar `condicao: "Lacrado"`; só `audio_extras` (JBL/notebook/robô/
  triciclo, que nunca tiveram essa página) usa `null`
- **Bug real encontrado** (a causa mais provável do "estoque existe mas
  não aparece"): `reafirmarItemAtivo()` e `obterOuCriarProduto()`
  reafirmavam a disponibilidade da UNIDADE (`aparelhos.disponivel_
  loja_virtual`) mas nunca do PRODUTO PAI (`produtos.visivel_loja`).
  Se o produto pai ficasse oculto uma vez (zerou estoque, ocultado à
  mão), chegar estoque novo pra ele nunca reativava a visibilidade —
  ficava invisível pra sempre mesmo com unidades disponíveis. Corrigido
  nos dois pontos

**Mudanças:**
- Menu final (`src/components/loja/categorias.ts`), nessa ordem: iPhone
  Lacrado, iPhone Seminovo, Android/Tablet, iPad, Mac, Apple Watch,
  Áudio, Perfumes, Acessórios, Eletrônicos e Mobilidade — as duas
  primeiras (na real, iPhone Lacrado e Android/Tablet) e a mobilidade
  usam página própria com `href` fixo, o resto usa a página genérica de
  categoria (sem duplicar lógica — só um array central agora, `nav`/
  rodapé/home leem dele)
- `categoriaSlugParaCategoriaLoja`: Fone+Caixa de som+Microfone →
  "Áudio"; Robô aspirador+Triciclo+Notebook → "Eletrônicos e
  Mobilidade" (Notebook não tinha lugar pedido explicitamente — decidi
  esse encaixe, sinalizado pro dono confirmar)
- **Classificação automática NÃO foi tocada** (como pedido) — só
  reroteamento de apresentação; a única mudança em lógica de
  import foi reverter a regressão do Android (ver acima) e o fix do
  produto pai oculto, ambos bugs, não mudança de classificação
- Migration nova (`fase246_categoria_produto_consolidacao.sql`) +
  SQL de reparo novo (substitui o da Fase 245 — aquele tinha uma parte
  errada que desativaria estoque Android que já funcionava)
- 6 testes novos (menu final, mapeamento consolidado, distinção
  android/audio_extras no parser)

## [Fase 245.1] - Migration faltante: categoria_produto é enum, não texto

Ao rodar o SQL de reparo da Fase 245, deu erro `42883: operator does
not exist: categoria_produto = text` — `produtos.categoria` é um ENUM
de verdade no banco (`categoria_produto`), não texto livre (o
comentário antigo no código estava errado). Faltava o migration
adicionando os 9 valores novos (smartphone, tablet, notebook, fone,
caixa_de_som, microfone, perfume, robo_aspirador, triciclo_eletrico)
no enum antes do reparo poder gravá-los.

- `fase245_categoria_produto_loja_novos_valores.sql`: adiciona os 9
  valores novos via `alter type ... add value if not exists`
- **Rodar em duas etapas separadas**: primeiro só esse migration,
  depois (em outra execução) o SQL de reparo — regra do Postgres pra
  `ALTER TYPE ADD VALUE` não permite usar o valor novo na MESMA
  transação em que foi criado

## [Fase 245] - Corrige categorias erradas na loja (iPhone 12, Perfumes, JBL invisível)

Pedido do dono (24/09/2026), num link + 3 frases curtas: iPhone 12
"foi pra outro lugar" (na verdade caiu em Acessórios), Perfumes "tá
indo pra acessorio", e "jbl nao ta indo" (nem aparecia). Três causas
diferentes, uma raiz em comum: a loja pública só tinha 5 "lugares"
(iPhone/Apple Watch/iPad/Mac/Acessórios) — a Fase 243/244 ensinou o
sistema a RECONHECER as categorias novas na importação, mas ninguém
tinha ensinado a LOJA a mostrar cada uma no lugar certo.

- **iPhone 12 (e qualquer iPhone sem entrada fixa no catálogo)**:
  `resolverModeloCanonico` não tinha fallback genérico pra "iPhone
  <número>" — só reconhecia os modelos cadastrados um por um. iPhone 12,
  11 "normal", 8 etc caíam em "não classificado" → Acessórios. Agora
  tem uma regra de família cobrindo qualquer "iPhone N [Pro/Pro Max/
  Plus/Mini]" que não esteja na lista fixa
- **Loja pública ganhou 9 categorias novas** (`src/components/loja/
  categorias.ts`): Smartphone, Tablet, Notebook, Fone, Caixa de Som,
  Microfone, Perfume, Robô Aspirador, Triciclo Elétrico — cada uma com
  navegação/filtro/página próprios (a página de categoria já era
  genérica, só precisava dos valores existirem)
- **Mapeamento import → loja** (`categoriaSlugParaCategoriaLoja` em
  `aplicacao.service.ts`) atualizado pra rotear cada `categoria_slug`
  (17 folhas) pro lugar novo certo, em vez de cair todo mundo no
  catch-all "acessorio"
- **JBL/Android não aparecia** (bug mais sério dos três): o parser
  "linha única" (`parser-realeza-linha-unica.ts`, usado por Android E
  JBL/extras) gravava `condicao: "Lacrado"` fixo — isso manda o item
  pro catálogo EXCLUSIVO de iPhone lacrado (`/loja/lacrados` só mostra
  `marca === "apple"`). O item ficava "aplicado" no banco
  (`import_itens_ativos` mostrava certinho) mas nunca aparecia pro
  cliente. Trocado pra `condicao: null`, mesmo caminho que Perfumes já
  usava corretamente (produto genérico simples)
- SQL de reparo (não é migration, é conserto pontual dos dados que já
  ficaram errados antes desse fix) — corrige `produtos.categoria` pelos
  casos 1 e 2, e desativa as ofertas de itens não-Apple que foram
  parar por engano no catálogo de lacrados (limpeza, já eram invisíveis)
- 33 testes novos (fallback de iPhone solto no catálogo + mapeamento
  completo categoria_slug → categoria da loja)

## [Fase 244] - iPhone seminovo da Realeza agora importa (classificação + parser novos)

Pedido do dono (23/09/2026): "ainda semi novos nao entrou". Na Fase 243
eu tinha identificado a causa raiz (`apple_seminovos` nunca era
detectado pelo classificador, e o parser usado forçava sempre
`condicao: "Lacrado"`) mas não dava pra construir o parser certo sem
ver como a Realeza realmente formata essa lista — pedi um exemplo real
duas vezes e o dono mandou a mensagem completa dessa vez.

Formato da lista de seminovo é bem diferente do Apple lacrados: 1 linha
por modelo, número solto sem "iPhone" escrito ("13", "13 PRO", "16E"),
armazenamento podendo vir antes OU depois da bateria, e várias unidades
(bateria% + cor) na mesma linha compartilhando o mesmo preço.

- **`classificarMensagem`**: novo cabeçalho reconhecido — "semi novos
  ... garantia" (ex: `*semi novos 30 dias de garantia*`) — roteia pra
  `apple_seminovos` em vez de cair em `apple_lacrados`/ignorar
- **Parser novo** (`parser-realeza-apple-seminovos.ts`), roteado no
  orquestrador só pra `apple_seminovos` (Apple lacrados continua
  intocado):
  - resolve modelo pelo número solto + sufixo opcional PRO/PRO MAX/
    PLUS/E (16E → "iPhone 16e"), sem depender do catálogo geral (que
    espera "iPhone" escrito)
  - acha armazenamento em qualquer posição da linha (antes ou depois
    da bateria)
  - separa 1 linha com várias baterias/cores em várias unidades
    (mesmo modelo/armazenamento/preço, bateria e cor cada uma) —
    inclusive quando a cor aparece ANTES da bateria (fornecedor não é
    consistente na ordem)
  - descarta bateria < 80% (mesma regra do Goat), com motivo detalhado
  - captura observação livre no meio da linha ("tela com um
    trincadinho", "tampa traseira trocada") como tag informativa, sem
    bloquear nem descartar o item
  - marcador "🧨" (significado ainda não confirmado com o dono) vira
    tag "atencao", não afeta o parsing
  - garantia extraída do cabeçalho da própria mensagem ("30 dias")
- Mensagem real do dono virou fixture de teste
  (`FIXTURE_8_REALEZA_APPLE_SEMINOVOS`) — 12 testes novos do parser +
  1 do classificador, todos batendo contra o texto exatamente como foi
  recebido no grupo

**Pendente, ainda precisa de confirmação do dono:**
- O que significa o marcador "🧨" antes de um modelo (por ora só vira
  tag informativa "atencao", não muda preço nem bloqueia)
- **Importação de fotos**: continua sem nenhum suporte (não mudou
  desde a Fase 243) — falta o dono explicar como uma foto avulsa se
  associa a um item específico da lista antes de dar pra desenhar isso

## [Fase 243] - Novas categorias na importação automática (Notebook, Caixa de som/Microfone genéricos)

Pedido do dono (23/09/2026): reconhecer mais tipos de produto nas
listas de fornecedor, separando cada um pro lugar certo com seu preço.
Investigação mostrou que quase tudo já existia (Perfume, Tablet,
Smartwatch, Fone, Caixa de som, Triciclo elétrico, Robô aspirador já
tinham categoria cadastrada desde a Fase 230) — só faltava generalizar
o reconhecimento de marca no código e criar a categoria que realmente
não existia.

- **Caixa de som** e **Microfone**: antes só reconheciam JBL e
  Hollyland/Lark por marca; agora qualquer caixa de som ou microfone
  sem marca catalogada também é reconhecido (entra sinalizado pra
  revisão, mas entra — não é mais descartado)
- **Notebook** (categoria nova, `computadores_notebook`): reconhece
  Dell, Lenovo, Acer, HP, Samsung por nome; outras marcas entram
  sinalizadas. MacBook continua com categoria própria, não mudou
- Margem base de R$ 400 cadastrada pra Notebook (mesmo padrão da Fase
  240 — edite quando quiser)
- 9 testes novos (classificação de mensagem + reconhecimento de
  modelo) confirmando que robô aspirador/triciclo não regrediram

**Pendente, precisa de mais informação do dono:**
- **iPhone seminovo da Realeza**: achei o motivo de "não subir" —
  `apple_seminovos` está declarado no sistema mas nunca é de fato
  detectado (`classificarMensagem` sempre cai em `apple_lacrados` pra
  qualquer mensagem com "iPhone"), e mesmo que caísse, o parser usado
  força `condicao: "Lacrado"` sempre. Isso não é um bug de regressão —
  nunca funcionou. Preciso de um exemplo real de mensagem de seminovo
  da Realeza (como o fornecedor escreve bateria/IMEI/cidade) pra
  construir o parser certo — não dá pra adivinhar o formato sem ver.
- **Importação de fotos**: não existe NENHUM suporte hoje — o Bridge do
  WhatsApp nem envia a imagem no payload (`route.ts` só aceita
  `tipo: "texto"`, descarta imagem/documento/áudio). Precisa de
  desenho antes de implementar: como uma foto avulsa (mandada antes/
  depois da lista de texto) se associa a UM item específico da lista?

## [Fase 242] - Corrige itens "aplicados" mas ocultos/zerados no site + trava de cor em áudio

Investigação de acompanhamento à Fase 241: a Fase 241 resolveu o
travamento da lista inteira, mas o dono continuou vendo itens aplicados
no banco (`import_execucoes.aplicado = true`) que não apareciam no
site. Causa raiz real, achada com o Supabase/Vercel:

- **A importação só escrevia no banco quando o preço mudava.** Itens
  `semMudanca` (preço igual ao da lista anterior) nunca eram
  retocados — então quando algo por fora zerou a quantidade de 55
  variantes de lacrado (atualização em massa não rastreada, 23/09
  00:12) ou o dono ocultou 39 perfumes manualmente, a importação
  seguinte não corrigia isso de volta, porque pra ela "nada mudou"
  naqueles itens. Ficavam escondidos/zerados pra sempre até o preço do
  fornecedor mudar de novo.
  - Corrigido: itens sem mudança de preço agora passam por
    `reafirmarItemAtivo` — reaplica a mesma oferta/preço só pra
    garantir que quantidade (lacrado) e visibilidade (produto
    genérico/seminovo) batem com "está na lista mais recente do
    fornecedor".
- **Áudio/extras nunca aplicava nenhuma lista.** A trava de "cor não
  identificada" contava caixa de som/cabo/fone (que legitimamente não
  tem cor) como sinal de lista malformada e travava tudo, sempre.
  Corrigido: essa trava específica agora ignora `tipoLista ===
  "audio_extras"`; continua valendo normal pra iPhone/Android.
- **Risco de mensagem "perdida" corrigido também**: a mensagem do
  WhatsApp era marcada como processada ANTES de aplicar a lista — se
  desse erro no meio, nunca seria tentada de novo mesmo reenviando.
  Agora só marca como processada depois de aplicar com sucesso.
- 2 testes novos (trava de cor por tipo de lista).
- **Reparo pontual dos dados já afetados** (script separado, fora do
  código): recalcula quantidade/preço de todas as variantes de lacrado
  a partir das ofertas ativas de verdade, e reativa a visibilidade de
  produtos que estão numa lista ativa do fornecedor mas ficaram
  ocultos por engano.

## [Fase 241] - Corrige trava de segurança que travava listas seguidas da importação automática

Bug relatado pelo dono (23/09/2026): "as primeiras lista rodou de boa,
agora já mandou várias e não sobe pro site — o sistema recebe as listas
mas não sobe".

Causa raiz: em `avaliarTravasDeSeguranca`, quando UM item da lista tinha
variação de preço acima de 30% (ex: fornecedor corrigindo um preço
digitado errado, ou erro de parsing isolado), a trava de segurança
bloqueava a lista INTEIRA — nada era aplicado. Como o "baseline" de
comparação (itens ativos anteriores) só avança quando a lista é
aplicada, uma vez que esse item entrava em variação permanente, TODAS
as listas seguintes do mesmo fornecedor+tipo ficavam bloqueadas também
— mesmo as sem nenhum problema. O aviso ia só numa mensagem no grupo do
WhatsApp, fácil de passar batido.

- Variação de preço absurda agora **retém só aquele item específico**
  pra revisão manual — o resto da lista (itens novos, saídas, outros
  preços) aplica normalmente e o baseline avança
- Queda de volume (<50%), muitos descartes e cor não identificada
  continuam travando a lista INTEIRA — esses sim são sinais de que a
  lista veio malformada por completo, não de 1 item isolado
- A mensagem de resumo no WhatsApp agora mostra separado: o que foi
  aplicado + quais itens ficaram retidos e por quê
- 2 testes novos cobrindo os dois comportamentos (trava de lista
  inteira por volume vs. retenção por item por preço)

## [Fase 240] - Base de margem por categoria pra importação

Pedido do dono: preencher a margem por categoria do zero na tela de
Importação tava muito trabalhoso — pediu pra já deixar uma base
qualquer cadastrada pra ele ir ajustando aos poucos.

- Margem fixa de R$ 400 pra Mac, iPad, Android (Samsung/Xiaomi/outras
  marcas + tablets Android) e Apple Watch
- iPhone com margem por faixa de valor (reaproveitando o motor de
  `regras_lucro` que os seminovos manuais já usam): até R$ 2.000 →
  R$ 400 · até R$ 3.000 → R$ 450 · até R$ 4.500 → R$ 600 · até R$ 6.000
  → R$ 680 · até R$ 7.900 → R$ 800 · acima disso → R$ 800
- São valores de PARTIDA — edite direto em Importação > Margem por
  categoria a qualquer momento
- Migration idempotente

## [Fase 239.1] - Correção: coluna troca_tela mapeada errado no import

O import da Fase 239 tinha um erro de mapeamento: a coluna `troca_tela`
do CSV original foi inserida com esse nome literal em vez do código
`tela` que já existe no catálogo de avarias — dava erro de foreign key
(`troca_tela` não existe em `troca_avarias`) ao rodar o SQL. Corrigido:
as 112 linhas de desconto de tela agora usam o código `tela` correto.

## [Fase 239] - Import dos 112 modelos + valores de troca (trade-in)

A Fase 236 criou as tabelas e o catálogo de avarias do trade-in, mas
não tinha importado os modelos e valores reais que vieram no briefing
original (tabela da conta Neotec no QuantoPega, 22/09/2026). Sem isso
a tela "Trade-in > Modelos" ficava vazia — precisava cadastrar tudo na
mão pra avaliação funcionar de verdade.

- 112 modelos (iPhone 8 Plus até iPhone 17 Pro Max 2TB) com valor base
  de troca, agrupados por família (iPhone 15, iPhone 16, XS já incluindo
  XS Max, SE 2020 e SE 2022 como famílias separadas, etc.)
- 1.178 linhas de desconto por avaria/modelo — só os campos que a
  tabela original tinha preenchido (campo vazio = avaria não se aplica
  àquele modelo, não vira linha)
- 4 avarias novas no catálogo pra bater com o detalhamento por peça da
  tabela original: `traseira` (vidro traseiro), `notif_camera`,
  `notif_bateria`, `notif_tela` (mais específicas que o `notif_peca`
  genérico já existente)
- São valores de PARTIDA — dá pra editar cada um na tela de Modelos
  a qualquer momento, sem afetar avaliações já feitas (snapshot)
- Migration 100% idempotente (`on conflict do nothing`): rodar de novo
  nunca sobrescreve um valor que você já tiver ajustado manualmente

## [Fase 238] - Pagamento antecipado do trade-in, de verdade, no site

Pedido do dono: a opção "pagamento antecipado" (Fase 237) deixou de só
avisar a equipe por WhatsApp — agora o cliente compra DIRETO no site,
com dois pagamentos reais pelo Mercado Pago (Pix ou cartão). O estorno
do 2º pagamento continua manual, feito pelo dono depois de avaliar o
aparelho recebido.

- Fluxo: no wizard de trade-in (`/loja/trade-in`), escolher "pagamento
  antecipado" guarda a estimativa no navegador; ao ir pro checkout, o
  valor entra como desconto no carrinho e, assim que o 1º pagamento
  (produto - estimativa) é aprovado, o site já pede o 2º pagamento
  (só o valor do aparelho) — mesmo Pix/cartão, sem sair da loja.
- `pedido_loja_itens` ganhou um item "virtual" (`tipo: "trade_in"`, sem
  produto/aparelho por trás) só pro 2º pagamento — não conta pra baixa
  de estoque nem validação de disponibilidade, e não exigiu nenhuma
  migration nova (as colunas já eram opcionais).
- `avaliacoes_trade_in` ganhou os campos de rastreio do pagamento
  antecipado (`fase238_trade_in_pagamento_antecipado.sql`): os dois
  pedidos ligados e se o estorno já foi feito — assim que os dois
  pagamentos confirmam, o status vira `aguardando_avaliacao` e a
  equipe recebe o aviso no WhatsApp com os números dos dois pedidos.
- Neotec OS: a tela da avaliação mostra um aviso de "estorno
  pendente" com os pedidos envolvidos, e um botão "Marcar estorno como
  feito" pra fechar o ciclo depois do dono estornar manualmente no
  Mercado Pago.

## [Fase 237] - As 3 formas de comprar usando o aparelho como troca

Pedido do dono: texto explicando as 3 formas de comprar um iPhone
usando o aparelho antigo como parte do pagamento (pagamento
antecipado + estorno, enviar o aparelho antes, ou presencial) — revisado
e tornado **funcional** no site e no bot, não só um texto solto.

- `src/services/trade-in/como-funciona.ts` — fonte única das 3 opções
  (usada tanto pelas telas quanto pelo texto que o bot manda).
- Site (`/loja/trade-in`): depois da estimativa, o cliente escolhe uma
  das 3 formas, informa nome/WhatsApp e confirma — a escolha grava na
  avaliação (a opção "enviar o aparelho" já move o status pra
  `aguardando_avaliacao`, que a tela do Neotec OS já lista) e avisa a
  equipe por WhatsApp com o aparelho, a estimativa e o contato, mesmo
  padrão de notificação já usado no lead de trade-in da Fase 60.
- Bot (Iara): quando o cliente pergunta como funciona a troca (não só
  o valor), ela explica as 3 formas usando exatamente esse texto —
  nunca inventa uma 4ª opção nem muda as regras.
- Segue fora do escopo (decisão já registrada na Fase 236): o
  desdobramento automático em dois pagamentos com estorno via Mercado
  Pago da opção 1 — hoje a equipe é avisada e organiza isso manualmente
  pelo WhatsApp.

## [Fase 236] - Trade-in / Avaliação de aparelhos (motor único)

Módulo completo de avaliação de troca, substituindo o antigo formulário
sem cálculo (Fase 60, que continua existindo como fallback de lead
manual). Regra central pedida pelo dono: **um único motor de cálculo**
usado pelo site, pelo Neotec OS e pelo bot — nenhum dos três calcula
nada por conta própria.

- `avaliarTradeIn()` (`src/services/trade-in/motor.ts`) — função pura,
  sem banco: valor base → desconto por avaria marcada (ou bloqueio
  total, ex: sinal de líquido/IMEI restrito) → bônus opcional → valor
  final. 10 testes automatizados cobrindo os casos obrigatórios
  (condição perfeita, bateria ruim, tela danificada, Face ID
  defeituoso, bloqueio por avaria crítica, modelo sem valor
  cadastrado, alteração manual da base).
- Checklist único (`src/services/trade-in/checklist.ts`) reaproveitando
  os itens que já existiam nos checklists de qualidade de estoque e de
  recebimento de assistência — nenhum checklist novo foi criado do
  zero.
- Migration `fase236_avaliacao_trade_in.sql`: `troca_modelos` (tabela
  de valor de troca SEPARADA do preço de venda), `troca_avarias`
  (catálogo, com `bloqueia`), `troca_modelo_avarias` (desconto por
  modelo), `troca_config` (corte de bateria, bônus), `avaliacoes_trade_in`
  (histórico com SNAPSHOT — mudar a tabela de valores não altera
  avaliação já feita) e `avaliacoes_trade_in_alteracoes` (auditoria de
  alteração manual de valor, com motivo obrigatório).
- Neotec OS: tela de nova avaliação com o checklist real, prévia do
  cálculo, aprovação/recusa (exige motivo se o valor for alterado), e
  admin da tabela de valores (`/trade-in/modelos`).
- Site: wizard de 7 passos (marca → modelo → variante → checklist
  simples → bateria → estimativa) em `/loja/trade-in`, mostrando só o
  resultado necessário — nunca o detalhamento de desconto por avaria,
  nem regras internas.
- PDV: trade-in como abatimento na venda (`vendas.trade_in_avaliacao_id`/
  `trade_in_valor`), mesmo padrão de segurança do cashback — o valor
  usado é sempre o aprovado no banco, nunca o que vier do formulário, e
  só aceita avaliação já com status `aprovado`.
- Bot/IA (`ia-atendimento-trocas.service.ts`): mesma consulta ao motor,
  nunca inventa valor — se não encontrar o modelo, responde com a
  mensagem padrão de avaliação manual necessária.
- Conversão para estoque: aparelho aprovado vira item de estoque
  (`origem_entrada: 'troca'`, custo = valor aprovado), reaproveitando o
  mesmo padrão de busca-ou-cria de produto já usado no cadastro rápido
  do PDV — nunca duplica um modelo já cadastrado no catálogo.
- Fora do escopo desta fase (por decisão explícita, não pedida na
  conversa): abatimento automático de trade-in no checkout online
  (Pix/Cartão) — hoje o "Usar na compra" no site salva a estimativa e
  direciona pro WhatsApp/loja física, já que o valor só vira definitivo
  depois da aprovação presencial.

## [Fase 235] - Importação automática: regra de lucro por categoria (+ condição)

Pedido do dono: margem diferente pra Mac, iPhone lacrado, iPad, Android,
e iPhone SEMINOVO com faixa por valor ("até certo valor"). A Fase 234
só tinha 1 regra global fixa/percentual pra lacrado/genérico e a regra
"padrão" (única) pra seminovo — não dava pra diferenciar categoria nem
usar faixa fora do fluxo manual.

- `import_margem_categoria` ganhou `condicao` (Lacrado/Seminovo/qualquer)
  e `regra_lucro_id` — agora aponta pra uma regra JÁ CADASTRADA em
  `regras_lucro` (a mesma tela /estoque/seminovos/regras-lucro, que já
  suporta fixo/percentual/**por faixa de valor**), em vez de só
  fixo/percentual direto na própria tabela.
- `condicao` é o que deixa "iPhone lacrado" e "iPhone Seminovo até certo
  valor" conviverem na MESMA categoria (`smartphones_iphone`) com regras
  diferentes — sem isso não tinha como diferenciar.
- Prioridade de busca: categoria exata + condição exata > categoria
  exata + qualquer condição > categoria-mãe + condição exata >
  categoria-mãe + qualquer. Sem nada configurado pra uma combinação,
  cai no comportamento de sempre (regra padrão global pra seminovo,
  preço do fornecedor sem margem pra lacrado/genérico) — não quebra
  quem já estava usando a Fase 234 sem configurar nada disso ainda.
- Tela nova (mesma página `/estoque/importacao-fornecedores`): "Regras
  de lucro por categoria" — escolhe categoria + condição + (regra já
  cadastrada OU valor fixo OU percentual direto).

## [Fase 234] - Importação automática de fornecedores: wiring completo (banco + rota + tela)

Fecha o que a Fase 230 tinha deixado como motor puro (extração/
classificação/validação/diff, testado, mas sem gravar nada). Agora a
lista postada na comunidade do fornecedor no WhatsApp vira estoque de
verdade, sozinha, sem staff copiar/colar em lugar nenhum.

**Decisão de arquitetura (mudou em relação ao desenho original da Fase
230)**: não sobe uma TERCEIRA instância do Bridge só pra fornecedores —
usa a MESMA instância/número já conectado no CRM (Bridge da loja). As
comunidades dos fornecedores são grupos comuns do WhatsApp (`@g.us`), e
o Bridge já sabia processar grupo desde a Fase 230 (`PROCESSAR_GRUPOS`),
só não tinha pra onde mandar ainda — a rota nova é essa peça que faltava.
A linha `integracoes_whatsapp` com `provider = 'whatsapp_fornecedores'`
(criada na Fase 230 pensando numa 3ª instância) fica sem uso — inofensiva,
não precisa remover.

**Deploy — 1 variável de ambiente pra ligar (fora do código)**: no serviço
do Bridge que já atende o CRM/loja, defina `PROCESSAR_GRUPOS=true` e
reinicie. Sem isso, mensagem de grupo continua sendo ignorada como sempre
foi (comportamento padrão, não quebra nada em ninguém que não setar).

**Novo**:
- `supabase/migrations/fase234_import_itens_ativos.sql` — tabela
  `import_itens_ativos`: fonte de verdade do "estado ativo atual" por
  escopo fornecedor+tipo_lista que o motor de diff (Fase 230) compara.
  Aparelhos/produtos/variantes de lacrado são uma PROJEÇÃO derivada dela,
  nunca o inverso.
- `src/services/importacao-fornecedores/aplicacao.service.ts` — a
  camada que fala com o banco: decide o destino de cada item (seminovo →
  `aparelhos` com 1 unidade por `quantidade` informada, IMEI null pra
  completar na chegada física; lacrado → `catalogo_lacrados_modelos/
  variantes` + `import_lacrados_ofertas`, preço público sempre o MENOR
  entre ofertas ativas; genérico → `produtos` simples), aplica margem
  (seminovo reaproveita `regras_lucro`; lacrado/genérico usa
  `import_margem_categoria` quando cadastrada, senão preço = preço do
  fornecedor mesmo, staff ajusta manual), e nunca mexe em unidade já
  reservada/vendida ao desativar (mesmo escopo de segurança da Fase 91).
- `src/app/api/integracoes/whatsapp-web/mensagem-grupo/route.ts` — rota
  nova que o Bridge chama pra toda mensagem de grupo: resolve a fonte
  pelo JID do grupo (grupo nunca visto vira rascunho inativo, pronto pra
  configurar na tela), checa idempotência (`import_mensagens_processadas`
  — mesma mensagem nunca aplica 2x, mensagem editada reprocessa), roda o
  motor da Fase 230, aplica no banco, grava histórico em
  `import_execucoes` e responde no PRÓPRIO grupo com o resumo (ou o
  motivo de ter travado por segurança, se travou).
- `/estoque/importacao-fornecedores` (`ImportacaoFornecedoresPanel`) —
  tela nova: lista os grupos vistos (configurar fornecedor + ativar em 1
  clique) e as últimas listas recebidas com o resultado de cada uma —
  é o jeito de confirmar visualmente que a importação automática está
  funcionando, sem precisar abrir log de servidor.

**Não incluído nesta fase** (fica pro próximo incremento, se precisar):
tela de rollback de 1 clique usando `snapshot_para_rollback` (a coluna
já é gravada em toda execução, só falta o botão), edição de
`import_margem_categoria`/`import_emoji_cores`/`import_modelos_catalogo`
pela tela (hoje só editável direto no banco).

## [Fase 233] - Prostec: limpeza dos leads que já tinham site

Complemento da Fase 232 — os leads que já estavam no pipeline ANTES da
regra existir (e já tinham `website` cadastrado) agora são marcados como
perdidos automaticamente, com o motivo "Já possui site" (o mesmo texto
já cadastrado em `prostec_motivos_perda`).

- Não mexe em leads já com venda fechada, nem nos que já estavam
  marcados como perdidos por outro motivo.
- Registra a mudança em `prostec_lead_status_history` e
  `prostec_atividades`, igual uma mudança de status manual — fica no
  histórico do lead, não é um "apagar silencioso".
- Migration com efeito único (`do $$ ... $$`): roda, marca quem precisa
  ser marcado, e não faz nada numa segunda execução.

## [Fase 232] - Prostec: empresa que já tem site não vira lead

O produto que a Prostec vende é justamente o site institucional, então
empresa que já tem site não é um lead viável. A importação do scraper
(`importar-job.service.ts`) agora ignora essas empresas na hora de criar
o lead — nem entram no pipeline (antes entravam e só ganhavam menos
pontos no score, mas ainda apareciam pra prospectar).

- Empresa **nova** com `website` preenchido no CSV do Google Maps: não
  cria `prostec_companies`/`prostec_leads`, só incrementa o contador
  `total_ignorados_possui_site` (nova coluna, migration `fase232`).
- Empresa que já existia no pipeline **antes** dessa regra continua
  sendo enriquecida normalmente (não mexe em lead que já estava em
  andamento) — a regra só filtra a entrada de leads novos.
- Contagem de "já tem site" aparece na lista de buscas
  (`buscas-scraper-lista.tsx`), do lado do contador de opt-out.
- Cadastro manual de lead (`prostec.actions.ts`) não foi restringido —
  se você mesmo quer cadastrar uma empresa que já tem site, a decisão é
  sua.

## [Fase 231] - Prostec: botão do bot no kanban/tabela + anti-ban no envio

Faltava um jeito rápido de mandar a Iara chamar um lead direto do
pipeline/lista — só dava pra disparar abrindo o lead um por um. E o envio
de WhatsApp da Prostec não tinha nenhuma proteção contra parecer bot.

- **Botão "Enviar pro bot"** agora também no card do kanban
  (`pipeline-kanban.tsx`, ícone compacto) e na linha da tabela de leads
  (`leads-prostec-table.tsx`), além da página de detalhe do lead (onde já
  existia). Mesma action de sempre (`iniciarBotProstecAction`).
- **Anti-ban no envio** (`prostec-whatsapp.provider.ts`): antes de cada
  mensagem, espera um intervalo mínimo com jitter aleatório (4-9s) desde
  o último envio da Prostec — o estado fica salvo em
  `integracoes_whatsapp_prostec.ultimo_envio_em` (nova coluna, migration
  `fase231`), então funciona mesmo clicando em vários leads em sequência
  ou processando vários de uma vez, não só dentro do mesmo processo.
- **Simulação de digitação no Bridge** (`whatsapp-bridge/src/index.ts`):
  a rota `/enviar` agora manda "digitando..." (presence `composing`) por
  um tempo proporcional ao tamanho da mensagem (1.5-6s) antes de mandar o
  texto — mensagem que aparece instantânea, sem digitação nenhuma, é um
  padrão clássico de bot que o WhatsApp usa pra banir número.

Nenhuma dessas duas proteções sozinha evita ban garantido — ajudam a não
ter o padrão mais óbvio de automação, mas o principal ainda é: número
aquecido, não mandar a mesma mensagem idêntica em massa, e respeitar
opt-out.

## [Fase 230] - Importação automática de listas de fornecedores via WhatsApp (motor de extração)

Primeira fatia (motor de extração/classificação/validação) da automação
de listas de fornecedores da Goat e da Realeza via WhatsApp — hoje é tudo
manual (copiar a lista, colar no Neotec OS). Migration completa da
taxonomia/catálogo/fontes já entregue na Fase 229.1 (nome interno usado
durante o desenvolvimento); esta entrega cobre a Fase 2-5 do plano
(classificador, extração, validação, aplicação por escopo/diff, travas
de segurança, resumo no WhatsApp) como uma biblioteca pura e 100% testada
contra as 7 listas reais fornecidas — a integração com o banco (rotas do
Bridge, service de aplicação com I/O, telas de configuração) fica pra
próxima fase, ver `RELATORIO_FASE230.md`.

**Novo módulo `src/services/importacao-fornecedores/`**:
- `normalizacao.ts`, `emoji-cores.ts`, `texto-lista.ts` — parsing de
  preço (8 formatos aceitos), emoji→cor, cor escrita (texto sempre vence
  o emoji), cidade (UDII→UDI), armazenamento/RAM (com sinalização de
  typo tipo "258/8"), conectividade/NFC.
- `modelo-catalogo.ts` — catálogo de modelos canônicos com aliases +
  regras de família (Redmi/Redmi Note/Poco/Samsung/JBL/etc) pra
  normalizar variações de escrita sem precisar cadastrar cada uma.
- `classificador.ts` — decide `lista`/`ignorar`/`tipo_desconhecido` e o
  `tipo_lista` (goat_completa, apple_lacrados, android, perfumes,
  audio_extras).
- `parser-goat.ts` — parser determinístico (máquina de estados linha a
  linha) pro formato de lista única da Goat.
- `parser-realeza-apple.ts`, `parser-realeza-linha-unica.ts`,
  `parser-realeza-perfumes.ts` — parsers determinísticos pros 3 formatos
  da Realeza (Apple lacrados, Android/tablets/JBL, Perfumes árabes).
- `validacao.ts` — segunda camada de validação em código (preço > 0,
  faixa plausível, bateria ≥ 80, ambiguidade genérica).
- `aplicacao-diff.ts` — diff puro por escopo `fornecedor + tipo_lista`
  (a correção do Risco 9: nunca mexe no estoque de outro fornecedor),
  chave de identidade do item, travas de segurança (queda de volume,
  variação de preço, excesso de descarte, cor desconhecida).
- `resumo.ts` — monta a mensagem de resumo pro WhatsApp.
- `orquestrador.ts` — ponto único de entrada (classifica → extrai →
  valida).
- `__fixtures__/mensagens-reais.ts` — as 7 listas reais fornecidas,
  com os emojis exatamente como chegam.

**Deviations da spec original documentadas em `RELATORIO_FASE230.md`**:
parser determinístico também pra Realeza (não LLM, pra garantir
resultado 100% reprodutível contra as fixtures); taxonomia nova como
camada aditiva (não migra os produtos históricos); categoria/marca/
condição/cor como campos separados só nesta nova pipeline.

**Testes**: 61 novos testes (vitest), todos rodando contra as 7 listas
reais fornecidas na spec, cobrindo cada asserção esperada listada
(descartes de bateria/CPO/comentário/ambiguidade, associação emoji↔preço
em todos os formatos documentados, resend com atualização de preço
mantendo o id, etc). Suite completa do projeto: 128 testes, todos
passando; `tsc --noEmit` limpo.

## [Fase 229] - Prostec: scraper próprio do Google Maps no lugar da Google Places API

A captação de leads da Prostec não depende mais da Google Places API
(paga, limitada a 60 resultados por busca, sem e-mail/rede social). Em
troca, entra um **scraper próprio auto-hospedado**
(`gosom/google-maps-scraper`, grátis, roda no Railway) — sem limite de
resultados, com e-mail/site/nota/avaliações, mais o enriquecimento de
Instagram/Facebook/LinkedIn já reaproveitando a análise de site que a
Prostec já tinha.

**Infra nova (Railway, 2 serviços)**:
- `prostec-scraper` — o scraper em si, sem autenticação nenhuma, **sem
  domínio público** (só rede privada do Railway).
- `prostec-scraper-gateway` — Caddy na frente, exige `X-Api-Key`, só
  libera `/api/v1/jobs*` (a UI web do gosom fica bloqueada).
- Deploy completo documentado em `infra/prostec-scraper/README.md`;
  `docker-compose.yml` pra rodar o scraper puro localmente.

**Fluxo novo — fila assíncrona em vez de busca síncrona**:
- Nova aba **Captação** (`/prostec/captacao`): escolhe nichos (chips),
  cidade/UF (padrão Araguari/MG), profundidade (5/8/12) e se quer
  buscar e-mail/rede social; cada nicho vira uma busca separada na
  fila.
- Um cron (`/api/prostec/scraper/cron`, a cada 2 minutos) processa a
  fila **uma busca por vez** (buscas em paralelo fazem o Google
  bloquear o IP do Railway) — envia a próxima, acompanha o status,
  importa o CSV quando termina, e roda o enriquecimento de redes
  sociais em lotes de 40 empresas por execução (evita estourar o
  tempo de execução da função na Vercel).
- **Atenção**: o plano Hobby (grátis) da Vercel só permite cron 1x/dia
  — pra rodar de fato a cada poucos minutos é preciso o plano Pro, ou
  um pinger externo (GitHub Actions ou cron-job.org) chamando a rota
  com o `CRON_SECRET`. Detalhes em `infra/prostec-scraper/README.md`.

**Deduplicação e dados**:
- Novo lead é comparado com os já cadastrados por `place_id` do
  Google, telefone (E.164), domínio do site, ou nome+cidade — nunca
  duplica, só completa campos vazios de um registro já existente.
- Números em opt-out (`prostec_opt_out`) nunca entram no pipeline —
  ficam de fora e contam num contador separado (`total_bloqueados_optout`).
- Nada do histórico foi apagado: empresas cadastradas pela Places API
  antiga continuam no banco, marcadas com `origem = 'places_api_legado'`.

**Mudança de comportamento deliberada — a Iara não dispara mais
sozinha**: diferente do fluxo antigo (que já mandava a primeira
mensagem assim que achava uma empresa nova), leads importados pelo
scraper **não iniciam conversa automaticamente** — é preciso mandar
manualmente (botão "Enviar pro bot" que já existia). Quando enviado, a
primeira mensagem pra esse tipo de lead já vem com uma opção clara de
opt-out ("responda SAIR"); a checagem de opt-out e a pausa automática
por excesso de erro de IA continuam valendo do mesmo jeito de sempre.

**Removido**: a busca síncrona antiga via Google Places API
(`executarBuscaProstecAction`, `google-places.ts`, o formulário antigo
de nova busca no dashboard) — a variável de ambiente
`GOOGLE_PLACES_API_KEY` não é mais usada em lugar nenhum do código.

**Migration**: `fase229_prostec_scraper_gmaps.sql` (idempotente) — fila
de buscas (`prostec_scrape_jobs`), cache de geocodificação
(`prostec_geocode_cache`, com Araguari/MG já semeada), e as colunas
novas em `prostec_companies` (origem, place_id, e-mails, redes
sociais, telefone em E.164 etc).

Ver `docs/prostec/scraper-migracao.md` pro raio-x completo da
migração e os detalhes de arquitetura.

## [Fase 228] - Cartão no checkout agora usa o motor de precificação (correção da Fase 227)

A Fase 227 tinha adicionado um campo manual pra configurar um
"acréscimo fixo em R$" no cartão. Só que o Neotec OS **já tinha**,
desde a Fase 96, um motor de precificação próprio (Financeiro →
Parcelamento) que calcula o preço do cartão a partir da taxa real
configurada — é o mesmo cálculo que já aparece na ficha do produto
("ou R$X no cartão"). Em vez de duplicar isso com um valor manual à
parte, o checkout da loja online agora usa **esse motor já existente**:

- Ao escolher "Cartão", o total é recalculado a partir do total em
  Pix usando a mesma taxa configurada em Financeiro → Parcelamento
  (parcela 1x) — sem precisar configurar nada de novo;
- O campo "Acréscimo fixo no cartão" da Fase 227 foi removido (a
  coluna no banco também, se já tinha sido criada);
- O valor final é sempre recalculado no servidor no momento de
  cobrar, nunca a partir do que vem do navegador.

**Bug extra encontrado e corrigido nesse processo**: o componente do
cartão (Card Payment Brick, do Mercado Pago) carrega o formulário
**uma única vez** e nunca relê o valor depois — se ele montasse antes
do valor do cartão terminar de ser calculado, ficava travado cobrando
o valor do Pix pro sempre, mesmo com a tela mostrando o valor certo
do cartão. Esse era provavelmente o motivo de "não aparecer
visualmente": o formulário de cartão. Agora ele só monta depois que o
valor do cartão já foi calculado.

## [Fase 227] - Acréscimo fixo no cartão + fix de conversas desagrupadas/status como mensagem

**1) Checkout da loja online — acréscimo no cartão**

Não existia nenhuma diferença de valor entre Pix e Cartão. Agora dá pra
configurar (em Configurações → Pagamentos → Mercado Pago) um valor
fixo em R$ que é somado ao total só quando o cliente escolhe pagar com
cartão — o Pix nunca muda. O valor:
- É lido sempre do servidor no momento de cobrar (nunca confia em nada
  vindo do navegador, pra ninguém conseguir zerar o acréscimo mexendo
  no DevTools);
- Já aparece no resumo do pedido e no valor cobrado assim que o
  cliente escolhe "Cartão" na tela de pagamento;
- Fica registrado dentro do `valor_total` do pedido, então o histórico
  reflete exatamente o que foi cobrado.

Deixe o campo em 0 (padrão) pra não cobrar nenhum acréscimo.

**2) Comunicação — conversas chegando desagrupadas / status como mensagem**

O WhatsApp (Baileys) dispara o mesmo evento de "mensagem nova" pra
várias coisas que não são mensagem de verdade: reação (emoji numa
mensagem), apagar mensagem, criar/votar em enquete, timer de mensagem
temporária, distribuição de chave de criptografia, etc. Isso tudo
estava sendo repassado pro Neotec OS como se fosse uma mensagem de
texto em branco — o que causava dois problemas:
- Entrava como "mensagem" em branco na conversa (o "status chegando
  como mensagem");
- Se a conversa daquele contato já estava fechada, criava um
  atendimento novo do zero pra esse "texto vazio" — fragmentando o
  histórico do contato em várias conversas separadas.

Agora a Bridge filtra esses eventos direto na origem (só repassa
mensagem de texto, imagem, documento, áudio ou figurinha de verdade) e
o Neotec OS (loja e Prostec/Iara) também ignora qualquer coisa que
chegue como texto vazio, como segunda camada de proteção.

**Atenção**: a Bridge é um repositório separado (`whatsapp-bridge`) e
roda como dois serviços no Railway (loja e Prostec) — o arquivo dela
vem junto nesta entrega, mas precisa ser aplicado e reimplantado
separadamente nos dois serviços.

## [Fase 226] - Erro do Google Places agora mostra o motivo real, não só a frase genérica

O erro "The caller does not have permission." que a Prostec mostra na
busca é a mensagem literal que o Google devolve — mas o Google também
manda, junto, um `status` (código canônico, ex: PERMISSION_DENIED) e
um `details[].reason` bem mais específico (ex: SERVICE_DISABLED,
API_KEY_SERVICE_BLOCKED, BILLING_DISABLED, etc.) que o código não
estava lendo nem mostrando — só a frase genérica chegava até a tela.
Checagem manual de chave/API/billing/restrição não achou nada errado,
então precisa desse detalhe extra do próprio Google pra saber qual das
várias causas possíveis é a real. Agora a mensagem de erro inclui o
`status` HTTP, o status canônico e o motivo específico, e o corpo
completo do erro também fica logado nos Runtime Logs da Vercel.

## [Fase 225] - Taxa de integração + mensalidade de manutenção nos produtos recorrentes

Robô de automação e CRM tinham só um valor mensal fixo — sem separar o
custo de implantação do custo de manter rodando depois. Agora esses
produtos (e qualquer outro que o operador marcar como "Integração +
mensalidade") têm dois valores:

- **Taxa de integração**: cobrança única, no início (implantação/configuração).
- **Mensalidade de manutenção**: cobrada todo mês a partir do 2º mês.

Ajustado em toda a cadeia: catálogo (`prostec_produtos` ganhou
`valor_manutencao_mensal`), tela de Configurações (rótulo do campo
"Preço" muda pra "Taxa de integração" quando o produto é
"Integração + mensalidade", com campo extra pra mensalidade), prompt
da Iara (catálogo mostra os dois valores separados e ela é instruída a
nunca misturar os dois numa única frase), e proposta (tanto a gerada
automaticamente pela Iara quanto a manual do vendedor — banco,
página pública do cliente e painel do lead mostram os dois valores).
Valores padrão: robô de automação R$ 697 de integração + R$ 197/mês;
CRM R$ 497 de integração + R$ 97/mês — editável na hora que quiser.

## [Fase 224] - Fix: build quebrando por causa de pasta `neotec-os/` duplicada no repo

O deploy quebrou depois da fase 223 com `Module has no exported member
'buscarOfertaProstec'` num arquivo que eu nem tinha tocado. Causa raiz:
existe uma pasta `neotec-os/` inteira dentro do próprio repositório —
uma cópia antiga e desatualizada do projeto (parada na versão 1.163,
bem atrás da atual). O `tsconfig.json` não excluía essa pasta, então
todo `next build` rodava o typecheck do TypeScript em cima dela
também, e qualquer mudança de export no app de verdade (raiz) que essa
cópia velha ainda referenciasse do jeito antigo quebrava o build
inteiro — mesmo o app real estando 100% correto.

**Fix**: `neotec-os` adicionado ao `exclude` do `tsconfig.json`. Não
apaguei a pasta em si (prefiro que você confirme antes de mandar
apagar 700+ arquivos do repo) — mas ela não afeta mais o build.
Recomendo, quando puder, apagar essa pasta de vez (`git rm -r
neotec-os`) pra não arriscar esse mesmo tipo de erro voltar de outra
forma no futuro; ela parece ser um resquício de quando o projeto foi
criado (provavelmente um `create-next-app` que ficou aninhado sem
querer) e não é usada por nada.

## [Fase 223] - Catálogo de produtos da Prostec + bot entra em ação sozinho após busca

Dois pedidos em conjunto: a Prostec vendia só "site" (era a única coisa
configurável), mas a Neotec vende bem mais que isso; e o bot só
começava conversa se alguém clicasse "mandar pra Iara" lead por lead.

- **Catálogo de produtos** (nova tabela `prostec_produtos`, substitui
  a antiga `prostec_oferta` de produto único — que fica no banco sem
  uso, por segurança): site institucional, catálogo digital, robô de
  automação de atendimento (WhatsApp), CRM de vendas e página de link
  na bio. Cada um com preço, forma de pagamento, prazo, incluso/não
  incluso e desconto máximo automático PRÓPRIOS — inclusive suporte a
  cobrança mensal (robô e CRM) além de pagamento único.
- **Iara vendedora de catálogo, não só de site**: prompt reescrito pra
  ela recomendar o produto certo pra cada lead (site pra quem não tem
  presença nenhuma, catálogo digital pra quem manda foto solta de
  produto no WhatsApp, robô pra quem recebe mensagem repetida demais,
  CRM pra quem já vende bem mas perde cliente por desorganização, link
  na bio pra quem só usa Instagram) em vez de empurrar sempre a mesma
  coisa. Novo campo `produto_interesse` na decisão da IA, validado
  contra o catálogo real (nunca aceita um código de produto inventado)
  — usado tanto pra checar limite de desconto do produto certo quanto
  pra gerar a proposta do produto certo.
- **Tela de Configurações**: formulário de oferta única virou um
  catálogo editável (um bloco por produto, com liga/desliga por
  produto).
- **Bot automático após busca**: `executarBuscaProstecAction` agora
  chama a Iara sozinha pra cada empresa nova encontrada (nunca reabre
  contato com empresa já cadastrada), com uma trava de segurança
  configurável (padrão: 15 primeiras-mensagens por execução de busca)
  pra não disparar rajada de mensagem idêntica de uma vez — risco real
  de o WhatsApp marcar o número como spam. Liga/desliga e ajuste do
  limite ficaram na tela de Configurações → WhatsApp da Prostec.

## [Fase 222] - Barra de segmentos na busca da Prostec (em vez de digitar)

Campo "Segmentos separados por vírgula" da tela de Nova Busca virou
uma barra de chips clicáveis (multi-seleção) com a lista já configurada
em Configurações → Segmentos disponíveis (ou a lista padrão, se nada
customizado). Mantido um campo pequeno "Outro segmento" pra digitar algo
fora da lista quando precisar. Contrato com o backend não mudou (ainda
manda string separada por vírgula).

## [Fase 221] - Iara vendedora de verdade + trava de opt-out por engano

Auditoria no prompt comercial e na lógica de "não contatar mais" da
Iara (Prostec), depois de um teste real bloquear um número por uma
objeção comum de venda:

- **Personalidade/tom**: prompt reescrito pra soar humana de verdade
  (frases curtas, contrações naturais, sem linguagem corporativa),
  varia saudação/fechamento, emoji com moderação.
- **Técnica de venda**: agora é orientada a consequência de negócio
  (cliente não te acha no Google, concorrente com site fecha a venda
  que era sua) em vez de vender recurso técnico. Trata objeção
  ("vou pensar", "tá caro", "já tenho Instagram") como parte normal
  da venda, não como motivo pra desistir ou bloquear.
- **Fix real do bug reportado**: nao_contatar (bloqueio PERMANENTE de
  contato) agora só é aceito quando o texto do próprio cliente tem um
  pedido EXPLÍCITO de parar de receber mensagem — validado por regex
  no código, não só confiando na interpretação da IA (mesmo padrão já
  usado pra limite de desconto). "Não tenho interesse" deixou de virar
  bloqueio; vira só "perdido" (pode ser recontatado numa campanha
  futura). Quando a IA acha que é opt-out mas o texto não confirma,
  marca exige_atencao_humana em vez de bloquear sozinha.

## [Fase 220] - Fix: mensagem da Prostec via LID do WhatsApp desaparecia

Caso raro mas real: contato cujo WhatsApp ja migrou pro identificador
interno novo (LID) e cujo mapeamento LID->telefone o WhatsApp nao anexa
na mensagem. O Bridge (corrigido em paralelo) agora tenta resolver via
sock.signalRepository.lidMapping antes de desistir, e manda um campo
`telefoneConfiavel` avisando quando nao conseguiu. `processarMensagemRecebidaIara`
agora recebe esse aviso e, quando nao acha a conversa E o telefone nao
e confiavel, registra uma anomalia em `prostec_anomalias` em vez de
simplesmente ignorar em silencio — a mensagem passa a ficar visivel
pra alguem investigar, mesmo quando o numero real nao pode ser
recuperado automaticamente.

## [Fase 219] - Fix: bot da Prostec (Iara) nao continuava a conversa

Causa raiz encontrada: `prostec_conversas.telefone` era gravado com o
numero BRUTO do Google Places (ex: "+55 34 99999-8888", com espaco e
pontuacao). Quando o lead respondia de verdade, o Bridge mandava o
telefone em digitos puros com "55" na frente (extraido do JID do
Baileys). O `.eq("telefone", telefone)` exato quase nunca batia, entao
`processarMensagemRecebidaIara()` caia no "numero nao e lead da
Prostec - ignora" e retornava sem fazer nada, silenciosamente. Por
isso a Iara mandava a primeira mensagem (isso nao depende de achar a
conversa) mas nunca respondia a segunda mensagem em diante.

Corrigido usando o mesmo padrao ja usado no WhatsApp da loja
(`src/utils/telefone.ts` - `paraFormatoInternacionalBR`):
- `iniciarConversaBot()` normaliza o telefone ANTES de checar opt-out
  e gravar em `prostec_conversas`.
- `processarMensagemRecebidaIara()` normaliza o telefone recebido do
  Bridge antes de buscar a conversa.
- `/api/prostec/whatsapp/mensagem-saida` (deteccao de resposta manual
  pelo celular) tinha o mesmo bug — corrigido igual.
- Migracao `fase219_fix_telefone_prostec_conversas.sql` reformata as
  linhas ja gravadas erradas em `prostec_conversas` e `prostec_opt_out`,
  pra conversas que ja estavam "travadas" voltarem a funcionar sem
  precisar reenviar o primeiro contato.

## [Fase 217] - Pre-Analise de Crediario (formulario publico)

Modulo novo completo, conforme especificacao. NAO e aprovacao de
credito - so triagem inicial que vira notificacao de WhatsApp pro
vendedor continuar o atendimento.

### Decisao de arquitetura importante
O documento sugeria /crediario ou /crediario/pre-analise como URL
publica - mas /crediario ja e usado pelas telas INTERNAS da equipe
(dashboard, propostas, fiadores). Se tornasse /crediario publico,
todas as telas internas ficariam publicas tambem. Usado /pre-analise
como caminho publico (mesmo padrao ja usado pra proposta da Prostec -
/proposta, separado de /prostec).

### Formulario publico (/pre-analise)
12 etapas, uma pergunta ou pequeno grupo por vez, barra de progresso,
mobile-first. Aparelho desejado puxa do catalogo real (categoria
'iphone' em produtos), nunca lista fixa. Entrada/parcela/renda sempre
digitados pelo cliente, nunca faixa. NUNCA pede CPF, RG, documento,
comprovante, foto, dado bancario - exatamente como pedido. Termo de
aceite obrigatorio antes de enviar.

### Envio pro WhatsApp - reaproveitado, nao criado do zero
Usa enviarTexto() que ja existe (integracao Meta Cloud API da loja) -
nunca criou uma integracao de WhatsApp nova so pra isso. Numero de
destino configuravel em Crediario -> Configuracoes. Se o envio falhar,
nunca bloqueia o cadastro (o lead fica salvo mesmo assim, vendedor ve
na tela).

### Indicador interno - nunca aprovacao automatica
Heuristica simples e transparente (soma pontos por sinal positivo:
entrada vs parcela, parcela vs renda, estabilidade profissional, tempo
de moradia, aparelho na troca) -> 🟢 Bom potencial / 🟡 Analise manual /
🔴 Baixo potencial. NUNCA mostrado ao cliente, NUNCA rejeita/aprova
sozinho - so ajuda o vendedor a priorizar.

### Painel administrativo (Crediario -> Pre-analises)
Lista com indicador visivel, WhatsApp/entrada/parcela/renda/status.
Detalhe com todos os campos organizados por bloco, botao de WhatsApp
direto, mudanca de status (8 estados: novo, em_analise,
contatar_cliente, aguardando_documentos, aprovado, reprovado,
venda_fechada, perdido), campo de observacao interna. Link publico com
botao de copiar, pra mandar por WhatsApp/Instagram.

### Seguranca
RLS: qualquer um pode CRIAR (insert publico), ninguem sem cargo de
staff pode LER o que ja foi enviado. Validacao Zod no schema, aplicada
tanto no client quanto de novo no servidor (nunca confia so na tela).
Nao coletado nenhum dado da lista de "nao incluir" do documento (CPF,
RG, documento, comprovante, referencias, dados bancarios).

---

# Changelog - Neotec OS

## [Fase 216] - Impressao de orcamento na Assistencia Tecnica

Investigado: venda ja tinha impressao de orcamento funcionando
direito (BotaoImprimir ja conectado em orcamentos-table.tsx, com
valores). O gap real era so na Assistencia - nao existia nenhuma
forma de imprimir o orcamento do reparo (diagnostico + valor
proposto, ANTES do pagamento).

### O que foi criado
- Novo bloco "Orcamento do reparo" no template de impressao de OS -
  aparece só quando existe valor orçado E o atendimento ainda não foi
  finalizado (nunca aparece junto com o bloco de pagamento final, sao
  momentos diferentes)
- Botao "Imprimir orcamento" no formulario de diagnostico - aparece
  assim que o tecnico salva um valor
- Template atualizado via migracao (replace idempotente, mesmo padrao
  ja usado antes - seguro rodar de novo)

---

# Changelog - Neotec OS

## [Fase 215] - Central de Cadastro: bugs reais de parsing corrigidos

Analisada a lista real do usuario linha por linha - achados varios
padroes que a IA nao tratava direito ainda.

### Bugs de parsing corrigidos (prompt)
- **Porcentagem "orfa"**: linha com varias % mas nem toda % tem cor
  colada do lado (ex: "13 128G 85%90%91%⚪️..."). Antes podia
  confundir/descartar - agora sempre cria item separado por %, cor
  null quando nao tiver emoji colado.
- **Cores agrupadas antes das porcentagens**: padrao diferente do
  intercalado usual (ex: "16 PRO 512G🩶💛90%91%4499") - agora associa
  na ordem (1a cor com 1a %, 2a com 2a).
- **Multiplas cores pra um preco so, sem bateria explicita por cor**
  em linha que na verdade e seminovo (ex: "17 256G 100% ⚪️⚫️4450,0") -
  esclarecido que testa classificacao (seminovo/lacrado) ANTES de
  aplicar a regra de multiplas cores.
- **"1TERA" nao reconhecido como 1TB** - adicionado na instrucao da
  IA E no regex determinista de validacao (memoriaEmGB), que tambem
  so aceitava GB/TB/G/T antes.
- **Texto de observacao no meio da linha** (ex: "tampa traseira
  trocada" entre a bateria e o preco) - reforcado que isso nunca deve
  confundir onde comeca/termina o preco real.

### UI - "Atualizar lista do dia" mais visivel
O recurso de substituir a lista antiga JA EXISTIA
(preverSubstituicaoAction/substituirListaFornecedorAction) e ja
funcionava certo (apaga so seminovo que nao esta na lista nova, zera
so variante de lacrado que nao esta na lista nova, nunca mexe no tipo
que nao apareceu na lista colada, nunca apaga reservado/vendido) -
mas o botao tinha peso visual secundario (outline), fazendo parecer
op-cional/escondido. Renomeado pra "Atualizar lista do dia (substitui
a anterior)", virou botao destructive (mais visivel), e adicionado um
texto explicando a diferenca entre esse e o "Aplicar tudo" (que so
adiciona, nunca remove).

---

# Changelog - Neotec OS

## [Fase 214] - Pagamento misto tambem na Assistencia Tecnica

Mesmo padrao ja usado na venda do PDV (Fase 212), agora pra ordem de
servico.

### O que mudou
- Nova tabela `os_pagamentos` (mesma estrutura de venda_pagamentos)
- "Misto" adicionado como opcao ao finalizar atendimento
- Formulario de detalhamento (quantas formas quiser), soma validada
  em tempo real contra o valor cobrado - nos dois lados (tela e
  servidor)
- Reabrir atendimento agora tambem limpa o detalhamento antigo (evita
  registro velho misturado com o novo ciclo)
- Comprovante de OS corrigido: antes nao tratava "misto" nem
  parcelamento de cartao direito no rotulo - agora mostra "Misto" com
  o detalhamento completo (quanto foi em cada forma), e "Cartao de
  credito - Nx" corretamente

---

# Changelog - Neotec OS

## [Fase 212] - Bug critico: TODA a impressao redirecionava pro login + pagamento misto de verdade

### Bug critico corrigido - /impressao inteiro bloqueado
Achado a partir do link quebrado reportado
(comprovante_aparelho/[id]). Causa raiz: `/impressao` nunca estava na
lista de rotas publicas do middleware - isso significa que TODAS as
paginas de impressao (venda, recibo, OS, orcamento, comprovante)
sempre exigiram login, mesmo sendo links pra COMPARTILHAR com cliente
externo. Corrigido: /impressao e /api/impressao adicionados as rotas
publicas.

### Pagina que faltava - comprovante_aparelho
Alem do bug do middleware, a pagina em si nunca tinha sido construida
- so existia o service (`montarHtmlComprovanteAparelho`), sem
nenhuma rota puxando ele. Criada
`/impressao/comprovante_aparelho/[id]`, mesmo padrao ja usado em
recibo/venda/os.

### Pagamento misto de verdade
"Misto" ja existia como opcao na lista de forma de pagamento do PDV,
mas era so um rotulo - nao tinha como dizer quanto foi em dinheiro,
quanto em Pix, quanto em cartao. Agora:
- Nova tabela `venda_pagamentos` (metodo + valor, varias linhas por venda)
- Selecionar "Misto" no PDV mostra formulario pra adicionar quantas
  formas quiser, com soma validada em tempo real contra o total da venda
- Validado nos dois lados (tela E servidor) - nunca deixa finalizar
  venda com soma que nao bate com o total (tolerancia de 1 centavo
  pra arredondamento)

---

# Changelog - Neotec OS

## [Fase 211] - Frete gratis anunciado em todo lugar (nao so no checkout)

Funcionar de verdade (Fase 210) e uma coisa, aparecer anunciado em
todo lugar que gera confianca e outra - pedido explicito.

### Novo tipo de selo: frete_gratis
A faixa de selos de confianca (ja usada na home, pagina de produto e
lacrado) e configuravel pelo admin em Configuracoes -> Marketing.
Adicionado o tipo novo "Frete Gratis Brasil" - aparece automaticamente
em TODO lugar que essa faixa ja e renderizada, sem precisar editar
pagina por pagina.

Migracao dividida em duas (211a so cria o valor do enum, 211b semeia
o selo) - restricao do Postgres, ALTER TYPE ADD VALUE nao pode ser
usado na mesma transacao que referencia o valor novo.

### Texto desatualizado corrigido
Pagina de lacrado ainda dizia "entrega combinada pelo WhatsApp" - de
antes do checkout ter frete de verdade. Atualizado pra "frete gratis
pra todo o Brasil".

---

# Changelog - Neotec OS

## [Fase 210] - Frete gratis pra todo o Brasil

### Antes
So Araguari e Uberlandia entregavam - qualquer outra cidade do Brasil
era recusada no checkout ("ainda nao entregamos nessa cidade").

### Agora
Adicionada uma regra "nacional" (fallback) em regras_frete - quando o
CEP nao bate com nenhuma cidade especifica configurada, cai
automaticamente nessa regra (grátis, 7 dias uteis). Cidade especifica
continua podendo ter regra propria se um dia quiserem preco/prazo
diferente pra local - a nacional so entra quando nao tem regra mais
especifica pra aquele CEP.

Mantido configuravel (nunca hardcoded) - o mesmo painel de admin que
ja existia (Loja Admin -> Fretes) mostra a nova linha automaticamente,
sem precisar de tela nova.

---

# Changelog - Neotec OS

## [Fase 209] - Checkout: endereco completo via CEP quando for entrega

### Antes
Entrega so tinha uma lista de "regiao" solta configurada no admin -
nenhum CEP, nenhum endereco de verdade era coletado em lugar nenhum.

### Agora
Ao escolher "Entrega", pede CEP primeiro. Busca automatica (ViaCEP,
publico, sem chave de API) preenche rua/bairro/cidade/estado sozinho.
A cidade retornada e comparada com as regioes de frete ja configuradas
- se bater, mostra o preco e libera o resto do formulario (numero,
complemento); se nao bater, avisa que ainda nao entrega naquela
cidade em vez de deixar escolher uma regiao que nao tem nada a ver
com o endereco real informado.

Endereco completo (CEP, rua, numero, complemento, bairro, cidade,
estado) agora e salvo no pedido - migracao fase209 adiciona os campos
em pedidos_loja. Validado nos dois lados (tela E servidor) - nunca
aceita finalizar entrega sem endereco completo.

### Conecta com a auditoria de fraude anterior
Isso e o mesmo ponto que apareceu como risco na auditoria de
seguranca: Mercado Pago exige o endereco de entrega bater com o
cadastrado no comprador pra cobertura em chargeback. Agora pelo menos
existe um endereco de verdade registrado pra comparar - antes nao
tinha absolutamente nada.

---

# Changelog - Neotec OS

## [Fase 208] - Checkout: frete revalidado no servidor, CPF obrigatorio, Portal do Cliente

### Bug de seguranca corrigido - frete manipulavel
Cupom e cashback ja eram revalidados no servidor (nunca confiavam no
navegador) - frete era o UNICO que nao passava por essa mesma
protecao. Um usuario com DevTools conseguia mandar valorFrete: 0 e
pagar sem frete mesmo escolhendo entrega. Corrigido: servidor busca o
valor real em regras_frete pela regiao escolhida, nunca aceita o
valor vindo do cliente. Parametro valorFrete removido de vez das
actions (nao da so pra ignorar, precisa parar de existir, senao
alguem reintroduz o bug sem querer no futuro).

### CPF obrigatorio no checkout
Antes era so "recomendado". Agora obrigatorio (11 digitos), validado
no client E no servidor (nunca confia so na validacao de tela).

### Portal do Cliente - paginas que faltavam
O backend ja existia inteiro (criarAcessoPortal, autoCadastrarCliente,
trocarSenhaPrimeiroAcesso) mas NENHUMA pagina nunca foi construida -
login/cadastro redirecionavam pra rotas que nao existiam. Construido:
/portal/login, /portal/cadastro, /portal/dashboard (historico de
pedidos). Convite de criar conta aparece SO depois do pagamento
aprovado (nunca antes - preserva conversao, decisao deliberada em vez
de forcar login antes do carrinho).

### RLS critico que faltava
Nenhuma policy deixava o cliente logado no portal ver os PROPRIOS
pedidos - o dashboard sempre voltaria vazio mesmo com o codigo certo.
Corrigido com 3 policies novas (pedidos_loja, pedido_loja_itens,
clientes - todas restritas a portal_user_id = auth.uid()).

### Duvida em aberto - preciso que confirme
Nao encontrei em nenhuma migracao visivel onde RLS foi ativado na
tabela `clientes` em si (pode ser de uma migracao bem antiga, fora do
historico acessivel). Rodar `select relrowsecurity from pg_class
where relname = 'clientes';` no Supabase pra confirmar - se vier
"false", e serio (qualquer autenticado leria todo cliente hoje).

---

# Changelog - Neotec OS

## [Fase 206] - Modulo de Crediario completo

Resto do documento original (tudo exceto Contratos, ja entregue na
Fase 205). Escopo enorme, construido de ponta a ponta: cliente ->
analise -> score -> classe -> oferta -> fiador -> aprovacao humana ->
contrato -> parcelas -> cobranca -> pagamento -> dashboard.

### Motor financeiro unico
Uma funcao so (`calcularPlanoCrediario`) calcula diaria, semanal,
quinzenal e mensal - nunca "divide o valor mensal por 4" pra fingir
semanal. Datas reais calculadas uma por uma (mensal avanca de mes
corrido, nunca 30 dias fixos - evita desalinhar o vencimento ao longo
do contrato). Ajuste de centavos sempre na ultima parcela, nunca
escondido.

### Motor de credito
Score Neotec com pesos configuraveis (nunca hardcoded), classes A+
ate E com todos os parametros editaveis pelo admin (score, limite,
entrada, prazo, encargos, fiador obrigatorio, frequencias permitidas).
Cliente negativado NUNCA reprova sozinho por causa disso - so ajusta
condicao (entrada maior), exatamente como pedido.

### Motor de ofertas
Vendedor nunca faz conta - clica, o sistema mostra pra cada aparelho
se ta aprovado, precisa de entrada maior, ou nao disponivel (com
motivo). Reaproveita o modulo de Contratos ja existente (Fase 205)
pra gerar o contrato de verdade quando aprovado.

### Fiador
Entidade propria, analisado separadamente - nunca aprova cliente so
por ter fiador vinculado.

### WhatsApp de Cobranca - numero PROPRIO
Terceiro numero separado (loja, Prostec, e agora Cobranca) - mesma
arquitetura Bridge ja estabelecida. Bot DELIBERADAMENTE limitado: so
5 perguntas conhecidas (parcela/boleto/pix/segunda via/confirmar
pagamento). Qualquer coisa fora disso escala pra humano - inclusive
checagem por palavra-chave ANTES de chamar IA (mais rapido e
confiavel pra detectar "quero negociar", "nao consigo pagar" etc.).
Bot NUNCA aprova, nega, ou negocia - regra nao-negociavel do
documento.

### Pagamento desacoplado
Reaproveitado o Mercado Pago que ja existe na loja (mesma
configuracao, Pix real) - interface pronta pra trocar/adicionar
gateway sem reescrever o resto do modulo.

### Regua de cobranca automatica
Configuravel (D-7/D-3/D-1/D0/D+1/D+3/D+7), conectada no MESMO cron
diario ja existente (Vercel Hobby so permite 2 crons) - nunca manda a
mesma mensagem 2x pro mesmo dia.

### Renegociacao - sempre humano
Acao separada, exige permissao especifica (`crediario.renegociar`) -
bot nunca chega perto disso.

### Permissoes granulares
crediario_permissoes_usuario - aprovar credito e acao DIFERENTE de
ver dashboard, cada uma checada na propria action antes de executar.

### Dashboards
Crediario (carteira, valor contratado, recebido, atraso, exposicao) e
Risco (clientes por classe, taxa de pagamento/atraso, ticket medio,
perda por R$1.000 de carteira).

### Nao implementado (fora do escopo dessa entrega)
- Escada de credito automatica (aumento de limite sozinho) - so o
  historico existe, o AJUSTE automatico de limite fica pra proxima
- Upgrade automatico de aparelho no fim do contrato
- Boleto de verdade (so Pix implementado no provider de pagamento)
- Bureau de credito consultado automaticamente (campo existe, mas
  precisa integrar a API real do Serasa/Boa Vista - hoje o score do
  bureau e informado manualmente na tela de nova analise)

---

# Changelog - Neotec OS

## [Fase 205] - Modulo de Contratos (Neotec Assinatura)

Escopo estrito, conforme pedido: geracao, assinatura, armazenamento,
versionamento e auditoria de contrato. NAO inclui credito, cobranca,
WhatsApp ou pagamento - fica pra entrega separada.

### Achado importante - reaproveitado, nao reinventado
Ja existia um sistema de captura de assinatura em canvas
(CapturaAssinatura + salvarAssinatura, usado em OS/venda) - reaproveitado
direto pro contrato, so estendendo os enums existentes
(tipo_documento_impressao ganhou 'contrato'/'aditivo',
tipo_assinante_documento ganhou 'fiador'/'neotec'). Corrigido de
passagem um rotulo fixo nesse componente ("do tecnico" aparecia pra
qualquer assinante que nao fosse cliente).

### Schema completo (9 tabelas novas)
contratos_modelos (versionado), contratos, contratos_signatarios,
contratos_documentos, contratos_eventos (auditoria), contratos_aditivos,
contratos_termos_entrega, contratos_termos_devolucao,
contratos_termos_aquisicao. Bucket de storage privado proprio
("contratos"), mesmo padrao ja usado pra assinaturas.

Tambem: lojas ganhou razao_social/cnpj/cidade/estado - faltavam pra
popular o contrato sem dado hardcoded.

### Motor de template
Substituicao de {{PLACEHOLDER}} e blocos condicionais
{{SE_FIADOR}}...{{FIM_FIADOR}} / {{SE_OPCAO_AQUISICAO}}...{{FIM_OPCAO_AQUISICAO}}.
Confere se sobrou placeholder nao resolvido antes de gerar - nunca
deixa contrato incompleto sair.

### Modelo provisorio - MARCADO CLARAMENTE COMO RASCUNHO
Seed automatico de um modelo "[MODELO PARA REVISAO JURIDICA - NAO
UTILIZAR EM PRODUCAO]" - pedido explicito do documento, nunca inventa
clausula juridica definitiva. Aviso visivel tambem no PDF gerado e na
tela do contrato enquanto o modelo ativo nao for marcado como revisado.

### Assinatura eletronica - camada desacoplada
Interface SignatureProvider, nao amarrada a nenhum fornecedor
especifico. Hoje so existe o provider "manual" (staff colhe assinatura
via canvas presencial) - quando Clicksign ou outro provedor for
contratado, basta criar a implementacao concreta e trocar no resolver,
sem tocar no resto do modulo.

### Imutabilidade
Documento vira imutavel (nunca mais editavel) automaticamente quando
todos os signatarios necessarios ja assinaram. Qualquer mudanca depois
disso precisa de aditivo novo - nunca sobrescreve o original.

### Telas
/contratos (lista), /contratos/novo (criar), /contratos/[id] (detalhe
completo - condicoes, signatarios, documentos, timeline de auditoria),
/contratos/modelos (editor de template versionado).

### Limitacao conhecida
Formulario de novo contrato pede o UUID do cliente/aparelho colado
manualmente (sem busca visual ainda) - funcional, mas nao e a
experiencia ideal. Proximo passo natural de melhoria.

---

# Changelog - Neotec OS

## [Fase 204] - Evolucao completa da Iara: Fases 1-7 aprovadas (exceto Instagram API)

Implementadas todas as fases do plano de evolucao aprovado, exceto
Instagram API (adiada por decisao explicita).

### Fase 1 - Seguranca e integridade
- Idempotencia no webhook (usa idExterno da Bridge quando disponivel,
  fallback por hash quando nao vier) - nunca mais processa a mesma
  mensagem 2x
- Custo de IA (tokens + R$ estimado) salvo em toda decisao
- Validacao DETERMINISTICA de desconto - a IA agora retorna o
  percentual explicito que esta oferecendo, e o CODIGO confere contra
  o limite real antes de deixar enviar (nunca confia so na IA
  "calcular" sozinha)

### Fase 2 - Visibilidade
- Tela nova `/prostec/decisoes` - o log de decisoes da IA (que ja
  existia no banco desde a Fase 203) agora e visivel, com metricas
  comerciais completas (taxa de resposta/interesse/conversao, ticket
  medio, custo de IA, custo por lead, escaladas pra humano)

### Fase 3 - Configuracao completa
- Segmentos e cidades sugeridas agora vem do banco de verdade (antes
  eram constante fixa no codigo, mesmo ja existindo campo pra isso em
  prostec_settings)

### Fase 4 - Opt-out robusto
- Nova tabela `prostec_opt_out` (por TELEFONE, nao por conversa) -
  bloqueia reentrada de verdade, checado ANTES de iniciar qualquer
  conversa nova

### Fase 5 - Circuit breaker automatico
- Pausa sozinho se: 5+ falhas de IA em 5 minutos, OU taxa de opt-out
  acima do limite configurado nas ultimas 24h
- Aviso visivel na tela de configuracoes quando pausado
  automaticamente, com o motivo exato
- Reativar manualmente limpa a flag de pausa automatica

### Fase 6 - Next Best Action
- Motor DETERMINISTICO (nao e a IA decidindo, e codigo com regra
  fixa) rodando 1x por dia - separado de proposito da decisao em
  texto livre que a Iara ja faz numa conversa

### Fase 7 - A/B Test
- Tela `/prostec/experimentos` - cria experimento com 2 mensagens de
  abertura diferentes, o bot escolhe uma aleatoriamente quando envia
  a primeira mensagem pra um lead novo
- Rastreia enviadas/respondidas/vendidas por variante
- NUNCA declara vencedor com amostra abaixo do minimo configurado

### Reaproveitado, nao mexido
Todo o cron diario ja existente (nao criou rota nova - Vercel Hobby
so permite 2). Tabela de custo por token ja existente na loja (Iara),
duplicada aqui pra nao mexer no arquivo compartilhado.

---

## Instagram API - fica pra depois, por decisao explicita

Nao implementado nessa entrega.

---

# Changelog - Neotec OS

## [Fase 203] - Iara: schema que faltava + oferta + atribuicao de lead

Resolvidos os 4 pontos pendentes da auditoria do Prostec.

### 1. Instagram/WhatsApp da empresa - corrigido
Antes sempre vazio (Google Places nao retorna isso). Agora extrai de
verdade do HTML do site da empresa quando existe (link real de
instagram.com ou wa.me encontrado no proprio site) - nunca inventa,
so usa se achou o link literal. Conectado tambem no calculo de score,
que antes nunca considerava isso.

### 2. WhatsApp real - schema completo
Descoberta importante: ja existia uma versao bem mais sofisticada da
Iara implementada (memoria de conversa, decisao via IA, escalonamento,
proposta automatica) mas SEM a migracao que cria as tabelas que esse
codigo usa - toda chamada real quebraria. Migracao fase203 completa
isso: `prostec_oferta`, `prostec_ia_decisoes`, e todos os campos que
faltavam em `prostec_conversas`/`integracoes_whatsapp_prostec`
(modo_operacao, iara_ativa, propriedade, exige_atencao, etc).

Tambem: formulario de Oferta criado do zero (nao existia UI nenhuma
pra configurar o que a Iara vende - sem isso ela nao tinha preco/
prazo/condicao pra responder). Toggle de Pausar/Ativar Iara adicionado
(a acao ja existia, faltava o botao). Corrigidos 2 `revalidatePath`
que apontavam pra uma pagina fantasma (/prostec/iara).

### 3. Bot mais livre - ja estava construido
A versao encontrada no codigo (`processarMensagemRecebidaIara`) ja e
uma conversa aberta de verdade, guiada por IA com guardrails (nunca
inventa preco, escala pro humano quando foge do limite configurado,
gera proposta automatica quando o cliente pede). So faltava o schema
(resolvido no item 2).

### 4. Atribuicao de lead + distribuicao automatica
Seletor de vendedor na tela do lead (atribuicao manual). Distribuicao
automatica (round robin por carga - pega quem tem MENOS leads ativos
no momento) disparada sozinha quando um lead vira "qualificado",
tanto pela mudanca manual de status quanto pela propria Iara
qualificando via WhatsApp.

---

# Changelog - Neotec OS

## [Fase 202] - Bug real achado: menu da Central da Loja "expulsava" o usuario

### O bug
Investigado o relato "entra numa aba, aperta um botao, sai de la" -
achado na Central da Loja: 8 dos 19 itens do menu interno levavam pra
FORA da secao completamente (pra /estoque, /clientes, /pedidos-loja,
/financeiro, /configuracoes), fazendo a sidebar da Central da Loja
sumir sem nenhum aviso claro - so uma setinha bem discreta (↗) que
era facil de nao perceber.

### Corrigido
Menu da Central da Loja reorganizado em 2 blocos visualmente
separados:
- "Central da Loja" - so paginas que realmente vivem dentro dessa
  secao (Dashboard, Analytics, Marcas, Colecoes, Cupons, Avaliacoes,
  Fretes, SEO) - clicar aqui NUNCA tira voce do contexto
- "Ferramentas relacionadas" - separado por linha, com aviso de texto
  explicito ("essas telas ficam em outra area - ao clicar, voce sai
  da Central da Loja") e icone de seta mais visivel

Tambem removidas 3 entradas duplicadas que apontavam pro mesmo lugar
com nomes diferentes (Categorias/Promocoes/Estoque todos iam pra
/estoque).

### Menu principal tambem reorganizado
"Neotec Prostec" (negocio completamente diferente - venda de site,
nao celular) estava misturado dentro do grupo "Operacao" da loja de
celular - virou grupo proprio. Itens da loja virtual (Central da
Loja, Analytics da Loja, Pedidos da Loja) que estavam espalhados
dentro de "Operacao" agora tem grupo proprio "Loja Virtual" - fica
mais facil de achar e entender o que e o que.

---

# Changelog - Neotec OS

## [Fase 202] - Iara: correcao de arquitetura + motor conversacional real (parcial)

### Auditoria (Fase 1 do prompt) - achado critico
O WhatsApp da Prostec (Fase 201) foi construido com Meta Cloud API
oficial - a loja usa Bridge externo + Baileys (QR Code). Corrigido
pra usar a MESMA arquitetura, como pedido explicitamente:
- `integracoes_whatsapp_prostec` ganhou os campos certos (qr_code,
  session_id, modo_operacao, iara_ativa) via ALTER (nunca DROP -
  mantendo o padrao de migracao sempre aditiva deste projeto)
- Provider reescrito pra falar com um Bridge PROPRIO da Prostec
  (`WHATSAPP_PROSTEC_BRIDGE_URL`/`WHATSAPP_PROSTEC_BRIDGE_SECRET`) -
  precisa de uma SEGUNDA instancia do mesmo software de Bridge
  rodando, conectada a um numero diferente
- 3 rotas novas espelhando o padrao da loja: /qr, /status, /mensagem

### Iara - motor conversacional real (substitui o bot scripted)
- Nao e mais maquina de estado fixa - cada mensagem manda o CONTEXTO
  COMPLETO pra IA (empresa, score, oportunidade, historico da
  conversa, etapa do CRM) e recebe de volta resposta natural +
  decisao estruturada em JSON
- Oferta comercial centralizada (`prostec_oferta`) - unica fonte de
  verdade de preco/condicao, a Iara nunca inventa numero
- Limite de desconto configuravel - pedido fora do limite pausa a
  automacao e escala pro operador ANTES de responder qualquer coisa
- Log de decisao (`prostec_ia_decisoes`) - auditavel, "por que a Iara
  fez isso"
- Propriedade da conversa (ai/human/paused) - nunca duas respostas
  simultaneas. Vendedor manda mensagem manual = assume automatico.
  Botao de devolver pra Iara
- Memoria persistente por conversa (resumo, ultima intencao, proxima
  acao, objecoes) - nunca so a ultima mensagem
- Trava de seguranca: limite de mensagens por hora (detecta loop),
  campo nao_contatar (opt-out respeitado de verdade)
- 3 modos de operacao: teste (nunca envia de verdade), piloto,
  autonomo - modo teste JA IMPLEMENTADO no codigo, nao so na UI

### Reaproveitado, nao duplicado (como exigido)
CRM, propostas, score, autenticacao, cron - nada disso foi tocado
ou duplicado. So o "cerebro" da conversa mudou.

---

## Bloqueio real (nao e falta de credencial - e infraestrutura)
Precisa de uma SEGUNDA instancia do processo de Bridge (o mesmo
software Baileys que a loja usa) rodando em endereco separado. Isso
e infraestrutura de servidor (nao e so uma variavel de ambiente) -
fora do que consigo provisionar por aqui.

## Nao implementado ainda (escopo do prompt e muito maior que uma sessao)
Fila de prospeccao assincrona, tela de historico de score, aba "Iara"
central dedicada, dashboard com abas dinamicas por contador, secao
"precisa da minha atencao" agregada no dashboard principal,
analytics avancado (conversao por segmento/horario/abordagem),
estrutura de experimentos A/B, follow-up verdadeiramente contextual
(hoje ainda e por tempo fixo 1/3/7 dias, a Iara ainda nao decide
follow-up dinamicamente).

## Nao testado
Todo o fluxo depende do segundo Bridge existir de verdade - nao
testado em producao.

---

# Changelog - Neotec OS

## [Fase 201] - WhatsApp + Bot SDR da Prostec (peca final da visao)

Ultimo grande gap da auditoria vs. o documento de visao. Numero
PROPRIO da Prostec - nunca compartilhado com o WhatsApp da loja
(publicos completamente diferentes: cliente final vs lead B2B).

### Infraestrutura nova
- `integracoes_whatsapp_prostec` - config propria (phone_number_id,
  access_token), completamente separada de `integracoes_whatsapp` (loja)
- `prostec_conversas` / `prostec_mensagens` - espelham a estrutura ja
  usada na loja, mas vinculadas a `prostec_leads`, nao a `clientes`
- Webhook proprio: `/api/prostec/whatsapp/webhook` - verify token e
  app secret proprios (`WHATSAPP_PROSTEC_VERIFY_TOKEN` /
  `WHATSAPP_PROSTEC_APP_SECRET`), nunca o mesmo endpoint da loja

### Bot SDR - segue o roteiro exato do documento
Abertura -> confirma responsavel -> pergunta se tem site -> apresenta
oportunidade -> qualifica -> passa pro vendedor. O bot NUNCA tenta
vender sozinho (regra explicita do documento) - so qualifica e
entrega pronto. Usa a MESMA infraestrutura de IA ja existente
(configuracoes_ia / Anthropic-OpenAI-Gemini) so pra CLASSIFICAR a
resposta do lead (positivo/negativo/incerto) - se a IA falhar ou ficar
incerta, nunca decide sozinho, deixa pro vendedor ver a conversa.

### Inbox
Central de conversas propria da Prostec - lista + chat, mostra se e o
bot ou um vendedor conduzindo, "Assumir conversa" a qualquer momento,
atualiza sozinho a cada 8s (sem precisar de infraestrutura de
realtime nova).

### Handoff automatico
Quando o lead responde positivo na etapa final, o bot desliga sozinho
(bot_ativo = false), lead vira "qualificado" + temperatura "quente",
e gera atividade no feed do dashboard pro vendedor ver.

---

## Status final vs. o documento de visao original

Com essa entrega, TODAS as pecas principais do documento foram
construidas: prospeccao real, score, CRM, pipeline visual, dashboard,
follow-up automatico, metas, ranking, propostas rastreaveis, WhatsApp
com bot SDR qualificando sozinho.

### Ainda fora do escopo (deliberadamente, menor prioridade)
- Analise de conversa por IA pos-atendimento (sentimento, objecao,
  probabilidade de fechamento) - o bot QUALIFICA, mas nao faz analise
  retrospectiva ainda
- Distribuicao automatica de leads entre vendedores (round robin /
  por desempenho) - hoje e manual
- Campanhas com metricas proprias por campanha
- Modulo de clientes/onboarding pos-venda (briefing, projeto, entrega)
- Rebranding pra "Nexora" (decisao de negocio, nao tecnica - nao
  aplicada)

### Antes de usar de verdade
1. Precisa criar um App novo no Meta for Developers, numero de
   WhatsApp Business PROPRIO da Prostec (nao o da loja)
2. Configurar o webhook no painel da Meta apontando pra
   `/api/prostec/whatsapp/webhook`
3. Preencher phone_number_id + access_token em Prostec ->
   Configuracoes -> WhatsApp da Prostec
4. Adicionar as variaveis de ambiente `WHATSAPP_PROSTEC_VERIFY_TOKEN`
   e `WHATSAPP_PROSTEC_APP_SECRET` no Vercel

### Nao testado (mesma ressalva de sempre)
Todo o fluxo de bot/WhatsApp depende de credenciais reais da Meta que
nao tenho acesso pra testar em producao. Recomendo fortemente um teste
controlado (1 numero de teste, 1 lead de teste) antes de usar com
lead real.

---

# Changelog - Neotec OS

## [Fase 200] - Prostec: pipeline visual, dashboard completo, metas/ranking, propostas rastreaveis, follow-up automatico

Grande expansao do Prostec, comparado contra o documento de visao
completo (Nexora Sales OS). Rebranding NAO aplicado (usuario decidiu
manter Neotec Prostec por enquanto).

### Pipeline novo (alinhado com a visao)
Trocado o pipeline anterior (10 status genericos) por um mais proximo
do documento: Novo -> Contatado -> Qualificado -> Reuniao -> Proposta
-> Negociacao -> Fechado, com Perdido (sempre com motivo obrigatorio -
Preco, Sem interesse, Ja possui fornecedor, Ja possui site, Nao
respondeu, Momento inadequado, Concorrente, Outro). Leads existentes
migrados pro pipeline novo automaticamente.

### Pipeline visual (kanban)
Quadro com as 7 colunas do funil, mover lead entre colunas direto (sem
arrastar - por botao de seta, dado o tempo).

### Dashboard completo
Funil visual (barra por etapa), atividade recente (feed automatico -
lead criado, status mudou, venda, proposta), aviso de follow-up
atrasado/hoje/proximo.

### Metas e Ranking
Meta mensal por vendedor (editavel direto na tabela), ranking com
podio (🏆🥈🥉) ordenado por faturamento do mes, barra de progresso.

### Propostas rastreaveis
Gerar proposta -> link publico (sem login) -> cliente abre, ve
produto/valor/pagamento, aceita ou recusa. Sistema registra quantas
vezes abriu, quando abriu primeiro/ultimo, e status muda sozinho
(enviada -> visualizada -> aceita/recusada). Aceitar move o lead
automaticamente pra negociacao.

### Follow-up automatico (dia 1/3/7 depois de proposta)
Reaproveita o MESMO cron diario que ja existia (nao criou rota nova -
Vercel Hobby so permite 2 crons). Gera lembrete automatico nos dias
1/3/7 sem resposta, com a mensagem sugerida do documento. Dia 15,
registra atividade de "considerar nutricao" (nao move sozinho, fica a
criterio do vendedor).

### Atividades - feed automatico
Toda acao importante (lead criado, status mudou, venda, proposta
enviada/respondida) agora gera uma linha no feed de atividades,
alimentando o dashboard.

---

## ❌ Ainda NAO construido (maior gap da visao)

**WhatsApp + Bot SDR com IA** - o coracao da visao do documento (secoes
6, 8, 9, 13). Nao construi isso nessa entrega porque:
1. Precisa de um numero de WhatsApp PROPRIO da Prostec (nao pode
   misturar com o numero da loja - cliente de loja e lead B2B sao
   publicos completamente diferentes)
2. E o modulo de maior complexidade isolada (webhook, IA qualificando
   sozinha, handoff bot->vendedor, inbox compartilhada) - merece uma
   entrega dedicada, nao "encaixado" no fim de uma sessao ja enorme

Tambem nao construidos: analise de conversa por IA (depende do
WhatsApp existir primeiro), campanhas com metricas por campanha,
modulo de clientes/onboarding pos-venda.

---

# Changelog - Neotec OS

## [Fase 199] - CRITICO: estoque zerado continuava aparecendo disponivel no site

### O bug real
Depois de "substituir lista" no Central de Cadastro (zera o estoque
que sumiu da lista nova), o SQL fazia certo - conferido de novo, o
`quantidade > 0` ja estava la desde a Fase 147. O problema era cache:
nenhuma pagina da loja tinha configuracao explicita de revalidacao, e
o Next.js pode cachear paginas dinamicas (como
`/loja/lacrados/[modelo]`) de forma independente do
`revalidatePath("/loja", "layout")` que ja era chamado depois de
substituir a lista - explicando por que item zerado continuava
aparecendo disponivel por um tempo.

### Corrigido
`export const revalidate = 0` adicionado nas 6 paginas publicas que
mostram estoque - nunca mais cache, sempre busca direto do banco:
- Catalogo de iPhone lacrado
- Catalogo de Android
- Pagina individual de lacrado
- Categoria generica (produtos)
- Produto individual (seminovo)
- Home (vitrine de destaque)

Trade-off honesto: isso deixa essas paginas um pouco mais lentas (sem
cache = consulta ao banco toda vez), mas pra informacao de estoque, e
melhor mais lento e certo do que rapido e errado.

---

# Changelog - Neotec OS

## [Fase 198] - Frete/entrega no checkout (item 4 da auditoria CRO)

O ultimo item pendente da auditoria - frete configurado no admin
(`regras_frete`), nunca usado no checkout.

### Descoberta que simplificou tudo
Nao e um calculo por CEP - e uma lista simples de CIDADE + valor +
prazo, ja configuravel pelo admin. Isso tornou a implementacao bem
mais segura de fazer numa unica entrega.

### Implementado
- Seletor no checkout: "Retirar na loja" (gratis) + as regioes
  cadastradas, mesmo bloco (confirmado com o usuario antes de
  implementar)
- Frete somado ao total corretamente (depois de cupom/cashback, antes
  da cobranca final)
- Servidor SEMPRE recalcula o valor final do zero (nunca confia no
  frete que veio do navegador) - mesmo padrao ja usado pra cupom e
  cashback
- `pedidos_loja` ganhou 3 campos novos pra guardar o que foi
  escolhido (tipo_entrega, regiao_entrega, valor_frete)
- Leitura publica liberada em `regras_frete` (so linhas ativas -
  nunca vaza configuracao desativada)

### Nao testado (mesma ressalva de sempre)
Nao testei em producao - recomendo forte testar os 2 fluxos de
pagamento com frete selecionado antes de confiar 100%.

---

# Changelog - Neotec OS

## [Fase 197] - Auditoria CRO do checkout + implementacao dos itens de maior impacto

Auditoria completa do fluxo produto -> carrinho -> checkout -> pagamento
-> pedido, sem alterar nada ate mapear tudo. Achados classificados por
gravidade, implementados os de maior impacto.

### 🔴 Critico - implementado
- **Zero verificacao de estoque real** antes de cobrar - cliente podia
  pagar por aparelho ja vendido por outra pessoa, ou quantidade de
  produto que nao existia mais. Corrigido: confere estoque de verdade
  ANTES de qualquer cobranca, com mensagem clara se nao tiver mais.
- **Zero imagem de produto** no carrinho/checkout - ItemCarrinho nem
  tinha campo de foto. Corrigido: miniatura em todo lugar (carrinho,
  resumo do checkout), propagada dos 3 pontos de "adicionar ao
  carrinho" (produto, aparelho, lacrado).

### 🟠 Alto - implementado
- **Zero rastreamento de funil de checkout** - so existia pageview/
  add_to_cart. Adicionado checkout_view, checkout_started,
  payment_selected, payment_success, payment_failed - reaproveitando a
  MESMA infraestrutura ja existente (Fase 183), sem inventar
  plataforma nova.

### 🟠 Alto - NAO implementado (fora do escopo seguro pra essa entrega)
- Frete configurado no admin (`regras_frete`) nunca usado no checkout.
  Nao implementei calculo de frete agora porque isso e uma decisao de
  arquitetura maior (like como CEP entra, como a tabela de regras
  mapeia praticamente) que merece conversa dedicada antes de mexer -
  prefiro nao arriscar inventar uma logica errada.
- Mensagem de erro do Mercado Pago pode vazar termo tecnico (ja existe
  extracao de mensagem em erro.utils.ts, mas nao traduz termos como
  "cvc_invalid" pra portugues) - nao fiz tradução completa por nao
  conseguir listar todos os codigos possiveis sem testar em producao.

### 🟡 Medio - implementado
- Bloco de "retirada gratis na loja ou combinamos a entrega" + selo
  de "pagamento seguro" logo no topo do checkout - informacao que so
  existia solta em outras paginas, nunca dentro do proprio checkout.
- Link discreto de "fala com a gente no WhatsApp" no rodape do resumo
  - nunca tira o cliente do checkout sozinho, so oferece a saida.

### Nao testado (regra 27 do prompt - nao fingir que testou)
Nao consegui testar pagamento real (Pix/cartao) nem verificacao de
estoque em producao - sao integracoes que dependem de ambiente live
(Mercado Pago, banco real). Testei apenas: balanceamento de codigo,
imports corretos, tipos consistentes. Recomendo fortemente testar
manualmente os 2 fluxos de pagamento reais antes de confiar 100%.

---

# Changelog - Neotec OS

## [Fase 196] - CRITICO: venda parcelada no cartao cobrava o valor a vista

### O problema (achado real, com impacto financeiro)
Confirmado: em toda venda parcelada pelo checkout, o valor cobrado de
verdade no Mercado Pago era o mesmo valor a vista (Pix) - nao importa
se o cliente escolhia 1x ou 12x. A loja estava absorvendo o custo do
parcelamento sozinha em toda venda no cartao parcelado, sem nenhum
acrescimo repassado.

### Causa
O checkout passava um valor fixo (`transaction_amount`) direto pro
Mercado Pago, sem nunca consultar o motor de precificacao que JA
EXISTE e ja calcula certo o valor de cada parcela (o mesmo usado pra
mostrar parcelamento na pagina de produto) - so nunca foi conectado no
fluxo de pagamento de verdade.

### Corrigido
Antes de cobrar, o servidor agora recalcula o valor real pra aquele
numero especifico de parcelas usando o motor ja configurado
(Configuracoes -> Financeiro -> Parcelamento) - nunca mais cobra o
valor a vista pra parcelamento maior que 1x.

### Tambem adicionado
Aviso no checkout avisando o cliente que parcelamento pode ter
acrescimo - evita susto/reclamacao, ja que o Mercado Pago pode mostrar
um preview diferente do valor final durante a escolha da parcela.

### Recomendacao urgente
Verificar no painel do Mercado Pago se ha configuracao de
"parcelamento sem juros" no nivel da CONTA (fora do codigo) que possa
estar sobrepondo isso - vale conferir com o suporte do Mercado Pago
tambem, ja que esse e o unico ponto que eu nao consigo verificar
diretamente pelo codigo.

---

# Changelog - Neotec OS

## [Fase 193] - Ultimos 3 pontos da migracao: tokens de fundo/borda unificados

### Item 1 - ja resolvido na correcao anterior
Import de Button confirmado presente.

### Item 2 - hex duplicado trocado pelos tokens do sistema
5 arquivos, 8 ocorrencias: bg-[#FAFBFC] -> bg-card, border-black/[0.06]
-> border-border. adicionar-ao-carrinho.tsx tambem ganhou borda que
nao tinha nenhuma antes (bg-card sozinho, sem borda, ficava sem
contorno definido).

### Item 3 (opcional, aplicado) - token sidebar reaproveitado
Achado um detalhe melhor que o sugerido: `sidebar.active` (#1C2030) e
IDENTICO ao hex usado no gradiente do BlocoTradeIn, nao so "proximo"
como o sidebar.hover mencionado no pedido. Trocado for from-[#0B0D12]
to-[#1C2030] -> from-sidebar to-sidebar-active (par exato, sem perda
de precisao de cor). BlocoAssistencia: bg-[#0B0D12] -> bg-sidebar.
Confirmado que esse padrao de nome de classe ja e usado em varios
lugares do sistema (sidebar, login), nao e invencao nova.

---

# Changelog - Neotec OS

## [Fase 192] - Loja migrada pro kit compartilhado + padrao de design documentado

Prompt final de 3 fases, todas concluidas. So tratamento visual - nenhum
texto, rota ou logica de negocio mudou (confirmado com grep antes de
empacotar). Props do CardPaymentBrick/PixPagamento intactas.

### FASE 0 - Padrao definido
Token `text-section-title` (28px) criado no Tailwind config, aplicado
nos 17 titulos de secao reais da loja. Nao sobrescrevi `text-2xl`
global de proposito - afetaria 6 lugares do painel administrativo
fora da loja, que nao fazia parte do escopo.

### FASE 1 - Kit estendido e loja inteira migrada
**Button**: variant `whatsapp`, size `xl`, prop `pill`, prop `loading`
(spinner + disabled automatico + loadingText opcional).
**Card**: prop `radius="loose"` (o raio maior ja usado na loja).

Migrados: loja-header, produto-card, adicionar-ao-carrinho, bloco-hero,
blocos-simples, carrinho/page.tsx, checkout/page.tsx (por ultimo, com
cuidado extra - fluxo de pagamento real).

### FASE 2 - Correcoes pontuais
- #1 hierarquia do nome do produto (text-sm -> text-base)
- #2 hero sem imagem mais baixo (py-20 em vez de aspect-ratio forcado)
- #3 espacamento do resumo do pedido (grupos com py-2 consistente,
  Total isolado com borda+padding maior)
- #5/#6 todo text-[Npx] arbitrario trocado pela escala (text-xs/text-sm)
  em produto-card, adicionar-ao-carrinho, badges-e-economia, bloco-hero,
  carrinho, checkout
- #10 overlay do hero mais escuro (via-black/10 -> via-black/25)

### Confirmacao final
Nenhum <button>/<input> manual restante nos arquivos migrados, exceto
o checkbox de cashback no checkout (Checkbox nao fazia parte do escopo
do kit pedido na Fase 1).

---

# Changelog - Neotec OS

## [Fase 191] - 5 correcoes visuais (contraste + estados) na loja

Todas aplicadas so no tratamento visual - nenhum texto, rota ou logica
de negocio mudou.

### 1. Contraste - tokens success/warning
Adicionado `success-text` (#0F7A3D) e `warning-text` (#B45F04) no
Tailwind - versao mais escura, so pra TEXTO pequeno (abaixo de 24px
regular / 18.7px bold, que precisa de 4.5:1 pelo WCAG AA). Token
original mantido intacto pra icone e fundo tintado (so precisam de
3:1). Aplicado em 4 arquivos: badges-e-economia, destaque-preco (o
valor principal em 3xl ficou com o token original, corrigido so o
'no Pix' e os textos menores), checkout, adicionar-ao-carrinho
(corBateria).

### 2. Contraste - copyright do rodape
`text-muted-foreground/70` (contraste ~2.8:1, falhava) trocado pra
`text-muted-foreground` (~4.8:1).

### 3. Estados - foco de teclado
Todo botao/input criado a mao (fora do kit Button/Input) ganhou
`focus-visible:ring-2` - navegacao por teclado agora funciona em loja-
header, produto-card, adicionar-ao-carrinho, checkout e carrinho (15+
elementos no total).

### 4. Estados - opacidade do disabled unificada
3 valores diferentes pro mesmo estado (opacity-40, opacity-60,
opacity-50) unificados pra opacity-50 em todo lugar.

### 5. Estados - erro por campo no formulario
Checkout e carrinho agora marcam qual campo especifico falhou
(borda vermelha + aria-invalid) quando nome/telefone estao vazios -
sem remover a mensagem de texto que ja existia, so reforcando.
Logica de validacao (validarDados/handleFinalizarWhatsapp) nao foi
alterada, so passou a registrar quais campos estao invalidos.

---

# Changelog - Neotec OS

## [Fase 190] - Motor de prospeccao real portado - Google Places funcionando

Comparei a versao nova do zip com a que ja tinha portado - mesma
versao, mas usei pra portar o que faltava de verdade: o motor de
busca completo.

### Motor portado 1:1 do Prospector original
- Busca real no Google Places API (Text Search, por segmento)
- Analise real do site de cada empresa (fetch HTTP de verdade,
  verifica HTTPS, responsividade, botao WhatsApp, formulario, CTA,
  SEO basico) - nunca inventa dado, o que nao da pra confirmar fica
  null
- Pontuacao configuravel (0-100) com os pesos reais originais
- Geracao de "razoes" (por que e oportunidade) e sugestao de
  abordagem personalizada por empresa
- Deduplicacao (mesmo telefone/site/nome+cidade vira atualizacao, nao
  duplica)

### Bug achado e corrigido: status errados
Portei errado da primeira vez - usei 5 status simplificados
(novo/em_contato/negociando/vendido/perdido) quando o sistema real
tem 10 (novo, contato_realizado, nao_atendeu, retornar_depois,
interessado, proposta_enviada, negociacao, venda_fechada,
sem_interesse, numero_invalido). Corrigido em todo lugar - schema,
interface, e dado que ja tinha sido criado com o status errado foi
migrado pro certo.

### Tela "Nova busca" conectada
Botao no dashboard do Prostec - informa cidade, UF, segmentos e
quantidade, dispara a busca real.

### Aviso de performance
Analisar o site de cada empresa (fetch real) e sequencial, uma por
uma - buscas grandes podem demorar bastante e esbarrar no limite de
tempo do Vercel. Recomendado comecar com quantidade baixa (15-20) pra
testar.

---

# Changelog - Neotec OS

## [Fase 189] - Cadastro de equipe e de empresa manual

Achado ao responder sua pergunta: nunca existiu uma tela de
"cadastrar funcionario" no Neotec OS inteiro - sempre foi feito direto
no Supabase. Corrigido, e junto o cadastro manual de empresa no
Prostec.

### Equipe (`/configuracoes/equipe`) - tela nova
Lista todo mundo com conta de acesso (qualquer cargo) e permite criar
uma conta nova - escolhe nome, e-mail e cargo (inclusive
vendedor_prostec). Gera senha provisoria, mesmo padrao ja usado pra
investidor/indicador.

### Cadastrar empresa manual no Prostec
Empresas (`/prostec/empresas`) agora tem botao "Cadastrar empresa" -
nome, categoria, cidade, contato. Ja cria com um lead na etapa "novo"
junto, pronto pra trabalhar.

### Sobre a chave de API que voce configurou
Isso ainda nao esta conectado a nenhuma tela - a BUSCA automatica de
empresas (o motor de prospeccao que usaria essa chave pra vasculhar
Google Places etc) ainda nao foi construida. Por enquanto, cadastro e
manual mesmo.

---

# Changelog - Neotec OS

## [Fase 188] - Prostec completo (fase 2 finalizada)

Todas as telas que faltavam da lista anterior, construidas.

### Empresas (`/prostec/empresas`)
Lista completa de toda empresa prospectada (nao so as que tem lead
ativo) - nome, cidade, categoria, contato, score, link pro lead
quando existe.

### Detalhe do lead (`/prostec/leads/[id]`)
- Dados completos da empresa
- Registrar contato (ligacao/whatsapp/email/outro + resultado)
- Agendar follow-up (com conclusao)
- Notas
- Historico completo de mudanca de status

### Configuracoes (`/prostec/configuracoes`)
Faixas de temperatura (score minimo quente/morno), parametros padrao
de prospeccao (raio, quantidade), comissao e valor de venda padrao,
segmentos e cidades sugeridas.

### Comissoes (`/prostec/comissoes`)
Relatorio por vendedor - vendas fechadas, faturamento gerado,
comissao total acumulada.

### Navegacao conectada
Dashboard principal agora tem links pras 3 telas novas. Nome da
empresa na lista de leads agora e link pro detalhe completo.

### Ainda fora do escopo
So o motor de PROSPECCAO em si (buscar empresas novas via API
externa/Google Places etc) - isso depende de credenciais de API que
precisam ser configuradas separadamente, e webscraping/analise de site
automatizada. O resto do sistema (gestao de leads ja existentes,
CRM completo, vendas, comissao, configuracao) esta pronto e
funcional.

---

# Changelog - Neotec OS

## [Fase 187] - Neotec Prostec fundido - nucleo operacional (fase 2)

### Banco de dados
13 tabelas do Prospector portadas, prefixadas `prostec_` (nunca
colide com nada existente). Tabela `users` do Prospector NAO foi
portada - login agora e o mesmo `usuarios` do Neotec OS (cargo
`vendedor_prostec`), todos os FKs que apontavam pra ela agora apontam
pra `usuarios`.

### Separacao total entre os dois times (pedido explicito)
RLS: vendedor_prostec so ve/mexe em dado `prostec_*`, nunca dado da
loja. Vendedor/tecnico/caixa da loja nunca veem nada da Prostec.
Admin/gerente veem os dois lados (supervisao). Middleware bloqueia
navegacao cruzada - vendedor_prostec tentando acessar `/clientes` ou
qualquer coisa da loja e redirecionado de volta pro `/prostec`
automaticamente.

### Nucleo operacional construido
- Dashboard: total de leads, leads quentes, vendas do mes,
  faturamento do mes, comissao do mes
- Lista de leads ordenada por pontuacao de oportunidade, com
  temperatura (quente/morno/frio), dados da empresa, sugestao de
  abordagem
- Mudar status do lead (com historico registrado automaticamente)
- Registrar venda -> calcula e grava a comissao junto, na hora

### Ainda nao portado (proxima entrega)
- Motor de PROSPECCAO em si (buscar empresas novas) - depende de
  chaves de API externas que precisam ser configuradas separadamente
- Tela de Empresas (lista completa, nao so as que viraram lead)
- Detalhe completo do lead (contatos, notas, follow-ups agendados,
  historico de status)
- Configuracoes (pesos do score, segmentos, cidades sugeridas)
- Relatorio de comissao por vendedor

---

# Changelog - Neotec OS

## [Fase 186] - Login proprio pra investidor e indicador (fase 1 do pedido)

Investidor e indicador nunca tinham login proprio - so existiam como
registro que a equipe gerenciava. Agora tem.

### O que foi construido
- 3 cargos novos: `vendedor_prostec`, `investidor`, `indicador`
- Vinculo entre conta de login e o registro ja existente
  (usuarios.investidor_id / indicador_id)
- RLS restrito - investidor/indicador logado SO ve os proprios dados
  (proprio saldo, proprios aparelhos/indicacoes) - nunca dado de outro
  investidor/indicador, nunca dado interno da loja
- Middleware bloqueia investidor/indicador de navegar pra qualquer
  outra area do sistema (redireciona pro proprio painel)
- Painel `/investidor`: saldo, capital aplicado/livre, lucro,
  aparelhos no estoque, historico de movimentacao
- Painel `/indicador`: saldo, quem foi indicado (venda ou
  assistencia) com status de cada uma, historico de movimentacao
- Botao "Dar acesso de login" na tela de detalhe do investidor - gera
  senha provisoria, mesmo padrao ja usado no Portal do Cliente

### Pendente - conectar o mesmo botao na tela de indicadores
Nao achei uma tela de detalhe de indicador tao desenvolvida quanto a
de investidor (so tem card de dashboard + botao de criar) - o
componente de dar acesso ja existe e funciona pros dois tipos, so
falta conectar visualmente do lado indicador.

### Prostec (fusao completa) - AINDA NAO FEITO
Analisei o zip - e um sistema completo e separado (prospeccao B2B de
site, com companies/leads/scoring/vendas/comissao proprios). Fundir
de verdade dentro do Neotec OS (como voce confirmou que quer) e um
projeto do tamanho de uma fase inteira por si so - trazer o schema,
adaptar a autenticacao dele pra usar a do Neotec OS, portar as telas.
Nao tentei fazer isso "no meio" dessa entrega pra nao arriscar
misturar duas coisas grandes e quebrar as duas. Fica pra proxima
entrega dedicada.

---

# Changelog - Neotec OS

## [Fase 184] - Corrigido: venda do PDV contando como venda do site

### Bug critico achado
Analytics de Loja mostrava vendas que "o site nao fez" porque a
consulta usava a tabela `vendas`, que mistura venda presencial (PDV) e
venda online sem NENHUMA forma de diferenciar - o checkout online cria
a venda mas nunca guarda referencia de volta pro pedido da loja.

### Corrigido
Todas as metricas de venda/faturamento (resumo principal, atividade
recente, produtos em destaque) agora usam `pedidos_loja` (status
concluido) em vez de `vendas` - essa tabela E especificamente do site,
nao mistura com PDV. Numero deve bater certo agora com o que realmente
vendeu pelo site.

## [Fase 184] - iPhone Lacrado na home

Bloco de categorias da pagina inicial nao mostrava "iPhone Lacrado"
(so iPhone/Apple Watch/iPad/Mac/Acessorios) - a categoria lacrado tem
rota propria (`/loja/lacrados`), diferente do padrao generico de
categoria, entao nao entrava na lista automatica. Adicionado como
primeiro item do bloco, com link certo pra rota dedicada.

## [Fase 184] - Painel "ao vivo" de verdade

Antes so 2 partes atualizavam sozinhas (online agora a cada 15s,
atividade recente a cada 20s) - o resto (visitantes, visualizacoes,
carrinhos, vendas, faturamento, produtos, origem) so carregava uma vez
ao abrir a pagina. Agora a pagina inteira atualiza a cada 30s enquanto
estiver aberta, sem precisar recarregar manual.

---

# Changelog - Neotec OS

## [Fase 183] - Analytics da Loja Virtual - V1 completa

Construido do zero - nao existia NENHUM rastreamento de trafego antes
(confirmado por busca completa no schema).

### O que foi analisado antes de comecar (pedido explicito)
- Tabelas existentes: nenhuma de trafego/visitante. Vendas e pedidos
  ja existentes foram REAPROVEITADOS pro lado financeiro (nao duplica
  dado).
- Pagina `/analytics` ja existente (financeiro/lucro) - MANTIDA
  intacta, nao foi tocada. O novo Analytics de Loja fica em rota
  separada (`/loja-admin/analytics`), evita confusao entre os dois.

### Infraestrutura nova (2 tabelas)
- `loja_sessoes` - um visitante = uma sessao (UID gerado no navegador,
  sem cookie cross-site, sem dado pessoal). Base pra "online agora",
  visitantes por periodo, e origem.
- `loja_eventos` - pageview e add_to_cart, vinculado a produto/
  aparelho quando aplicavel.

### Rastreamento client-side
Provider novo no layout da loja - gera sessao, detecta origem
(Instagram/Google/WhatsApp/Meta Ads/direto) so na primeira visita,
manda pageview a cada navegacao, ping de presenca a cada 1 min. Nunca
quebra a experiencia do cliente (falha silenciosa se der erro).
Conectado tambem no carrinho existente (`carrinho-context.tsx`) - so
dispara no PRIMEIRO add do item, nao a cada +1 de quantidade.

### As 6 secoes pedidas, todas construidas
Resumo principal (6 cards, com "online agora" e atividade recente
atualizando sozinhos via polling), grafico de visitantes (hoje/7/30
dias), atividade em tempo real, produtos mais acessados, funil de
conversao, origem do acesso.

### Comparacao com periodo anterior
Cards de Hoje/Mes mostram variacao percentual (hoje vs ontem, mes vs
mes anterior) - fica null (sem mostrar numero sem sentido) quando nao
ha base de comparacao ainda.

### Fora do escopo da V1 (conforme pedido)
Sem IA, sem Meta/Google Ads avancado, sem ROAS, sem recuperacao de
carrinho, sem localizacao detalhada, sem atribuicao avancada. Schema
ja preparado pra crescer depois (campos como utm_campaign nao usados
ainda, mas o desenho da tabela comporta).

### Arquivos e tabelas alterados
**Tabelas novas**: loja_sessoes, loja_eventos (+ enum
tipo_evento_loja)
**Arquivos novos**: 1 migracao, 1 rota de API, 1 provider de
rastreamento, 1 service, 1 arquivo de actions, 7 componentes de UI, 1
pagina
**Arquivos existentes tocados**: layout da loja (monta o provider),
carrinho-context (dispara evento de add_to_cart), menu de navegacao
(link novo)
**Nao tocado**: pagina de Analytics financeiro existente, nenhuma
funcionalidade de venda/checkout/carrinho alterada em comportamento,
so instrumentada.

---

# Changelog - Neotec OS

## [Fase 182] - Dashboard mais rapido - suspeito real do "this page couldn't"

Rastreado: o erro no mobile ("this page couldn't") acontecia ao abrir
o menu, e a URL na barra de enderecos era "/dashboard". A pagina do
dashboard faz MUITAS consultas ao banco (13+ so no resumo, mais
graficos, mais followups, mais whatsapp) - e parte delas rodava
SEQUENCIAL (uma esperando a outra terminar) em vez de paralela,
aumentando bastante o tempo total de carregamento. Numa conexao de
celular mais lenta, isso pode estourar timeout, resultando exatamente
nesse tipo de erro de navegador.

### Corrigido
Paralelizado tudo que dava - a consulta de integracao WhatsApp e a
busca do usuario logado agora rodam junto com o resto, nao mais
esperando em fila.

### Tambem corrigido de passagem
OS com status "atendimento_encerrado" (novo, Fase 176) estava sendo
contada errado como "atrasada" nos indicadores do dashboard - o filtro
so excluia "entregue", nao esse status novo.

### Nivel de confianca
Essa e minha melhor hipotese baseada no que consegui investigar sem
acesso a um print de tela - reduz bastante o tempo de carregamento de
qualquer forma, o que so ajuda. Se o erro persistir depois desse
deploy, ainda preciso de um print pra ter certeza absoluta da causa.

---

# Changelog - Neotec OS

## [Fase 181] - Nota fiscal corrigida, telefone real em todo lugar, kanban de OS completo

### "Nota fiscal" corrigida
3 lugares na loja afirmavam "acompanha nota fiscal" (paginas de
lacrados iPhone/Android) - trocado pra "comprovante de compra", que e
o que realmente entregamos. Confirmado tambem que o selo "Nota Fiscal"
(configuravel, Fase 69) - mandei consulta separada pra voce confirmar
se esta ativo.

### Telefone real em 4 lugares
Achado um numero PLACEHOLDER/fake (5534999999999) hardcoded em 4
arquivos da loja (rodape, pagina de erro de pedido, encontre-seu-
iphone, carrinho) - nunca redirecionava pra voce de verdade. Trocado
pelo numero real (5534988178338) nos 4.

### Kanban de OS - coluna faltando
"Atendimento encerrado" (status novo da Fase 176) nao aparecia em
nenhuma coluna do kanban de OS - adicionado.

### Ainda investigando - erro na aba OS do mobile
Nao consegui reproduzir/confirmar a causa exata do erro que voce
descreveu (aba 3, cargo tecnico, nao deixa acessar). Revisei o kanban
e o card de OS, nao achei um crash claro no codigo. Preciso de mais
detalhe (a mensagem de erro exata, ou um print) pra continuar a
investigacao com precisao em vez de ficar tentando adivinhar.

---

# Changelog - Neotec OS

## [Fase 180] - Follow-up automatico

Card parado numa etapa por tempo demais sem ninguem mexer agora gera
um lembrete sozinho, rodando junto no cron diario que ja existia.

### Limites por etapa (ajustaveis direto no banco por enquanto)
- Lead: 2 dias
- Em atendimento: 3 dias
- Em negociacao: 2 dias
- Orcamento: 3 dias
- Venda feita, Pos-venda, Oportunidades futuras, Atendimento encerrado:
  sem alerta automatico (nao faz sentido cobrar resposta rapida nessas)

### Protecoes
- Nunca duplica - se ja tem um follow-up pendente pro card, nao cria
  outro.
- Nunca mexe em card marcado como perdido.
- Mensagem do follow-up ja diz onde o card esta parado e ha quantos
  dias, direto no motivo.

---

# Changelog - Neotec OS

## [Fase 178-179] - "Atendimento encerrado" no CRM Venda + follow-ups unificados

### Atendimento encerrado em Venda
Etapa nova no funil de Venda, separada de "Venda feita" - venda feita
= fechou a venda; atendimento encerrado = relacionamento com esse
lead terminou de vez.

### Follow-ups unificados
Confirmado com voce: existiam DOIS sistemas paralelos misturados numa
lista so (crm_followups vinculado a card, retornos vinculado direto
ao cliente). Descoberta durante a investigacao: crm_followups ja
aceitava os dois formatos (card OU cliente direto) - so a INTERFACE
misturava tudo de forma confusa.

Unificado: agora so existe crm_followups. Dados antigos de "retornos"
foram migrados pra la. Telas atualizadas: painel de Follow-ups
pendentes, Agenda de retornos, formulario de novo retorno, dashboard.
Funcoes antigas do sistema de retornos ficaram marcadas como obsoletas
no codigo (tabela retornos mantida no banco por seguranca de dados
historicos, mas nada mais escreve nela).

---

# Changelog - Neotec OS

## [Fase 177] - Garantia obrigatoria, reabrir por garantia, parcelas no cartao

- **Garantia obrigatoria pra finalizar**: nao da mais pra finalizar
  atendimento sem definir os dias de garantia.
- **Reabrir atendimento**: botao novo, aparece quando o status ja e
  "atendimento encerrado" - volta pro inicio do fluxo, limpa pagamento
  anterior (novo ciclo define de novo ao finalizar de novo).
- **Parcelas no cartao de credito**: ao escolher "Cartao de credito"
  como forma de pagamento, aparece o campo de quantas vezes (1x a 12x).

---

# Changelog - Neotec OS

## [Fase 176.2] - Corrigido: mesmo bug de import client/server, dessa vez via import dinamico

`acoes-rapidas.tsx` (client component) importava dinamicamente
`crm-pipeline.service.ts` (que tem `next/headers`) pra buscar as
etapas do CRM. Mesmo sendo import dinamico, o bundler ainda precisa
empacotar o modulo pro cliente saber o que carregar - mesma classe de
erro da Fase 143, só que dessa vez via `import()` em vez de import
estatico no topo do arquivo.

Corrigido com uma Server Action nova (`listarEtapasAction`) - o client
component chama ela em vez de importar o service diretamente.

---

# Changelog - Neotec OS

## [Fase 176] - CRM separado em Venda + Assistencia, e mais 6 melhorias

Escopo grande pedido de uma vez - construido tudo sem parar.

### 1. CRM separado
Antes: um funil so, misturando 13 etapas de venda E assistencia
juntas. Agora: dois boards separados na mesma tela de Relacionamento
(abas "Venda" e "Assistencia").
- **Venda** (crm_etapas, tipo=venda): Lead, Em atendimento, Em
  negociacao, Orcamento, Venda feita, Pos-venda, Oportunidades futuras.
- **Assistencia**: reaproveita o status_os que ja existia (nao
  duplicou sistema) - "OS Criada" (rotulo novo pro status "recebido")
  ate "Atendimento encerrado" (estagio novo).

### 2. Botao de transferir entre os dois CRMs
Card de venda tem "Na verdade e assistencia" (cria OS irma, pergunta o
defeito). Card de assistencia tem "Na verdade e venda" (cria card de
venda irmao). Nenhuma das duas apaga o original, so cria o vinculo.

### 3. Finalizar atendimento (OS)
Botao novo na tela de OS - pede forma de pagamento (Pix/Cartao
credito/Cartao debito/Dinheiro) e valor cobrado, marca como
"Atendimento encerrado", e ja dispara a impressao automatica do
comprovante A4.

### 4. Campo "de onde o cliente veio"
Novo em OS (schema + form + banco): Indicacao, Porta de loja,
Instagram, Anuncio, Cliente antigo.

### 5. OS A4 melhorada
CNPJ real, origem do cliente, e bloco de pagamento (so aparece quando
o atendimento foi finalizado).

### 6. Impressao de venda simplificada
Antes tinha 4 opcoes confusas (Cupom, PDF, Recibo, Comprovante A4
condicional). Agora sao exatamente 2, sempre visiveis: Comprovante A4
e Cupom Fiscal.

### 7. Editar CRM direto do Comunicacao -> Acoes Rapidas
Seletor novo pra mudar a etapa do card sem sair da tela de
conversa.

---

# Changelog - Neotec OS

## [Fase 175] - CRITICO: IA citava preco de item nao publicado + resposta ia pro cliente errado

### Bug 1 (grave) - preco de item nao publicado
A busca de preco da IA nunca checava se o item estava PUBLICADO na
loja (`disponivel_loja_virtual`/`visivel_loja`) - so olhava se estava
"disponivel" no estoque interno. Por isso um iPhone 11 que nem estava
publicado no site pode ter side citado com um preco de teste/rascunho
(R$700). Corrigido nos 3 lugares (aparelhos, produtos genericos,
catalogo de lacrados) - agora so cita preco de item que o cliente
realmente consegue ver e comprar no site.

### Bug 2 - "a partir de" nao ficava claro
Quando um modelo tem varias variantes de preco diferente (cores/
armazenamento), o contexto so listava os precos sem instrucao clara -
a IA podia citar qualquer um da lista como se fosse o principal.
Corrigido: contexto agora calcula e destaca explicitamente "a partir
de RX" (o menor valor) quando ha mais de uma variante.

### Bug 3 (grave) - resposta do dono ia pro cliente errado
Achado: o status "expirada" existe na tabela de perguntas desde a
Fase 44, mas NUNCA foi usado - perguntas antigas ficavam acumulando
pra sempre. A fila e FIFO simples (sempre pega a mais antiga) - se
sobrava uma pergunta velha esquecida na fila, a resposta do dono pra
uma pergunta NOVA podia ir pra essa pergunta antiga (e cliente
errado), enquanto o cliente de verdade nunca recebia resposta nenhuma.

Corrigido: perguntas com mais de 3h sem resposta expiram sozinhas
(tanto quando o vendedor manda mensagem nova, quanto todo dia via
cron) - e o cliente que ficou esperando uma pergunta expirada tem a
conversa despausada automaticamente, pra IA voltar a atender em vez
de deixar ele travado pra sempre.

---

# Changelog - Neotec OS

## [Fase 174] - IA agora cita parcelamento real e sempre frisa "valor do site"

Confirmando sua pergunta: a busca ja cobria estoque (seminovo),
produtos genericos, lacrados (catalogo mestre) e cotacoes de
fornecedor - mas so trazia o preco a vista, nunca parcelamento.

### Adicionado
- Parcelamento calculado pelo MESMO motor de preco do site (Pricing
  Engine) - a Iara agora pode dizer "R$ 2.999 a vista, ou em ate 10x
  sem juros", com dado real, nao inventado.
- Prompt reforcado: toda vez que citar preco, deixa explicito que e o
  valor do site (neotecbrasil.com) - reforca confianca e direciona pro
  fechamento la.

---

# Changelog - Neotec OS

## [Fase 173] - Log de diagnostico na comparacao de numero do vendedor

Numero confirmado certo no banco (34933001898), e a logica de
comparacao parece correta no codigo tambem. A Bridge (que formata o
telefone antes de mandar pra ca) e um repositorio separado que nao
tenho acesso pra revisar - entao, em vez de continuar tentando
adivinhar o formato exato que ela manda, adicionei um log detalhado
nesse ponto exato da comparacao.

Na proxima vez que "ela trata como cliente" acontecer, procura no log
do Vercel por "Comparacao vendedor" - vai mostrar o telefone bruto que
chegou, o normalizado, o numero configurado, e se bateu ou nao. Isso
da o dado real pra resolver de vez, em vez de eu ficar chutando.

---

# Changelog - Neotec OS

## [Fase 172] - IA de atendimento (Iara): busca de preco mais robusta + prompt atualizado

### Bug real achado
A busca de preco juntava TODAS as palavras da mensagem do cliente num
termo so (ex: "iphone 13 cor preta") e buscava isso como um bloco
inteiro no banco. Se o cliente usava qualquer palavra que nao fazia
parte do nome exato do produto, a busca inteira falhava - a IA achava
que "nao encontrou preco" e escalava pro vendedor, mesmo quando o
produto existia e tinha preco cadastrado. Isso explica boa parte do
"toda hora me manda mensagem pra perguntar".

### Corrigido
Busca agora e progressiva: tenta o termo completo, e se nao achar, vai
reduzindo uma palavra por vez ate achar algo. Fallback final tenta
especificamente a palavra com numero (geralmente o modelo, tipo "13",
"15 pro"), pra quando a ordem das palavras do cliente atrapalha.

### Prompt atualizado
`configuracoes_ia.prompt_sistema` atualizado com a versao completa e
revisada da Iara (personalidade, regras de venda, fechamento,
objecoes, transferencia pra humano, tudo).

### Sobre "ela me trata como cliente"
Revisei o codigo que decide se uma mensagem recebida e do vendedor
(configuracoes_ia.numero_vendedor_perguntas) respondendo uma pergunta
da IA, ou de um cliente novo - essa logica ja tem protecao correta no
codigo (sempre separa certo, independente de ter pergunta pendente ou
nao). Isso sugere que o numero configurado pode nao ser exatamente o
mesmo que voce usa pra responder - mandei uma consulta de diagnostico
(`diagnostico-numero-vendedor.sql`) pra confirmar qual numero esta
cadastrado.

---

# Changelog - Neotec OS

## [Fase 171] - Logo com fallback automatico - nunca mais icone quebrado

Nao consegui identificar com certeza a causa exata de por que a logo
falha em carregar especificamente no mobile (testado em 2 aparelhos
diferentes, mesmo em navegacao anonima, mesmo digitando o dominio
direto - nao achei nada no codigo, config, CSP ou service worker que
explicasse isso).

### Solucao aplicada
Em vez de continuar so tentando diagnosticar as cegas, tornei a UI
resiliente: se a imagem falhar por qualquer motivo, o cabecalho e
rodape caem automaticamente pro texto "Neotec" (o visual original,
antes da logo em imagem) - nunca mais mostra icone de imagem quebrada,
seja qual for a causa real do carregamento falhar.

### Ainda em aberto
A causa raiz do carregamento falhar no mobile continua sem explicacao
clara. Se sobrar tempo, vale investigar mais fundo (talvez com acesso
a print de tela ou ferramenta de inspecao remota) - mas o fallback ja
garante que o site nao fica com aparencia quebrada enquanto isso.

---

# Changelog - Neotec OS

## [Fase 170] - Logo protegida contra encolhimento no mobile

Achado: a logo nao tinha protecao contra ser espremida pelo layout
flex do cabecalho no mobile (varios icones competindo por espaco -
menu, busca, carrinho, usuario). Adicionado `shrink-0` na logo e no
link que a envolve - nunca mais encolhe, nao importa quanto espaco
sobrar. Altura tambem ajustada pra ficar mais legivel no mobile (36px
no celular, 32px a partir de tablet/desktop).

---

# Changelog - Neotec OS

## [Fase 169] - Catalogo de lacrado nunca mostrava foto - achado real

### Causa
A funcao que lista os modelos na GRADE do catalogo ainda buscava foto
na coluna antiga `catalogo_lacrados_modelos.fotos` - coluna que ficou
obsoleta desde a Fase 107, quando a vinculacao de foto passou pra
nivel de VARIANTE (nao modelo). Por isso a grade nunca mostrava foto -
buscava no lugar errado. A pagina de produto individual ja buscava
certo (na variante), por isso funcionava la - e isso explica o "umas
esta certo, outras nao" que voce descreveu.

### Corrigido
Grade agora busca foto de QUALQUER variante do modelo que ja tenha
grupo de imagem vinculado - mesma logica de reserva ja usada na
pagina de produto individual desde a Fase 147, aplicada aqui tambem.

---

# Changelog - Neotec OS

## [Fase 168] - "produto/null" corrigido, e protegido pra nunca mais acontecer

### Causa
O SQL de insercao do estoque comercial (33 acessorios) nao gerou
slug - ficou null, e o link da loja virou literalmente
"/loja/produto/null".

### Corrigido em 3 frentes
1. **Dados existentes** - os 33 produtos ja inseridos ganham slug
   automatico (nome + pedaco do ID, mesmo padrao ja usado no resto do
   sistema).
2. **Gatilho no banco** - agora QUALQUER produto criado sem slug
   (SQL direto, formulario, importacao, qualquer caminho futuro)
   ganha um automatico na hora - nao depende mais do codigo da
   aplicacao lembrar de gerar.
3. **7 pontos no codigo protegidos** - nenhum link de produto na loja
   monta a URL sem checar se o slug existe primeiro (produto-card,
   busca, comparar, vistos recentes, encontre-seu-iphone).

---

# Changelog - Neotec OS

## [Fase 167] - iPad nunca mais vira lacrado, nem aparece em iPhone Lacrado

### Causa
iPad foi classificado como "lacrado" por engano (regra ja dizia pra
nao fazer isso, mas a IA nem sempre segue) - e como lacrado usa marca
"Apple" igual iPhone, ele foi parar dentro da area "iPhone Lacrado" na
loja (o filtro so olhava marca, nao o nome do modelo).

### Corrigido
- Trava deterministica no codigo: iPad nunca pode virar "lacrado",
  sempre corrige pra "generico" - nao depende so da IA acertar.
- Area "iPhone Lacrado" na loja agora filtra por marca=Apple E nome
  contendo "iPhone" - protege contra qualquer outro item Apple
  (iPad, e qualquer coisa futura) aparecer ali por engano.

---

# Changelog - Neotec OS

## [Fase 166] - Lucro agora vale pra generico tambem (Apple Watch, JBL, PS5...)

Achado com o exemplo real da lista de Apple Watch: item classificado
como "generico" (unico, sem variante tipo iPhone) nunca tinha lucro
calculado - a regra so cobria seminovo e lacrado ate a Fase 130.

### Corrigido
- Regra de lucro agora vale pra qualquer destino (seminovo, lacrado,
  generico) - Apple Watch, JBL, PS5, acessorio Apple, tudo passa a
  ter preco sugerido com margem.
- Tela de revisao mostra o campo editavel com lucro pra todo item
  agora, nao so seminovo/lacrado.
- Mesmo bug ja corrigido antes pra lacrado (Fase 130) tambem existia
  pra generico - o botao de aplicar salvava o preco PAGO cru, ignorando
  a margem. Corrigido, agora usa o preco editavel de verdade.
- Codigo morto removido (`{true ? ... : ...}`) que sobrou da mudanca.

---

# Changelog - Neotec OS

## [Fase 165] - IA de cadastro: preco diferente por cor tambem em lacrado

A regra ja existia pra seminovo (com bateria %), mas faltava exemplo
especifico pra lacrado - lista real trazida como exemplo:
"17 256g preto/branco/azul a 5050, verde a 4899" (preco diferente por
grupo de cor, sem bateria envolvida). Adicionado exemplo direto no
prompt, mais uma nota sobre espacamento inconsistente ("pro256g" sem
espaco) nao confundir a leitura de modelo/memoria.

---

# Changelog - Neotec OS

## [Fase 164] - Revisao profissional de TODOS os documentos de impressao

Pedido explicito de revisar tudo, nao so o que ja tinha mexido.

### Bugs reais achados e corrigidos
- Orcamento (A4) e Venda (cupom) usavam `{{itens}}` (escapado) em vez
  de `{{{itens}}}` (HTML cru) - a lista de itens formatada nunca
  funcionou direito, apareceria com tags visiveis tipo texto cru.
- Dominio errado (`neotecos.vercel.app`) ainda estava espalhado em 4
  lugares dentro de orcamento.service.ts e venda.service.ts (o mesmo
  bug ja corrigido em outros lugares nas Fases 133/135, mas esses dois
  arquivos tinham logica de QR duplicada em vez de reusar o helper
  correto - agora reusam).
- Nome da empresa inconsistente ("NEOTEC ARAGUARI" em 4 lugares vs o
  nome fiscal completo usado no comprovante) - padronizado em todos.

### Profissionalizado
CNPJ real adicionado em TODOS os documentos que ainda nao tinham (OS
cupom, orcamento A4, venda cupom, recibo cupom) - so o comprovante de
aparelho (Fase 158) tinha isso ate agora.

### Documentos NAO alterados (cupom termico e assim mesmo por design)
Os cupons continuam compactos/monoespacados (Courier New, 280px) -
isso e proposital, papel termico de 80mm nao comporta letterhead
completo. "Profissional" ali significa dado correto e completo, nao
virar A4.

---

# Changelog - Neotec OS

## [Fase 163] - Central de Cadastro: aparelho nasce como "fornecedor" na localizacao

Achado: a palavra "fornecedor" tinha dois significados diferentes no
sistema agora - origem_entrada='fornecedor' (veio do Central de
Cadastro) e localizacao_estoque='fornecedor' (fisicamente fora da
cidade, Fase 160). Aparelho do Central de Cadastro nascia com
localizacao_estoque='loja_fisica' por padrao, o que nao faz sentido
(acabou de vir de lista de fornecedor, provavelmente ainda nao chegou
fisicamente).

Corrigido: agora nasce como "fornecedor" na localizacao. Como esses
itens ja publicam direto na loja virtual (Fase 97), esse campo so fica
visivel de verdade se um dia o item for despublicado - nesse caso, cai
certo na aba "Fornecedor" em vez de "Loja Fisica" por engano.

---

# Changelog - Neotec OS

## [Fase 162] - Estoque Comercial: descoberta, nao precisou construir

Ia adicionar um campo novo de quantidade em produtos + revincular no
PDV, ate descobrir que isso JA EXISTIA (de uma fase anterior sem
visibilidade completa nesta sessao): a aba "Estoque Comercial" ja
esta la, `movimentos_estoque` ja registra entrada e saida, e uma view
(`vw_produtos_saldo`) ja calcula o saldo real automaticamente em cima
disso. Ja tinha alerta de estoque baixo, tudo funcionando.

Revertido tudo que eu tinha comecado a criar (evitou duplicar/
conflitar com o que ja funcionava). Nenhuma mudanca de codigo nesta
fase - so a descoberta e a reversao segura.

---

## [Fase 161] - PDV: modo de venda + cadastro rapido de aparelho + comprovante

### Modo de venda no PDV
Dois botoes no topo: "Venda rapida" (esconde busca de aparelho -
so produto/acessorio de giro rapido) e "Venda de aparelho" (mostra
tudo, aparelho + produto juntos, exatamente como o carrinho ja
suportava por baixo - so ficou mais claro visualmente qual e qual).

### Cadastrar aparelho direto na venda
Botao novo, so no modo "Venda de aparelho" - abre um formulario
compacto (modelo, categoria, IMEI, cor, memoria, bateria, condicao,
preco). Busca ou cria o produto automaticamente pelo nome, cria o
aparelho, e adiciona direto no carrinho - sem precisar ir em Estoque
cadastrar antes. Cadastro rapido nao pede custo (fica pra ajustar
depois em Estoque se precisar do controle de lucro completo).

### Comprovante de venda A4 conectado
Pagina de detalhe da venda ganhou o botao "Comprovante A4" (o
documento completo da Fase 158) - so aparece quando a venda tem
aparelho.

---

# Changelog — Neotec OS

Todas as mudanças relevantes do projeto, por fase de daenvolvimento.

## [Fase 102] — Upload de fotos reais em produtos e aparelhos

Antes: nenhum item (produto ou aparelho) tinha campo de foto — a loja
sempre mostrava um ícone genérico. Isso é infraestrutura pra fotos DE
VERDADE (suas, do seu estoque) — não fiz nem farei busca/download de
foto oficial de fabricante pra uso comercial, isso é fora do que eu
faço independente de quem assume a responsabilidade jurídica depois.

### Adicionado
- `produtos.fotos` e `aparelhos.fotos` — array de URLs, primeira é a
  capa. Bucket próprio `produtos-fotos` (público, leitura sem sessão).
- **Upload de foto** — `/estoque/aparelhos/[id]` (já existia, só
  faltava foto) e `/estoque/produtos/[id]` (página nova — não existia
  detalhe de produto nenhum antes). Múltiplas fotos, marca a capa,
  remove individualmente.
- **Loja mostra a foto real** — card de produto e página de produto
  (PDP), com fallback pro ícone genérico quando não tem foto ainda.

### Limitação conhecida
Não estendi ainda pra página de lacrado (`/loja/lacrados/[modelo]`) —
lacrado usa o catálogo mestre por variante, não teria uma foto "por
unidade" fácil de encaixar sem repensar a estrutura. Fica pra próxima,
se fizer sentido pra você.

---

## [Fase 101] — Corrigido em 3 lugares: cliente duplicado por WhatsApp

### Causa
`clientes.whatsapp` tem restrição de unicidade — 3 pontos diferentes
do sistema criavam cliente sem tratar o caso de já existir um com
esse WhatsApp, estourando o erro cru do banco direto pro usuário.

### Corrigido
- **`criarCliente`** (service compartilhado — usado por vários
  fluxos): se der duplicidade, busca e devolve o cliente que já
  existe, em vez de quebrar.
- **Automação de WhatsApp** (`whatsapp.automacao.ts`): duas mensagens
  quase simultâneas do mesmo número novo podiam gerar corrida — agora,
  se acontecer, busca o cliente que a outra chamada acabou de criar,
  em vez de derrubar o processamento do webhook inteiro.
- **Autocadastro no Portal** (`portal.service.ts`): duplo-clique ou
  duas abas abertas no cadastro podiam deixar um usuário de
  autenticação órfão (criado, mas nunca vinculado a nenhum cliente) —
  agora vincula ao cliente que já existe nesse caso.

---

## [Fase 100] — diagnostico_inicial, terceira vez (Fases 18 → 56 → 100)

### Investigação
Não achei nenhuma migração que derruba a coluna ou a tabela —
nenhum "drop column"/"drop table" em `ordens_servico` no histórico
inteiro. Não é um bug reintroduzido pelo código.

### Explicação mais provável
As Fases 18 e 56 nunca chegaram a rodar de verdade nesse banco
específico — banco recriado do zero, restaurado de um snapshot
anterior à Fase 18, ou uma migração pulada na sequência.

### O que essa migração faz
- `add column if not exists` — garante a coluna, idempotente.
- `notify pgrst, 'reload schema'` — cobre o outro cenário possível
  (coluna existe, mas o cache de schema do PostgREST está
  desatualizado — comum depois de alteração via SQL Editor).

### Recomendação
Depois de rodar essa, sugiro conferir no Supabase (Database → 
Migrations, ou uma query em `information_schema.columns`) se as
migrações anteriores realmente foram todas aplicadas em ordem —
evita esse mesmo erro reaparecer numa quarta vez com outra coluna.

---

## [Fase 99] — Loja Virtual unificada — um lugar só pra conferir tudo publicado

### O gap real
Verifiquei o dado no banco (seminovo, lacrado, genérico) — tudo
estava correto e realmente publicado. O problema era outro: a aba
"Loja Virtual" só mostrava APARELHOS (seminovo) — lacrado e produto
genérico nunca apareciam ali, cada um só existia na sua própria tela
separada. Fácil de concluir "não foi pra lá" mesmo estando tudo certo.

### Corrigido
Nova aba **"Loja Virtual (tudo publicado)"** em Estoque — primeira
aba, em destaque — junta as 3 fontes:
- Seminovo (`aparelhos` com `disponivel_loja_virtual = true`)
- Lacrado (`catalogo_lacrados_variantes` com `quantidade > 0`)
- Produto genérico (iPad, Mac, Watch, acessório com `visivel_loja = true`)

Cada linha tem um link "Ver na loja →" que abre a página pública de
verdade, pra conferir sem sair do admin.

---

## [Fase 98] — Correção: listas grandes cortando a resposta da IA no meio

### Causa raiz
`maxTokens: 4000` era baixo demais pra listas com muitos itens (o
relato tinha 30+ linhas de Android, com specs mais longas que iPhone —
armazenamento/RAM, 5G, NFC, edição especial). A resposta da IA vinha
cortada no meio do JSON, gerando "formato inesperado" mesmo com a
lista sendo válida.

### Corrigido
- `maxTokens` de 4000 → 12000 — margem confortável pra listas grandes.
- Mensagem de erro agora diferencia os dois casos: JSON cortado
  (sugere colar em partes menores) vs. dado realmente inválido.
- Log do erro de validação agora registra os primeiros problemas
  encontrados, ajuda a diagnosticar se acontecer de novo.

### Sobre "estoque loja virtual não tá indo pra lá"
Consequência do mesmo erro — como a classificação falhava antes de
qualquer item aparecer pra revisão, nada chegava a ser criado. Not a
bug separado; corrigindo a causa acima resolve os dois.

---


## [Fase 97] — Tudo cadastrado já nasce publicado, na categoria certa

Reversão intencional das Fases 92-95 (que faziam publicação manual de
propósito, por segurança) — agora é publicação automática, como pedido.

### Publicação automática
- `aplicarSeminovoFornecedorAction`: aparelho e produto-pai nascem
  publicados (`disponivel_loja_virtual`/`visivel_loja = true`), slug
  gerado na hora.
- `aplicarGenericoFornecedorAction`: mesmo comportamento, tanto criando
  produto novo quanto atualizando um que já existia sem estar publicado.
- Tela antiga (`seminovos.actions.ts`, ainda acessível por URL direta)
  corrigida igual, por consistência.
- Botão manual "Publicar na loja" na Central de Cadastro removido —
  não faz mais sentido, já que tudo nasce publicado.

### Bug real corrigido no caminho — categoria errada
`aplicarSeminovoFornecedorAction` recriava a categoria adivinhando
pelo nome ("tem 'iphone' no texto? então é iphone, senão android") —
ignorava a categoria que a IA já tinha classificado certo (podia ser
iPad, Mac, Apple Watch...). Corrigido: usa `item.categoria`, a mesma
que a IA de classificação já identificou.

### Lacrado já era automático
Lacrado não precisou de mudança — desde a Fase 66/67, aparece na loja
sozinho assim que a quantidade fica maior que zero, sem depender de um
campo de publicação separado.

---

## [Fase 96] — Pix é o preço principal, e botão de avaliar aparelho

### Correção de conceito — o preço cadastrado É o Pix
A Fase 88/93 tinha invertido isso sem perceber — tratava o preço
cadastrado como "vitrine" e calculava um Pix menor por cima. Voltado
ao que foi estabelecido desde a Fase 89: **o preço que você cadastra
é exatamente o que você quer receber no Pix**, sem recalcular nada em
cima dele. O motor de precificação agora só deriva o preço de
vitrine/cartão PRA CIMA a partir desse valor — nunca o contrário.

### Pix agora é o preço em destaque, não o menor
Redesenhado: bloco verde grande com o preço Pix como protagonista,
preço de cartão/vitrine menor do lado ("ou R$X no cartão"). Antes
estava invertido — vitrine grande, Pix pequeno.

### Botão "Avalie o seu aparelho" na página de produto
Link direto pro simulador de troca (`/loja/trade-in`, já existia desde
a Fase 60) — agora visível tanto na página de seminovo/genérico quanto
na de lacrado (onde faz até mais sentido — quem compra novo é quem
mais costuma dar o usado de entrada).

### Simplificação
Removido o método `calcularExibicaoComVitrineFixo` do motor (ficou
sem uso depois da correção de conceito) e o preço duplicado que
aparecia junto com o novo destaque nas duas telas de produto.

---

## [Fase 95] — Central de Cadastro: auto-criar variante, publicar direto, lucro sempre aplicado

### 1. Lacrado com combinação nova não existia mais erro
Antes: fornecedor oferece um armazenamento/cor que o catálogo mestre
ainda não tinha → erro "variante não encontrada", travava o cadastro.
Agora: cria o modelo e/ou a variante na hora, automaticamente — nunca
mais trava por isso.

### 2. Publicar direto na Central de Cadastro
Depois de aplicar um item seminovo, aparece o botão **"Publicar na
loja"** na hora, sem precisar ir pra outra tela (Estoque → Loja
Virtual). Continua sendo um clique manual, de propósito — nunca
publica sozinho sem confirmação.

### 3. Lucro zero silencioso — causa raiz achada e corrigida
Instalação nova nunca tinha regra de lucro nenhuma cadastrada (a Fase
80 só criou a tabela). Resultado: todo item saía com preço de venda
igual ao preço pago, lucro zero, sem avisar ninguém.
**Migração `fase95_regra_lucro_padrao.sql`** semeia uma regra padrão
de 15% — só insere se a loja não tiver nenhuma regra ainda, não
sobrescreve nada configurado.

### 4. Categoria mais precisa, menos bagunça
Prompt da IA reescrito com regra explícita por categoria (o que É e o
que NÃO É cada uma) — acessório de marca não-Apple sempre cai em
"acessorio" com a marca certa, nunca mistura com celular/tablet/relógio
só por estar na mesma lista.

### 5. Telas antigas saíram do menu
"Lacrados" (gestão manual + IA antiga) e "Seminovos (IA)" — como
pedido, a Central de Cadastro por Fornecedor é agora o único caminho
visível no menu. Os arquivos continuam existindo (acessíveis por URL
direta), só não aparecem mais na navegação.

---

## [Fase 94] — Correção: /loja/produto/null

### Causa raiz
A correção anterior (Fase 93 — "publicar aparelho publica o produto-pai
junto") esqueceu de gerar o slug do produto ao publicar — produto
ficava visível mas sem endereço próprio, virando literalmente a string
"null" na URL.

### Corrigido
- `alternarPublicacaoLojaAparelhoAction` agora gera o slug (mesma
  lógica de `publicarProdutoLojaAction`) sempre que publica um produto
  que ainda não tinha um.
- **Migração `fase94_fix_slug_null.sql`** — corrige produtos que já
  ficaram publicados sem slug antes dessa correção (não depende da
  extensão `unaccent`, trata acento manualmente).
- Conferido que não existe mais nenhum outro lugar do código que
  publique produto sem gerar slug junto.

---


## [Fase 93] — Publicar de vez, e Pix/sem juros em destaque na loja

### Bug real do "publica e não aparece" — achado e corrigido
Depois da Fase 89 (publicação por aparelho individual), publicar um
aparelho e publicar o produto genérico viraram dois controles
separados. Produto auto-criado pela Central de Cadastro nasce com
`visivel_loja: false` — então mesmo publicando o aparelho, o
produto-pai continuava invisível, e nada aparecia na loja.
**Corrigido**: publicar um aparelho agora publica o produto-pai
automaticamente junto. Despublicar só esconde o produto-pai se não
sobrar nenhum outro aparelho publicado dele (não derruba unidades-irmãs
que continuam à venda).

### Pix e "sem juros" em destaque — sem precisar clicar
Antes, parcelamento só aparecia atrás de um "Ver opções de
parcelamento" — o pedido era ter isso visível na cara. Trocado por:
- Preço no Pix com desconto, em destaque verde, com selo de %.
- "Até Nx sem juros" em destaque azul — vem de dado real (tabela de
  taxas configurável, Fase 88), nunca "sem juros" assumido.
- Busca automática ao carregar a página (antes só buscava se
  clicasse) — cache de 1h no servidor evita sobrecarga.
- Aplicado nas duas telas de produto (seminovo/genérico e lacrado).

### Motor de precificação (Fase 88) agora tem 2 modos
- Produto com "preço líquido desejado" cadastrado → motor deriva o
  vitrine a partir dele (como já era).
- Produto SEM isso cadastrado (a maioria hoje) → novo método
  `calcularExibicaoComVitrineFixo()` — parte do preço de vitrine já
  existente, calcula Pix e parcelas em cima dele. Isso é o que fez o
  destaque funcionar pra loja inteira, não só pros poucos produtos que
  já tivessem o campo novo preenchido.

---

## [Fase 92] — 3 correções: produto não publica, delete perigoso demais, publicação explícita

### 1. "Publico e não aparece no site" — corrigido
Causa raiz: `revalidatePath("/loja")` só invalida a página inicial da
loja, não `/loja/categoria/[x]`, `/loja/produto/[slug]`, etc. Um
produto recém-publicado podia ficar "invisível" nessas páginas até o
cache expirar sozinho. Trocado por `revalidatePath("/loja", "layout")`
em TODOS os 7 arquivos que publicam algo na loja (marketing, CMS da
home, produtos, aparelhos, lacrados, precificação) — invalida a árvore
inteira, não só a página exata.

### 2. "Substituir lista" apagou quase tudo — ficou bem mais seguro
Depois do relato de que a substituição apagou a maioria dos aparelhos
inesperadamente durante teste: agora exige **digitar "APAGAR"**
explicitamente antes do botão de confirmar ficar habilitado — a prévia
sozinha (só mostrar o número) não era fricção suficiente pra evitar
confirmação sem pensar direito no tamanho do impacto.

### 3. Publicação nunca mais acidental — reforçado
Toda vez que a Central de Cadastro ou a tela de Seminovo (IA)
auto-cria um produto ou aparelho, `visivel_loja`/`disponivel_loja_virtual`
agora são fixados como `false` EXPLICITAMENTE no insert — nunca mais
dependendo do valor padrão do banco (que era o suspeito mais provável
do relato de aparelho aparecendo em "loja virtual" sem ter sido
publicado). Todo item novo exige clique manual em "Publicar" antes de
aparecer na loja, sem exceção.

### Recomendação
Como o ambiente ainda está em fase de teste (sem Point-in-Time
Recovery no Supabase), recomendo confirmar que os dados atuais são
mesmo descartáveis antes de continuar testando o "Substituir lista" —
mesmo com a fricção nova, é uma operação genuinamente destrutiva.

---

## [Fase 91] — Central de Cadastro: lista do fornecedor substitui a anterior

### Regra nova (destrutiva de propósito — como pedido)
Quando uma lista nova de fornecedor é colada e confirmada como
substituição, tudo que **não está** nela é apagado de verdade — o
raciocínio é que o fornecedor pode ter vendido esses aparelhos, então
não fazem mais sentido continuar oferecidos.

### Segurança tomada, dado que é uma operação destrutiva
- **Prévia obrigatória antes de apagar** — mostra "vai apagar X
  seminovo(s) e zerar Y variante(s) de lacrado" e exige confirmação
  explícita antes de executar qualquer DELETE.
- **Escopo restrito**: só apaga `aparelhos` com `origem_entrada = 'fornecedor'`
  E `status = 'disponivel'` — nunca toca em aparelho reservado, vendido,
  ou cadastrado manualmente fora da Central. Lacrado é diferente por
  natureza (não é unidade física possuída, é sempre dependente de
  fornecedor) — pode zerar quantidade de qualquer variante não
  presente na lista nova, com segurança.
- Botão de substituir é visualmente distinto (vermelho) do "Aplicar
  tudo" normal (que continua só adicionando/atualizando, nunca apaga).

### Outro ajuste pedido — filtro de memória inválida
Item com memória abaixo de 1GB é descartado automaticamente antes até
de aparecer na tela de revisão — geralmente é erro de leitura (emoji/
número confundido com capacidade), nunca é um dado real de produto.

---

## [Fase 90] — Correção de build: tipo genérico em salvarConfig do painel de precificação

### Corrigido
`precificacao-panel.tsx` — `salvarConfig` tinha `modo_juros?: string`
(genérico), mas a Server Action exige o union exato
`"repassar_juros" | "embutir_juros"`. Corrigido pra usar
`Partial<Pick<ConfiguracaoPrecificacao, ...>>`, o mesmo tipo que a
action espera.

---


## [Fase 89] — Publicação por aparelho individual + abas Loja Física/Virtual

### Problema real
Aparelho individual não tinha controle próprio de "publicado na loja"
— a visibilidade dependia só do produto genérico (`produtos.visivel_loja`),
então não dava pra escolher "esse iPhone específico fica só na loja
física, aquele outro vai pra online". Tudo que entrava pela Central de
Cadastro por Fornecedor virava aparelho de estoque, sem distinção.

### Corrigido
- **`aparelhos.disponivel_loja_virtual`** — campo próprio por unidade
  (migração preserva o que já estava publicado: todo aparelho cujo
  produto já tinha `visivel_loja = true` nasce já marcado).
- **Botão "Publicar"/"Na loja"** em cada linha da tabela de aparelhos
  — o que faltava, como você apontou.
- **Estoque → Estoque de Aparelhos** agora tem sub-abas: **Loja
  Física** (tudo — é o estoque real) e **Loja Virtual** (só o que
  está marcado como publicado) — visual, como pedido.
- Função pública da loja (`listar_aparelhos_disponiveis_loja`)
  atualizada pra filtrar pelo campo novo, por unidade — não mais pelo
  produto genérico inteiro.

### Comportamento
Aparelho cadastrado pela Central de Cadastro por Fornecedor nasce
**não publicado** — precisa clicar "Publicar" na aba Loja Virtual pra
aparecer no site, igual já funcionava pra produto genérico.

---

## [Fase 88] — Pricing Engine: motor de precificação (núcleo completo)

### O que está pronto e correto
- **`PricingEngine`** (`services/precificacao/pricing-engine.ts`) — classe
  única e reutilizável, sem taxa nenhuma fixa em código. Recebe a
  tabela de taxas e a configuração (modo de juros, desconto Pix) de
  fora, sempre. Matemática documentada linha a linha no próprio arquivo.
- **Configurações → Financeiro → Parcelamento**: tabela de taxas 100%
  editável (Pix + 1x a 12x, semeada com os valores do pedido), toggle
  "repassar juros" vs. "embutir juros", desconto Pix configurável.
- **Simulador ao vivo**: usa o MESMO `PricingEngine` da loja de
  verdade — muda uma taxa, tudo recalcula na hora (vitrine, Pix,
  cada parcela, lucro líquido se informar o custo).
- Campo `preco_liquido_desejado` adicionado em `produtos`, `aparelhos`
  e `catalogo_lacrados_variantes` — quando preenchido, é a partir dele
  que o motor calcula o preço de vitrine.

### Matemática implementada
- **Embutir juros**: `precoVitrine = precoLiquidoDesejado / (1 - maiorTaxa)`
  — um preço só, alto o suficiente pra sustentar parcelamento "sem
  juros" até a maior parcela cadastrada.
- **Repassar juros**: cada forma de pagamento tem seu próprio valor
  (`precoLiquidoDesejado / (1 - taxaDaForma)`) — quem parcela mais paga
  mais, a loja recebe o mesmo líquido não importa a forma escolhida.
- Desconto Pix sempre como camada comercial extra, por cima do preço-base.

### Importante — o que ainda NÃO está feito
**A exibição da loja (página de produto, carrinho) ainda não foi
trocada pra usar o motor** — hoje continua mostrando `preco_venda`
direto, como sempre mostrou. Essa integração toca vários componentes
já existentes (seletor de variante de seminovo, card de produto,
tabela de parcelamento da Fase 79) e as funções SQL públicas que eles
usam — decidi não apressar isso numa mesma entrega gigante pra não
arriscar quebrar o que já funciona. O motor em si está pronto,
testado e correto — falta só ligar os fios até a tela do cliente.

---

## [Fase 87] — Central de Cadastro por Fornecedor: os 4 ajustes pedidos

### 1. Lucro faltando — corrigido
A regra de lucro padrão (Fase 80) nunca era aplicada nos itens
classificados como seminovo — o preço da lista do fornecedor virava
direto o preço de venda, sem margem nenhuma. Agora: preço pago (da
lista) e preço de venda (calculado pela regra padrão, editável antes
de aplicar) aparecem separados, com o lucro mostrado ao lado.

### 2. IMEI obrigatório — corrigido
Migração `fase87_imei_opcional.sql`: `aparelhos.imei` deixa de exigir
preenchimento. Faz sentido pra cadastro em lote — o IMEI real muitas
vezes só é conhecido quando o aparelho chega fisicamente, não na hora
de registrar a lista de preço do fornecedor. Dá pra completar depois
editando o aparelho no Estoque. A constraint de unicidade continua
funcionando normal (Postgres nunca considera dois NULLs iguais entre
si numa unique constraint).

### 3. Confirmar um por um — corrigido
Botão **"Aplicar tudo"** — aplica todos os itens pendentes de uma vez
(em paralelo), cada card atualiza seu próprio status conforme termina.
Continua possível aplicar item por item também, se preferir revisar
com mais calma.

### 4. Item múltiplo mal identificado — corrigido
O exemplo "15 PRO MAX 256G🩶92% 85%⚫️ 4099" (cor ANTES do primeiro %,
diferente do padrão anterior) foi adicionado como exemplo explícito no
prompt, junto de um terceiro caso (preços diferentes por cor na mesma
linha) — a IA agora tem mais variação de formato pra reconhecer.

---

## [Fase 86] — Achada a causa real de "a IA fica me chamando toda hora"

### Causa raiz
A busca de preço da IA de Atendimento (`ia-atendimento-busca.service.ts`)
nunca foi atualizada depois que construímos o catálogo mestre de
Lacrados (Fase 66-67) e os produtos genéricos — iPad/Mac/Watch/
acessórios — via Central de Cadastro por Fornecedor (Fase 83). Ela só
enxergava `aparelhos` (seminovo) e o sistema antigo de cotações
manuais. A regra "nunca invente preço" da IA manda escalar pro
vendedor sempre que não acha preço nenhum — então toda pergunta sobre
lacrado, iPad, Mac, Watch ou acessório vinha vazia e disparava a
pergunta pro seu WhatsApp, mesmo com o dado já existindo no sistema.

### Corrigido
- Nova busca em `catalogo_lacrados_variantes` (só variante com
  quantidade > 0 e preço definido) — conectada na fonte "lacrados".
- Nova busca em `produtos` genéricos (iPad, Mac, Apple Watch,
  acessório) — conectada na fonte "estoque", junto do que já buscava
  em `aparelhos`.
- Fonte antiga de cotações (sistema manual, antes do catálogo mestre
  existir) mantida em paralelo, não removida — combina os dois em vez
  de substituir, pra não perder nenhum dado que já estivesse lá.

### Efeito esperado
Perguntas sobre preço de lacrado, iPad, Mac, Apple Watch e acessório
devem parar de escalar desnecessariamente — a IA agora encontra esses
preços de verdade, como já encontrava pra seminovo.

---

## [Fase 85] — Correção: "messages must contain the word json" + proteção sistêmica

### Causa raiz
`central-fornecedor-ia.service.ts` (Fase 83) usa `formatoJson: true`
mas o prompt de sistema descrevia o formato como `{"itens": [...]}`
sem nunca escrever literalmente a palavra "json" no texto — a OpenAI
exige isso quando `response_format: json_object` está ligado.

### Corrigido
- `central-fornecedor-ia.service.ts` — prompt reescrito pra mencionar
  "JSON" explicitamente.
- **Proteção sistêmica** em `openai.provider.ts` (o único lugar que liga
  `response_format: json_object`): se nenhuma mensagem mencionar "json",
  adiciona automaticamente `"Responda sempre em formato JSON."` antes de
  chamar a API. Isso cobre não só esse caso, mas qualquer chamada
  futura que esqueça — inclusive prompt configurável pelo admin
  (Configurações → IA), que também poderia cair nesse mesmo erro se
  editado sem essa palavra.

---


## [Fase 84] — Correção de build: categoria "mac" faltando em 4 lugares

### Causa raiz
Adicionar "mac" ao tipo `Produto["categoria"]` (Fase 83) quebra todo
`Record<Produto["categoria"], string>` que lista as categorias sem essa
chave nova — TypeScript exige todas as chaves da união presentes.

### Corrigido
- `produtos-table.tsx` — `CATEGORIA_LABEL` (causa do erro de build)
- `estoque.schema.ts` — enum Zod de validação (sem isso, formulário
  rejeitaria "mac" mesmo que o build passasse)
- `produto-form.tsx` — dropdown de categoria (sem isso, "mac" seria
  aceito mas nunca selecionável na tela)
- `categorias.ts` (loja pública) — não quebrava o build (tem
  fallback), mas Mac apareceria sem rótulo bonito na loja

Confirmado que não sobrou nenhum outro `Record<Produto["categoria"]>`
incompleto no projeto.

---


## [Fase 83] — Central de Cadastro por Fornecedor: uma tela, classificação automática

Antes: seminovo e lacrado tinham telas separadas, cada uma exigindo que
a equipe já soubesse de antemão o que estava colando. Agora é uma
central só — cola a lista inteira do fornecedor (misturada, do jeito
que chega mesmo), a IA classifica cada linha e manda pro destino certo.

### Como classifica
- **Seminovo**: linha tem % de bateria → vira aparelho de verdade
  (mesmo fluxo de antes, precisa de IMEI antes de salvar).
- **Lacrado**: sem % de bateria, geralmente sob cabeçalho "LACRADOS" →
  casa com o catálogo mestre (Fase 66), atualiza quantidade/preço.
- **Outro produto** (iPad, MacBook, Apple Watch, acessório, até marca
  não-Apple como JBL): cria ou atualiza um produto genérico simples.

### Detalhes tratados no prompt
- **Múltiplas unidades na mesma linha**: "16 PRO MAX 256G
  90%⚫️90%🩶92%💛5149" vira 3 itens separados (bateria/cor diferentes),
  todos no mesmo preço mostrado no final da linha — é assim que
  fornecedor lista várias unidades do mesmo modelo de uma vez.
- **Emoji de cor**: mapa completo (⚫️preto, ⚪️branco, 🔵azul, 💜roxo,
  💛amarelo, 💚verde, 🩶titânio/cinza, 🧡laranja) — reconhece sem
  precisar que o fornecedor escreva o nome da cor por extenso.
- Categoria nova: `mac` (não existia — MacBook não tinha pra onde ir).

### Nada aplicado sem revisão
Cada item extraído aparece num card só pra confirmar — nenhum
cadastro/atualização acontece automaticamente. Seminovo ainda exige
IMEI digitado na hora (a IA nunca inventa isso).

### Onde acessar
`/estoque/central-fornecedor` — também substituiu os links de
"iPhones Seminovos"/"iPhones Lacrados" na Central da Loja (`/loja-admin`).

---

## [Fase 82] — Correção de build: TipoRegraLucro importado do lugar errado

### Corrigido
`regras-lucro-panel.tsx` importava `TipoRegraLucro` de dentro do
service (`regras-lucro.service.ts`), mas esse arquivo só usa o tipo
internamente — não o re-exporta. Corrigido pra importar direto de
`@/types`, onde o tipo é de fato exportado. Verificado que não tinha
mais nenhum caso parecido no resto do projeto.

---


## [Fase 81] — Central da Loja completa: as 21 seções

Sidebar única em `/loja-admin`, organizando tudo — nada duplicado, nada
movido do que já funcionava. Itens marcados com "↗" na sidebar apontam
pra telas que já existiam antes (Estoque, Pedidos, Clientes,
Configurações); o resto é novo de verdade.

### Novo — 6 telas administrativas completas
- **Dashboard**: receita do mês, ticket médio, pedidos aguardando
  atenção — tudo somado direto de `pedidos_loja`/vendas reais.
- **Marcas**: cadastro simples, usado pra organizar o catálogo.
- **Coleções**: agrupamentos de produtos (campanhas sazonais, etc).
- **Cupons**: percentual ou valor fixo, pedido mínimo, limite de uso,
  validade — **validado de verdade no checkout**, nunca decorativo.
- **Fretes**: valor e prazo por região — Araguari e Uberlândia já
  vêm com frete grátis em 1 dia útil, como combinado.
- **Avaliações**: aprovação manual antes de publicar na loja.
- **SEO**: título/descrição padrão, agora puxado de verdade pela
  página real da loja (`generateMetadata` dinâmico, antes era fixo no código).

### Cupom no checkout — com cuidado de segurança
- Campo de cupom na tela de checkout, aplica e mostra o desconto.
- **O desconto é sempre recalculado no servidor** — nunca confia num
  valor vindo do navegador (alguém poderia forjar via devtools). A
  Server Action revalida o cupom do zero antes de gerar a cobrança de
  verdade no Mercado Pago.
- Contador de uso do cupom incrementado automaticamente, registro em
  `cupom_usos` vinculado ao pedido.

### Correção durante a implementação
Um arquivo `"use server"` só pode exportar função assíncrona (Server
Action) — ia exportar `calcularDescontoCupom` (função pura, síncrona)
junto das actions de cupom, o que quebraria o build. Separado em dois
arquivos: `cupom.actions.ts` (só Server Actions) e `cupom.utils.ts`
(função pura).

### Menu principal
"Central da Loja" adicionada à sidebar do sistema interno, acesso
direto pra admin/gerente.

---

## [Fase 80] — IA de cadastro de seminovo + regras de lucro + 2 ajustes na loja

Escopo entregue desta vez, do pedido gigante de "Central da Loja":
o núcleo que resolve o objetivo final descrito ("cadastrar aparelho em
menos de 30 segundos"). A reestruturação completa em 21 seções
("LOJA" com Dashboard, Coleções, Cupons, Fretes, SEO, Integrações
etc.) **não está nessa entrega** — ver "Pendente" no fim.

### IA de cadastro de seminovo
- `/estoque/seminovos/cadastro-ia`: cola texto solto (um aparelho ou
  vários juntos) — a IA identifica modelo, memória, cor, bateria, tela
  original, Face ID, True Tone, peças trocadas, observações e preço
  pago. Mesma defesa contra o bug já corrigido antes (JSON sempre
  `{itens: [...]}`, nunca confia em array solto sem checar).
- Cada item extraído aparece pra **revisão editável** antes de
  qualquer coisa ser salva — todo campo pode ser corrigido, IMEI é
  obrigatório (não vem da IA, precisa ser digitado/lido na hora).
- Acha ou cria o produto genérico (marca/modelo) automaticamente, sem
  duplicar se já existir.

### Regras de lucro
- `/estoque/seminovos/regras-lucro`: fixo, percentual, ou por faixa de
  valor. Uma marcada como padrão — a IA de cadastro já aplica sozinha,
  calculando preço de venda e lucro na hora, sem esperar decisão manual
  (dá pra trocar antes de salvar, se quiser).

### 2 ajustes na loja
- **Balão "🏪 Retire agora na loja"** — aparece em todo aparelho
  seminovo disponível (já é fisicamente estoque da loja, por
  definição).
- **Preço rotulado como "no Pix"** — antes o preço aparecia sem dizer
  a qual forma de pagamento correspondia, e ainda tinha um "economize
  X% no Pix" calculado por cima, que não fazia mais sentido depois de
  confirmado que o preço cadastrado já É o valor no Pix. Removido esse
  cálculo duplicado; a tabela de parcelamento real (Fase 79) já mostra
  corretamente quando até o 1x no cartão tem juros, refletindo a
  configuração real da conta.

### Novo — campos em `aparelhos`
`tela_original`, `face_id_ok`, `true_tone_ok`, `video_url`.

---

### Pendente — o resto do pedido de "Central da Loja"
Não construído nesta entrega, por ser um projeto de arquitetura de
informação à parte (reorganizar tudo que já existe espalhado + criar o
que falta):
- Menu lateral unificado "LOJA" com as 21 seções descritas
- Coleções, Marcas, Cupons, Banners (gestão dedicada — Banners já
  existe parcialmente via CMS da Home), Fretes, SEO, Integrações como
  telas próprias
- Catálogo mestre de Android (só o de iPhone lacrado existe, Fase 66-67)
- Financiamento automático completo (a tabela de parcelas real já
  existe, Fase 79 — falta só o cálculo de "financiamento" como produto
  financeiro à parte, se for isso que quis dizer)

---

## [Fase 79] — Tabela de parcelamento real, puxada ao vivo do Mercado Pago

### Corrigido
A loja afirmava "sem juros" sem checar nada de verdade — texto fixo,
inventado. Corrigido: página de produto (seminovo e lacrado) agora
mostra uma tabela real de parcelas, com juros de verdade quando
existir, puxada direto da API do Mercado Pago.

### Adicionado
- `MercadoPagoProvider.buscarTabelaParcelas()` — consulta o endpoint
  de parcelas do Mercado Pago (REST direto, o SDK Node não tem classe
  pronta pra esse endpoint), usando Mastercard como bandeira de
  referência (sem cartão digitado ainda, é a estimativa mais honesta
  possível — o valor exato pro cartão real só aparece no checkout, no
  Brick).
- Cache de 1h (`next: { revalidate: 3600 }`) — taxa de juros não muda
  a cada minuto, evita bater na API do Mercado Pago em toda visita.
- `<TabelaParcelamento>` — sob demanda (só busca quando o cliente
  clica em "Ver opções de parcelamento"), integrado nas páginas de
  produto seminovo e lacrado.
- Card de produto na grade (listagem) continua com um texto simples
  de "em até Nx de R$X" — sem afirmar juros ou não, já que consultar a
  API real por item de uma lista inteira não é viável. A afirmação
  real (com juros de verdade) só existe na página do produto, onde
  cabe uma consulta por vez.

---

## [Fase 78] — Parcelamento explícito até 18x no Brick de cartão

### Esclarecido (não era bug)
Teste com cartão de débito não mostrou parcelamento — comportamento
correto, débito nunca parcela, em nenhum lugar do Brasil.

### Melhorado
`CardPaymentBrick` não fixava limite de parcelas — dependia do padrão
configurado na conta do Mercado Pago, que pode variar. Adicionado
`customization.paymentMethods.maxInstallments: 18`, batendo com o "1x
até 18x" pedido originalmente, independente da configuração da conta.

**Testa de novo com um cartão de crédito** pra confirmar que o
parcelamento aparece — com débito, é esperado só ver à vista.

---


## [Fase 77] — CPF do pagador conectado até o Mercado Pago de verdade

### Corrigido
O checkout já coletava CPF na tela, mas ele nunca era enviado pro
Mercado Pago — ficava só guardado no estado do formulário, sem uso
nenhum. Corrigido em toda a cadeia:
`MercadoPagoProvider` (inclui `payer.identification` quando tem CPF) →
`PaymentService` → `PaymentController` → página de checkout, nos
fluxos de Pix e cartão.

Campo continua opcional (o Mercado Pago aceita pagamento sem CPF), mas
o texto do campo agora deixa claro que informar ajuda a aprovar mais
rápido — é um dado real que o próprio gateway usa pra avaliar risco.

---


## [Fase 76] — Correção: mensagem de erro genérica escondia o motivo real

### Causa raiz
O SDK do Mercado Pago às vezes lança um objeto cru (`{message, status,
cause: [...]}`), não uma instância de `Error` de verdade. Todo `catch`
do módulo de pagamentos checava só `err instanceof Error`, então
qualquer erro nesse formato caía num fallback genérico ("Erro ao
processar cartão", "Erro ao gerar Pix", etc.) — escondendo o motivo
real (token inválido, cartão recusado por que exatamente, etc.).

### Corrigido
- `src/services/pagamentos/erro.utils.ts` (novo) — `extrairMensagemErro()`
  tenta extrair a mensagem real de qualquer formato: `Error` padrão,
  objeto do SDK do Mercado Pago (usa o array `cause` quando existe), ou
  string cru.
- Aplicado nos 6 pontos de catch do módulo (`payment.controller.ts`,
  `gateway-config.actions.ts`) — próxima vez que der erro, a mensagem
  exibida deve mostrar o motivo de verdade, não mais o fallback genérico.

---


## [Fase 75] — Correção: "Amount property is required" no checkout

### Causa raiz
Race condition entre o carrinho carregando do localStorage (async) e o
Card Payment Brick inicializando — se o Brick montasse antes do
carrinho terminar de carregar, `total` ainda era 0, e o Brick nasce
com `amount: 0`, travado nesse valor mesmo depois do carrinho carregar
de verdade (o Brick só inicializa uma vez).

### Corrigido
- `src/app/loja/checkout/page.tsx` — o Card Payment Brick só é
  renderizado quando `total > 0` de verdade (mostra "Carregando valor
  do pedido..." enquanto isso) — evita o Brick nascer com valor zerado.
- `src/services/pagamentos/payment.controller.ts` — validação no
  servidor: se o valor total calculado for zero ou negativo, erro
  claro em português antes de qualquer chamada ao Mercado Pago (nunca
  manda `amount` zerado pra API) — cobre Pix e cartão, os dois passam
  pela mesma função.

---


## [Fase 74] — Correção de build: formatCurrency sem import

### Corrigido
- `src/components/loja/adicionar-ao-carrinho.tsx` — ao trocar o preço
  principal por `PrecoComEconomia` (Fase 69), removi o import de
  `formatCurrency` sem notar que o seletor de variação (unidade
  seminovo) ainda usava a função direto pra mostrar o preço de cada
  opção. Import devolvido. Varredura geral feita em todo o módulo da
  loja pra confirmar que não tinha mais nenhum caso parecido — não tinha.

---


## [Fase 73] — Checkout Transparente Mercado Pago (substitui o Checkout Pro)

Substituição completa do fluxo anterior (redirecionamento pro checkout
hospedado) por Checkout Transparente — o cliente nunca sai da loja.
Arquitetura modular, exatamente como pedido: MercadoPagoProvider,
PaymentService, WebhookService, PaymentRepository, PaymentController,
PaymentHooks — cada camada com uma responsabilidade só, nenhuma lógica
de pagamento dentro de componente React.

### Removido (substituído por esta entrega)
- `src/lib/pagamento/mercadopago.provider.ts` (Checkout Pro)
- `src/services/loja/mercadopago-checkout.actions.ts`
- Webhook antigo em `/api/pagamentos/mercadopago/webhook` — novo
  webhook agora em `/api/mercadopago/webhook`, como pedido.

### Adicionado
- **Tabela `pagamentos`** — histórico detalhado por tentativa
  (status, tipo, parcelas, valor líquido, taxa, QR Code/copia-cola do
  Pix, metadata cru do gateway pra depuração).
- **`configuracoes_gateway_pagamento`** — uma linha por gateway
  (estrutura já aberta pra Stripe/Asaas/PagSeguro no futuro).
- **Configurações → Pagamentos**: Public Key, Access Token (nunca
  exposto pro navegador do cliente), Webhook Secret, modo sandbox/
  produção, ativar/desativar, botão "Testar conexão", status (último
  teste, último webhook, último pagamento aprovado).
- **`/loja/checkout`**: dados do cliente → Pix (QR Code + copia-e-cola
  + cronômetro + status em tempo real via Realtime, nunca recarrega a
  página) ou Cartão (Card Payment Brick **oficial** do Mercado Pago —
  número/CVV/validade nunca chegam no nosso servidor, só o token final).
- **Webhook** (`/api/mercadopago/webhook`) — nunca confia no corpo da
  notificação, sempre confirma o status de verdade direto na API antes
  de mudar qualquer coisa.
- **Automação completa na aprovação**: baixa estoque real (aparelho
  vira "vendido", variante de lacrado desconta quantidade), cria venda
  de verdade (mesma tabela da loja física — aparece em relatórios
  normalmente), lançamento financeiro automático, confirmação por
  WhatsApp (melhor esforço — não derruba o pagamento se falhar).

### Limitação conhecida, documentada
Lançamento financeiro/venda de itens do tipo "lacrado" não tem custo
registrado ainda (`catalogo_lacrados_variantes` não guarda custo por
variante) — o item entra na venda com custo zero, então o lucro desse
item específico fica incompleto no relatório até essa lacuna do
catálogo mestre ser resolvida.

### Não testado ao vivo
Como sempre nesse tipo de integração — especialmente o Card Payment
Brick (tokenização de cartão no navegador) — não pôde ser validado de
ponta a ponta sem um ambiente real do Mercado Pago. Testa com cuidado
extra, de preferência em modo sandbox primeiro.

---

## [Fase 72] — Mercado Pago (Fase 2 combinada) + "Encontre seu iPhone ideal" + 3 itens da lista de conversão

### Mercado Pago — pagamento online de verdade
- Checkout Pro (redireciona pro checkout hospedado do Mercado Pago) —
  nunca lidamos com dado de cartão no nosso servidor, cobre Pix/cartão/
  boleto no mesmo fluxo.
- Botão "Pagar com Pix ou cartão" no carrinho, antes desabilitado,
  agora ativo — cria o pedido, gera a preferência de pagamento, redireciona.
- Webhook (`/api/pagamentos/mercadopago/webhook`) — nunca confia no
  corpo da notificação (poderia ser forjado); sempre busca o status de
  verdade direto na API do Mercado Pago antes de atualizar o pedido.
- Páginas de retorno: `/loja/pedido/sucesso` e `/loja/pedido/erro`.
- **Pendente de você**: definir `MERCADO_PAGO_ACCESS_TOKEN` como
  variável de ambiente na Vercel — nunca colado em chat.

### "Encontre seu iPhone ideal" — a funcionalidade destacada como mais valiosa
- Quiz de 3 perguntas (orçamento, prioridade, novo/seminovo) — cruza
  com o estoque REAL (lacrados com quantidade > 0, seminovos
  disponíveis), pontua por prioridade usando sinal real do nome do
  modelo (Pro Max pontua mais em câmera/desempenho, Plus/Max em
  bateria — não é especificação inventada, é padrão real da própria
  nomenclatura Apple).
- A IA só escreve a frase de explicação sobre os 3 candidatos JÁ
  selecionados por regra — nunca sugere nada fora da lista, nunca
  inventa especificação. Se a IA falhar, ainda mostra os candidatos
  reais, só sem a frase personalizada.
- Link em destaque no cabeçalho da loja (desktop e mobile).

### 3 itens fáceis da lista
- **Produtos vistos recentemente** — localStorage, mesmo padrão de
  carrinho/favoritos/comparador; só aparece se tiver histórico real.
- **Mapa** — endereço + link direto pro Google Maps.
- **Página "Por que comprar na Neotec?"** — comparativo honesto, sem
  exagero.

### Adiado — resto da lista de 25 itens
Histórico de preço, reserva com Pix, simulador de troca por IA,
certificado PDF de seminovo, fidelidade, frete com Correios,
calculadora de parcelas com slider, avaliações com foto, e o resto —
ficam pra próximas entregas.

---

## [Fase 71] — Correção: "b.map is not a function" na importação de tabela do fornecedor

### Causa raiz
`formatoJson: true` liga `response_format: {type: "json_object"}` na
OpenAI — esse modo EXIGE um objeto na raiz do JSON, array solto não é
aceito. O prompt pedia array solto (`[...]`), então a IA era forçada a
embrulhar de algum jeito (provavelmente `{"itens": [...]}`), e o código
só sabia lidar com array puro — chamava `.map()` direto em cima do
resultado do `JSON.parse`, sem checar o formato antes.

### Corrigido — arquivo alterado: `src/services/lacrados/lacrados-ia.service.ts`
- **Prompt**: agora pede explicitamente `{"itens": [...]}` — o único
  formato válido pro modo JSON forçado da OpenAI.
- **Schema Zod novo**: `itemBrutoSchema` (item individual) e
  `respostaIaSchema` (objeto com chave "itens") — valida a resposta da
  IA de verdade, não só confia no `JSON.parse`.
- **`normalizarRespostaIA()`** (nova função): aceita os dois formatos —
  array solto `[...]` OU objeto `{itens: [...]}` — sempre confirma
  `Array.isArray()` antes de qualquer `.map()`. Se nenhum dos dois
  formatos bater, lança erro claro em vez de quebrar com "map is not a
  function".
- Componente React (`atualizar-fornecedor-panel.tsx`) e a Server Action
  não precisaram mudar — já consumiam `result.data.itens`
  corretamente; o problema estava só na fronteira onde o JSON cru da
  IA vira dado estruturado, e é ali que a proteção foi colocada (mais
  robusto que espalhar `Array.isArray()` em cada `.map()` downstream).

---


## [Fase 70] — Correção de migração: "cannot change return type of existing function"

### Corrigido
- `create or replace function` não deixa mudar as colunas de retorno
  de uma função `returns table(...)` já existente — Postgres exige
  `drop function` antes. As Fases 68 e 69 tentaram adicionar coluna de
  retorno em 3 funções já existentes desde a Fase 58
  (`listar_aparelhos_disponiveis_loja`, `listar_produtos_loja`,
  `buscar_produto_loja`) sem fazer esse drop primeiro.
- Migração `fase70` corrige isso pra quem já começou a aplicar as
  migrações e travou no meio — segura rodar em qualquer ordem,
  independente de até onde a Fase 68/69 chegou antes de falhar.
- Arquivos originais (`fase68`, `fase69`) também corrigidos com o
  `drop function if exists` antes de cada `create function` — quem for
  aplicar tudo do zero no futuro não bate nesse mesmo erro.

---

## [Fase 69] — Módulo de Conversão e Engajamento: Fase 1 (dado real)

Primeira de 3 fases combinadas. Regra seguida à risca em tudo: nenhum
número de urgência/prova social é inventado — vendas, estoque e
economia vêm sempre de dado real ou de configuração explícita do
admin. Onde não existe dado suficiente, o elemento simplesmente não
aparece, em vez de mostrar algo fictício.

### Novo módulo — Configurações → Marketing & Conversão
- Config geral: desconto Pix (%), limite de "estoque baixo", toggle do
  contador de vendas.
- Barra superior rotativa: itens com texto/ícone/ordem, arrastar-e-
  soltar pra reordenar (reaproveita o mesmo componente do CMS da Home).
- Selos de confiança (biblioteca fixa: produto original, garantia,
  nota fiscal, loja física, assistência, pagamento seguro) — admin liga
  e desliga quais aparecem na faixa abaixo do botão comprar.

### Na loja pública
- Barra superior rotativa, visível em toda página da loja.
- Faixa de selos de confiança na página de produto.
- **Preço com economia real**: "De/Por/Economize" só aparece quando
  existe preço antigo configurado — nunca desconto inventado. Campo
  novo em produtos, aparelhos e variantes de lacrado.
- **Aviso de desconto Pix**, calculado de verdade a partir do
  percentual configurado.
- **Estoque real**: "Restam X unidades" só quando o estoque bate o
  limite configurado de verdade; senão, só "Disponível" — nunca
  urgência falsa.
- **Contador de vendas real**: soma de `venda_itens` de verdade
  vinculada ao produto (direto ou via aparelho) — nunca número
  aleatório. "Mais vendido" só aparece com 10+ vendas reais.
- **Badges de produto**: automáticos (mais vendido, últimas unidades —
  calculados) + manuais (novidade, promoção, oferta, escolha da
  equipe — admin escolhe por produto).
- **Favoritos**: mesmo padrão de carrinho/comparador (localStorage),
  preparado pra migrar pra conta de cliente quando existir login na loja.

### Adiado — Fases 2 e 3 (combinadas, não construídas ainda)
Avaliações, cupons, lista de espera, banners com agendamento, vídeo
por produto (Fase 2) — e "pessoas vendo agora", dashboard de
conversão, pop-ups, landing pages, IA flutuante (Fase 3, depende de
infraestrutura de analytics que ainda não existe).

---

## [Fase 66-68] — Catálogo Inteligente: Lacrados (catálogo mestre) + Seminovos estendido

Separação total entre as duas operações, como pedido. Lacrados ganhou
estrutura nova (catálogo mestre + variante + estoque por variante).
Seminovos reaproveitou a tabela `aparelhos` já existente — só ganhou
os 2 campos que faltavam.

### Lacrados — catálogo mestre novo
- `catalogo_lacrados_modelos` (29 modelos, iPhone 11 até 17 Pro Max) +
  `catalogo_lacrados_variantes` (cor × armazenamento, cada uma com
  quantidade e preço próprios). Semeado via Fase 67 — todas as
  variantes nascem com quantidade 0 (estrutura existe, nada é
  comprável até a equipe atualizar dado real).
- **Atenção**: cor/armazenamento de cada modelo foi levantado com
  cuidado (17/Air/Pro/Pro Max conferidos via busca; os demais vêm de
  conhecimento consolidado) — vale conferir contra o site da Apple
  antes de divulgar, cobre 6 anos de lançamento.
- Tela `/estoque/lacrados`: gestão manual (accordion por modelo,
  edição inline de quantidade/preço por variante) + **atualização via
  IA** — cola a tabela do fornecedor como chegou no WhatsApp, a IA
  extrai modelo/cor/armazenamento/preço e casa com o catálogo mestre.
  Nada é aplicado sem revisão: mostra o que encontrou correspondência
  (pré-selecionado) e o que não encontrou (aviso, precisa de atenção
  manual) antes de qualquer preço mudar de verdade.
- Loja pública: `/loja/lacrados` (lista modelos com estoque) e
  `/loja/lacrados/[modelo]` (seletor cor→armazenamento em cascata — só
  mostra combinação com estoque real, nunca deixa escolher uma
  variante indisponível). Descrição padrão única pra todo lacrado
  (garantia Apple, nota fiscal, parcelamento, retirada, entrega).

### Seminovos — estendido, não duplicado
- `aparelhos` ganhou `pecas_substituidas` (tela/bateria/carcaça) e
  `observacoes` — aparecem no formulário de cadastro (só quando
  condição é seminovo/usado) e na página de produto da loja, junto da
  saúde da bateria que já existia.

### Carrinho — terceiro tipo de item
- `ItemCarrinho`/`pedido_loja_itens` ganharam suporte a "lacrado" (além
  de produto/aparelho que já existiam) — `lacrado_variante_id` novo,
  mesma lógica de "cada item referencia exatamente um dos três".

---

## [Fase 64-65] — CMS da Home da Loja: blocos reordenáveis, Hero Slider

A home da loja deixa de ser conteúdo fixo em código — vira 100%
administrável em **Configurações → Home da Loja**, sem precisar de
deploy pra mudar banner, reordenar seção, ou programar campanha sazonal.

### Adicionado
- **Hero Slider**: múltiplos slides com imagem separada pra desktop e
  mobile, título, subtítulo, botão+link, prioridade, janela de data
  (ativa a partir de / até). Navegação por seta e bolinha, troca
  automática a cada 6s quando tem mais de um slide.
- **Seções reordenáveis** (`home_secoes`): banner, vitrine de produtos,
  categorias, trade-in, assistência/diferenciais, avaliações, vídeo,
  instagram, texto — arrastar-e-soltar pra reordenar
  (`@dnd-kit`), ativar/desativar, e a mesma janela de data do slider
  (é o mecanismo de "campanha sazonal sem mexer em código": a seção
  aparece e some sozinha pela data configurada).
- **9 componentes de bloco** (`components/loja/blocos/`), um por tipo
  de seção — a home renderiza dinamicamente na ordem configurada.
- **Semente** (Fase 65): o conteúdo que já existia fixo na home (hero,
  diferenciais, categorias, destaques, banner de trade-in) virou dado
  do CMS — nada some da tela depois da migração, só passa a ser
  editável.

### Destaques de produto (pedido explícito)
- Badge "Disponível em loja" na página de produto.
- **Saúde da bateria** (só pra seminovo/usado) com cor — verde ≥85%,
  amarelo 70-84%, vermelho abaixo disso.
- Bloco de garantia, retirada em loja e entrega/frete (informativo —
  não existe cálculo de frete automático, combinação continua via
  WhatsApp).

### Pendências que dependem de você
- **Logo "Neotec Brasil" em preto**: mencionada mas não anexada nessa
  entrega — continua usando o placeholder "N" até o arquivo ser enviado.
- Upload de imagem do Hero Slider usa bucket público (`loja-cms`) — URL
  fixa, sem expiração, adequado pra imagem de marketing (diferente do
  bucket privado usado pra mídia de conversa de cliente).

---

## [Fase 63] — Correção de build: tipo implícito na rota de comparação

### Corrigido
- `/api/loja/comparar` — `produtos.map((p) => ...)` sem tipo, porque o
  Supabase não gera tipo automático pra função SQL customizada
  (`comparar_produtos_loja`). Adicionadas interfaces explícitas
  (`ProdutoComparacaoRow`, `AparelhoBulkRow`) pro retorno das duas
  funções RPC usadas nessa rota.

---

## [Fase 62] — Loja: visual mais premium (identidade própria, sem cópia)

Contexto: foi pedido explicitamente pra copiar o visual da iPlace —
recusado (propriedade intelectual de outra empresa, mantenho esse
limite independente de como o pedido é formulado). Em vez disso,
elevei o visual com um padrão clássico de loja premium (contraste
claro/escuro alternado, tipografia mais confiante), com identidade
própria da Neotec.

### Melhorado
- **Hero**: tipografia bem maior (72px em telas grandes), textura
  sutil de pontos no fundo, animação de entrada suave.
- **Seção escura de contraste**: diferenciais (garantia, parcelamento,
  trade-in, assistência) agora numa seção preta — alternância
  claro/escuro é um padrão clássico de loja de tecnologia premium,
  cria ritmo visual em vez de tudo no mesmo tom.
- **Cards de produto**: imagem com gradiente sutil em vez de cinza
  chapado, zoom suave no hover.
- **Banner de trade-in**: gradiente diagonal em vez de cor sólida,
  cantos mais arredondados.
- Nova animação `reveal-up` (só aditiva no `tailwind.config.ts`, não
  muda nada do resto do app) — usada nas categorias da home.

---

## [Fase 60-61] — Loja Neotec: redesign completo + Trade-in + Busca + Comparador

### Trade-in
- Página `/loja/trade-in`: formulário coleta modelo, armazenamento,
  condição e observações do aparelho do cliente — vira uma solicitação
  (`solicitacoes_trade_in`), sem estimativa automática de valor (decisão
  combinada — equipe avalia e responde por WhatsApp).
- Nova aba "Trade-in" na tela **Pedidos da Loja**, com status e link
  direto pro WhatsApp do cliente.

### Busca inteligente
- Ícone de busca no cabeçalho abre um overlay de tela cheia — resultado
  ao vivo enquanto digita (debounce de 250ms, não busca a cada tecla).

### Comparador de iPhones
- Botão de comparar nos cards de iPhone/Android — barra flutuante
  aparece quando há 2+ selecionados, leva pra `/loja/comparar` (até 3
  aparelhos lado a lado: categoria, marca/modelo, armazenamento
  disponível, condição, preço a partir de).

### Redesign — Apple-inspirado, identidade própria
- **Home**: hero maior, seção de diferenciais (garantia, parcelamento,
  trade-in, assistência), banner de trade-in no rodapé.
- **Cards de produto**: parcelamento calculado ("ou 12x de RX sem
  juros") junto do preço, botão de comparar.
- **Página de produto**: imagem fica fixa ao rolar (`sticky`) em telas
  grandes, seção de garantia/assistência integrada com link direto pra
  `/consultar-os`.
- **Cabeçalho**: busca integrada, link "Troque seu usado" na navegação.

### Segurança — mesma disciplina da entrega anterior
Duas funções SECURITY DEFINER novas (Fase 61) — `comparar_produtos_loja`
e `aparelhos_disponiveis_loja_bulk`. A rota de comparação inicialmente
ia consultar a tabela direto (seria bloqueada por RLS sem sessão,
página pública) — corrigido antes de fechar a entrega, seguindo o
mesmo padrão das outras funções públicas da loja.

### Nota sobre migrações
`fase60` e `fase61` são independentes uma da outra e da Fase 58 — não
foi necessário editar nenhuma migração já entregue antes (evita risco
de você já ter aplicado e a alteração não pegar).

---

## [Fase 59] — Correção de build: tipo do Buffer no download de PDF

### Corrigido
- `NextResponse(pdfBuffer, ...)` — TypeScript não aceita `Buffer` do
  Node diretamente como `BodyInit`, mesmo sendo compatível em runtime
  (Buffer é uma subclasse de Uint8Array). Convertido pra
  `new Uint8Array(pdfBuffer)` — mesmo conteúdo, tipo compatível.

---


## [Fase 58] — Loja Neotec (Fase 1): catálogo, carrinho, checkout via WhatsApp

Substitui o redirecionamento pro neotecbrasil.com — a loja passa a
viver dentro do Neotec OS, em `/loja`. Inspirada na organização/
usabilidade da iPlace (categorias no topo, grade de produto, página de
produto com variação, carrinho), mas com identidade visual própria —
nada copiado (texto, imagem, ícone).

### Adicionado
- **Catálogo público**: reaproveita `produtos`/`aparelhos` já
  existentes — não duplica cadastro. Produto só aparece na loja depois
  de publicado explicitamente (`visivel_loja`), via nova ação
  "Publicar na loja" direto na tabela de produtos do Estoque.
- **Páginas**: home (categorias + destaques), categoria (grade
  filtrada), produto (com seletor de unidade específica em estoque —
  ex: escolher entre os iPhones 13 seminovos disponíveis, sem expor
  IMEI nem dado interno).
- **Carrinho**: client-side (localStorage, sem precisar de login pro
  cliente), quantidade ajustável, persiste entre visitas.
- **Checkout via WhatsApp** (Fase 1, funciona agora): cria um registro
  em `pedidos_loja` e abre o WhatsApp da loja com a mensagem já
  montada (itens, valores, nome do cliente).
- **Pedidos da Loja** (tela nova pra equipe): fila de pedidos
  recebidos, com status (novo/em atendimento/concluído/cancelado) e
  link direto pro WhatsApp do cliente.
- SEO: catálogo renderizado no servidor (Server Components), não
  buscado só no navegador — crawler recebe o HTML já pronto.

### Preparado, não ativo ainda — Fase 2 (Mercado Pago)
- `pedidos_loja.origem_fechamento` já distingue "whatsapp" de
  "pagamento_online", e `pagamento_id_externo` já existe pra guardar a
  referência da transação. Botão "Pagar com Pix ou cartão" já aparece
  na tela (desabilitado, "em breve") — falta só a integração de
  verdade com o Mercado Pago, que depende de você ter a conta criada.

### Segurança — verificado antes de entregar
Toda leitura pública passa por função SECURITY DEFINER (nunca a tabela
direto) — cliente da loja não autenticado nunca visualiza IMEI, custo,
nem dado de outro cliente. Criação de pedido é Server Action isolada
(`loja-pedido.actions.ts`) — Service Role Key nunca é importado em
nenhum arquivo que roda no navegador (conferido na auditoria final).

### Pendências que precisam da sua atenção
- **Número de WhatsApp da loja está com placeholder** (`5534999999999`)
  em `loja-footer.tsx` e `carrinho/page.tsx` — troca pelo número real
  antes de divulgar a loja.
- **Sem fotos de produto ainda** — os cards mostram um ícone genérico
  no lugar da foto. Fica pra uma próxima rodada se quiser conectar com
  o catálogo de fotos (Fase 43) ou um upload dedicado.

---

## [Fase 56-57] — Correção urgente da OS + PDV completo (indicação, cashback, garantia, PDF)

### Corrigido — urgente
- OS não abria: "Could not find the 'diagnostico_inicial' column ...
  in the schema cache". Confirmado que não era cache desatualizado
  (recarregar não resolveu) — a coluna genuinamente não existia no
  banco, apesar de estar numa migração antiga (Fase 18). Migração
  `fase56` reaplica a Fase 18 inteira, de forma seguperativos (`if not
  exists` em tudo).

### PDV — funcionalidades que faltavam
- **Garantia**: já existia conectada no backend (cria registro de
  garantia de verdade), só não tinha campo na tela — corrigido, aparece
  quando o carrinho tem algum aparelho.
- **Indicação**: select de "quem indicou" no carrinho, salvo em
  `vendas.indicador_id`.
- **Cashback de verdade**: antes existia só como rótulo de forma de
  pagamento, sem efeito nenhum no saldo. Agora: mostra o saldo do
  cliente selecionado, permite usar (abate do total, valida contra o
  saldo real antes de finalizar) e conceder (crédito nessa compra) —
  os dois geram movimento de verdade na tabela `cashback`.
- **CPF ao vender aparelho**: cadastro rápido de cliente ganhou campo
  de CPF; aviso aparece quando o carrinho tem aparelho e o cliente
  selecionado não tem CPF cadastrado (relevante pra nota/garantia).

### PDF de nota de venda
- Botão "Baixar PDF" na tela de venda — arquivo de verdade, gerado com
  `@react-pdf/renderer` (roda em Node puro, sem precisar de
  navegador/Puppeteer — mais leve e confiável em ambiente serverless).
  Diferente da impressão em HTML que já existia, esse é um download
  direto, estilo nota fiscal.

### Cuidado tomado — risco de view desatualizada
`vw_vendas_seguro` (mascara `lucro` pra quem não é admin) foi criada
fora das migrações que tenho acesso — não sei se ela expõe os campos
novos (garantia, cashback, indicação). Pra não arriscar quebrar a
mascaração de lucro recriando a view às cegas, o PDF busca esses 3
campos numa consulta separada, direto da tabela `vendas` (não são dado
sensível) — funciona independente do estado da view.

---

## [Fase 55] — PDV reconstruído (mesma lógica, experiência bem melhor)

O backend já suportava cliente, desconto e forma de pagamento
corretamente — o problema era a experiência: dropdown simples pra
navegar entre aparelhos/produtos (difícil de escanear numa loja com
estoque grande), sem busca, sem jeito rápido de cadastrar cliente novo
sem sair do fluxo, título "PDV rápido" passando sensação de atalho
limitado.

### Redesenhado
- **Busca ao vivo** — um campo só filtra aparelho (nome, IMEI, cor) e
  produto ao mesmo tempo, mostrados como cards clicáveis em vez de
  dropdown.
- **Cliente novo sem sair do fluxo** — botão ao lado do seletor de
  cliente abre um mini-formulário (nome + WhatsApp) inline; salva e já
  seleciona automaticamente, sem recarregar página.
- **Carrinho mais claro** — contador +/- pra quantidade de produto (em
  vez de digitar número), resumo com subtotal/desconto/total separados,
  carrinho fica fixo na tela ao rolar (`sticky`) em telas grandes.
- **Forma de pagamento em botões** (Pix, Dinheiro, Crédito, Débito,
  Boleto, Misto) — mais rápido de bater o olho e clicar do que abrir um
  dropdown.
- Título mudou de "PDV rápido" pra "Nova venda" — não é mais tratado
  como atalho, é o fluxo principal de vender.

### Mantido — nenhuma lógica de negócio mudou
Mesma Server Action (`finalizarVendaPDVAction`), mesmo schema de
payload, mesma criação de venda no banco. Só a experiência de montar o
carrinho antes de finalizar mudou.

---

## [Fase 54] — Visual dos documentos impressos, bem mais cuidado

### Redesenhado
Os 5 templates padrão (OS A4/cupom, Orçamento, Venda cupom, Recibo
cupom) — hierarquia mais clara, mais espaço em branco, cor da marca
(#2643D6) usada com intenção (badge do número do documento, destaque no
total do orçamento), seções com fundo sutil separando a informação,
cabeçalho com o "N" da Neotec em vez de só texto.

Mesmos placeholders de antes — nenhum código de renderização mudou, só
o HTML/CSS guardado no banco. `UPDATE` do conteúdo inteiro (não
substituição parcial de texto), mais seguro.

### Corrigido — bug real encontrado ao reescrever
O placeholder `{{itens}}` (Orçamento e Venda) estava com chave dupla
(escapada) desde a Fase 46/47 — deveria ser `{{{itens}}}` (tripla, HTML
cru), já que a lista de itens é um bloco de HTML montado por código,
não texto de formulário. Com chave dupla, a lista apareceria como texto
cru escapado (`&lt;div&gt;...`) em vez de renderizar as linhas de item
normalmente. Corrigido nesta mesma migração.

---

## [Fase 53] — Correção de build: qz-tray sem tipos TypeScript

### Corrigido
- Pacote `qz-tray` não publica tipos TypeScript, e não existe um
  `@types/qz-tray` real — build falhava com "implicitly has an any
  type". Criado `src/types/qz-tray.d.ts` com `declare module
  "qz-tray";` — resolve o build sem mudar nenhum comportamento em
  runtime (o módulo já era tratado como dado dinâmico, isso só formaliza
  isso pro TypeScript).

---

## [Fase 52] — Redesign do Portal do Cliente (consulta pública de OS)

Escopo combinado antes de implementar: só a busca que já existe hoje
(número da OS + telefone, resultado único) — consulta por CPF, página
de detalhe com timeline/fotos/downloads ficam pra uma entrega futura,
por não existirem ainda (achado durante a análise, não é regressão).

### Redesenhado
- Visual completo da página `/consultar-os` e do card de resultado —
  deliberadamente diferente do sistema interno (que é "ferramenta de
  precisão" pra quem trabalha na loja): aqui é cliente comum, no
  celular, querendo resposta em segundos. Muito espaço em branco,
  cantos macios, tipografia grande.
- Status mostrado com emoji + texto simples (📥 Recebido, 🔵 Em
  diagnóstico, 📋 Orçamento em análise, 🟡 Aguardando sua aprovação, 🟢
  Em reparo, 🧪 Em testes finais, ✅ Pronto para retirada, 📦 Entregue)
  — sem jargão técnico.
- Estado de carregamento (skeleton), estado vazio ("Não encontramos
  nenhuma Ordem de Serviço com esses dados" — nunca erro técnico) e
  botão "Nova pesquisa" bem cuidados.

### Adicionado — normalização do número da OS
- `consultar_os_publico` (função no banco) agora aceita `154`, `0154`,
  `OS154`, `os154`, `OS-154` como a mesma busca — extrai só os dígitos
  dos dois lados (o que a pessoa digitou e o número guardado) antes de
  comparar. O cliente nunca precisa saber que o número interno é
  "OS000154".

### Mantido — nenhuma lógica quebrada
Mesma consulta (RPC `consultar_os_publico`), mesma URL
(`/consultar-os`), mesmos campos obrigatórios (número + telefone),
mesma proteção de dados (a função SECURITY DEFINER continua expondo só
status/prazo/valor/observações públicas — nunca diagnóstico ou dado
interno).

---

## [Fase 50-51] — Módulo de Impressão: Fase 4 (Assinatura Digital) — plano completo

Última fase do plano de 4 aprovado pro módulo de impressão. Construída
de verdade (não só arquitetura vazia) — captura funcional, desativada
por padrão.

### Adicionado
- **Captura via canvas com Pointer Events** — mouse, dedo (touch) e
  caneta de tablet funcionam com o mesmo código, sem biblioteca externa
  nem detecção de dispositivo. `<CapturaAssinatura>` abre um modal com
  a área de assinar, "Limpar" e "Confirmar".
- Bucket privado `assinaturas` + tabela `assinaturas_digitais` — cada
  assinatura fica ligada a um documento (tipo + id) e um assinante
  (cliente ou técnico). Permite recapturar (upsert) se alguém errar o
  traço.
- **Toggle em Configurações → Impressão**: "Habilitar assinatura
  digital" — desativado por padrão, como pedido. Só aparece o botão de
  coletar assinatura nas telas quando ativado.
- Botões de "Assinatura do cliente" / "Assinatura do técnico" na tela
  de OS — mostra ✓ quando já coletada.
- **A assinatura aparece automaticamente no documento impresso**: o
  template de OS A4 agora tem os placeholders `{{{assinatura_cliente}}}`
  e `{{{assinatura_tecnico}}}` — se não tiver assinatura coletada,
  continua mostrando a linha em branco pra assinar na mão (like sempre
  foi); se tiver, mostra a imagem da assinatura digital ali.

### Corrigido durante a implementação
- Template de OS já semeado (Fase 47) tinha a linha de assinatura fixa,
  sem placeholder — quem já tivesse rodado a Fase 47 antes de esta
  fase existir não veria a assinatura digital aparecer no documento.
  Migração `fase51` faz `UPDATE` no texto já salvo, trocando pelo texto
  com placeholder — segura mesmo se a Fase 47 ainda nem tinha sido
  aplicada (nesse caso, 0 linhas afetadas, sem erro, porque o
  `fase47.sql` já foi corrigido pra nascer certo).

---

## Plano de impressão profissional — as 4 fases, concluídas
1. ✅ Fundação (templates, QR Code, documentos novos, checklist, histórico)
2. ✅ Configurações → Impressão (cadastro de impressoras, associação por documento)
3. ✅ Impressão direta via QZ Tray (não testado ao vivo pelo assistente — precisa validação com hardware real)
4. ✅ Assinatura digital (funcional, desativada por padrão)

---

## [Fase 49] — Módulo de Impressão: Fase 3 (Impressão direta via QZ Tray)

### Adicionado
- `PrintProvider` (abstração do lado do cliente — impressão roda no
  navegador, diferente do WhatsappProvider que roda no servidor):
  `BrowserPrintProvider` (o que já existia — abre aba, `window.print()`)
  e `QzTrayPrintProvider` (impressão direta de verdade, sem diálogo).
- **Detecção automática**: `usePrintProvider()` verifica se o QZ Tray
  está rodando no computador — sem precisar de toggle manual, já que
  isso é característica de cada máquina, não configuração de loja. Se
  não detectar, cai pro comportamento de sempre (abre aba nova).
- `<BotaoImprimir>` — substitui os botões antigos de impressão (OS,
  Venda, Recibo, Orçamento) por um componente único que tenta impressão
  direta e cai pro navegador automaticamente se não conseguir.
- `<BotaoTestarImpressora>` — o "Testar impressão" agora tenta mandar
  de verdade pra impressora específica via QZ Tray, não só abre uma
  página genérica.
- Rota `/api/impressao/[tipo]/[id]` — devolve o HTML pronto do
  documento (não uma página completa), é o que o QZ Tray consome antes
  de mandar pra impressora.

### Importante — infraestrutura local necessária
QZ Tray precisa estar **instalado e rodando em cada computador** que
for imprimir direto (baixa em qz.io) — isso é fora do alcance de
configurar remotamente, mesma natureza do Bridge do WhatsApp Web. Sem
QZ Tray instalado, tudo continua funcionando exatamente como antes
(abre aba, Ctrl+P) — ninguém perde funcionalidade.

### Limitação conhecida, documentada
Conexão com o QZ Tray está em modo **não assinado** (sem certificado
digital) — o QZ Tray mostra um popup de permissão local na primeira
conexão de cada sessão do navegador. Assinatura por certificado (evita
esse popup) exigiria um servidor de assinatura próprio — não construído
nesta entrega, fica documentado como possível melhoria futura.

### Não testado ao vivo
Diferente do resto do sistema, esta integração específica (QZ Tray) não
pôde ser testada de ponta a ponta pelo assistente — depende de
software local instalado numa máquina real. Vale testar com atenção
extra antes de confiar em produção.

---

## [Fase 48] — Módulo de Impressão: Fase 2 (Configurações → Impressão)

### Adicionado
- Tela **Configurações → Impressão**: cadastro de impressoras (nome,
  tipo A4/cupom/etiqueta, driver, padrão, status ativa/inativa, botão
  "Testar impressão"), associação de impressora por tipo de documento
  (padrão da loja inteira, ou só pra quem está configurando).
- Página `/impressao/teste` — abre o diálogo de impressão do navegador
  automaticamente, pra confirmar visualmente que a impressora física
  está funcionando. Enquanto a impressão direta (Fase 3, QZ Tray) não
  existe, é isso que "testar impressão" faz de verdade.
- Link pro histórico de impressões (Fase 1) direto da tela de
  Configurações → Impressão.

### Corrigido durante a implementação
- `impressora_documento_preferencia` usava `unique (loja_id, usuario_id,
  tipo_documento)` — mas NULL nunca é considerado igual a NULL numa
  unique constraint comum no Postgres, então duas preferências "da loja
  inteira" (usuario_id null) pro mesmo documento não seriam bloqueadas.
  Corrigido com dois índices únicos parciais (um pra usuário específico,
  um só pra usuario_id null) + o código do service faz busca manual
  antes de decidir entre criar ou atualizar, em vez de confiar em
  upsert com ON CONFLICT nessa coluna. Migração `fase48` criada como
  correção defensiva — funciona tanto se a Fase 46 já tinha sido
  aplicada com a constraint antiga quanto se ainda nem existia.

---

## [Fase 46-47] — Módulo de Impressão Profissional: Fase 1 (Fundação)

Plano em 4 fases aprovado antes de implementar (inventário do que já
existia: só OS tinha impressão, sem template, sem QR, sem histórico).
Esta entrega é a Fase 1 — fundação.

### Adicionado
- **Sistema de templates**: HTML com placeholders (`{{cliente}}`, etc.)
  guardado no banco (`documento_templates`), não preso ao React —
  editável sem deploy. Dois tipos de placeholder: `{{chave}}` (escapado,
  pra dado de formulário) e `{{{chave}}}` (HTML cru, só pra blocos
  montados por código nosso como QR e checklist — nunca pra dado de
  usuário, proteção contra XSS mantida).
- **5 templates padrão semeados** (OS A4, OS cupom, Orçamento A4, Venda
  cupom, Recibo cupom) — sistema funciona sem precisar cadastrar nada
  manualmente antes.
- **QR Code** — só em documentos do cliente (`?via=cliente`, padrão),
  nunca na via da loja (`?via=loja`). Aponta pro `/consultar-os`, que já
  existia e é público (Fase 8) — não precisou de portal novo. Página de
  consulta agora aceita `?numero=` na URL, pré-preenchendo o campo
  quando vem de QR escaneado.
- **Documentos novos**: Orçamento (A4), Venda (cupom), Recibo (cupom) —
  antes só existia impressão de OS.
- **Checklist completo na OS impressa**: campos que faltavam
  (microfone, alto-falante, auricular, flash, wifi, bluetooth,
  carregamento, sensor, vibração) adicionados em `checklist_os`.
- **Histórico de impressão**: toda impressão registrada (quem, quando,
  documento) — tela em Configurações → Impressão — Histórico, com
  reimprimir.
- Estrutura de impressoras (`impressoras`,
  `impressora_documento_preferencia`) e assinatura digital
  (`configuracoes_ia.assinatura_digital_habilitada`) já criadas no
  banco, preparadas pras Fases 2 e 4 — sem uso real ainda.

### Arquitetura confirmada
`PrintProvider` como conceito (Browser agora, QZ Tray na Fase 3) segue
a mesma lógica já usada pro WhatsApp — impressão direta de verdade
precisa de um agente rodando localmente em cada computador, o servidor
sozinho não alcança isso (mesma razão do Bridge do WhatsApp Web).

### Próximas fases (não implementadas ainda)
- Fase 2: Configurações → Impressão (cadastro de impressoras de
  verdade, preferência por usuário)
- Fase 3: impressão direta via QZ Tray
- Fase 4: assinatura digital

---

## [Fase 45] — Mensagem da IA ficando "aguardando" (relógio) no cliente

### Diagnóstico
Envio manual pro mesmo contato chegava normal — só a IA ficava travada.
Causa provável: a IA responde nos mesmos milissegundos em que a
mensagem do cliente chega, diferente de um humano (que demora
segundos/minutos digitando). Mandar mensagem "em cima" de acabar de
receber uma pode desestabilizar a sessão de criptografia do WhatsApp
Web — mesma categoria do erro "Bad MAC" já visto antes nessa conversa,
só que dessa vez afetando o envio, não a conexão inteira.

### Corrigido
- Pausa de 2 segundos antes da IA responder, dando tempo da sessão
  "assentar" entre receber e enviar. Não afeta o envio manual (que já é
  naturalmente mais devagar, por depender de alguém digitando).

### Também esclarecido nesta sessão (sem mudança de código)
- O bug de "mensagem some" era o número do vendedor (Configurações → IA
  → "WhatsApp do vendedor pra perguntas") sendo o MESMO número usado
  pra mandar mensagem de teste como cliente — toda mensagem desse
  número estava sendo interceptada como resposta pendente de pergunta,
  não como conversa nova. Comportamento correto do sistema, só
  confusão de teste — resolvido usando números diferentes pra cada
  papel (vendedor vs cliente de teste).

---

## [Fase 42-44] — Indicações, catálogo de fotos, IA pergunta pro vendedor

### Indicações (Fase 42)
- Módulo novo: pessoas de fora que indicam cliente recorrentemente,
  com saldo (crédito/retirada) — mesmo padrão de ledger já usado em
  Investidores. Campo `indicador_id` na Ordem de Serviço, com Select
  "Indicado por" no formulário.

### Catálogo de fotos + envio de imagem (Fase 43)
- Bucket público `catalogo-fotos` (diferente do bucket privado de
  mídia de conversa — são fotos genéricas de produto, sem dado de
  cliente, precisam de URL estável pro Bridge buscar a qualquer hora).
- Tela de gestão (upload + descrição + remoção). Seletor de foto no
  chat (busca por descrição, ex: "13 preto seminovo", clica e envia).
- `WhatsappProvider.enviarMidia` estendido pra aceitar `"imagem"` além
  de `"audio"`, com legenda opcional — Bridge aprendeu a mandar foto
  também, não só áudio.
- IA de Atendimento ganhou o campo `foto_solicitada` na resposta
  estruturada — quando detecta que uma foto ajudaria a conversa, busca
  no catálogo e manda sozinha (silenciosamente não faz nada se não
  achar, não avisa o cliente que "não achou foto").

### IA pergunta pro vendedor (Fase 44)
- Em vez de só pausar quando não sabe responder, a IA manda a pergunta
  direto pro WhatsApp pessoal do vendedor/dono (configurável em
  Configurações → IA) — a resposta dele é usada pra continuar
  atendendo o cliente original automaticamente, sem precisar abrir o
  sistema. Cliente recebe um aviso curto nesse meio tempo ("só um
  momento, vou confirmar").
- Tabela `ia_perguntas_equipe` guarda a fila (pergunta → resposta).
  Resposta do vendedor é reformulada pela IA numa frase natural antes
  de ir pro cliente (nunca menciona "perguntei pra equipe").
- Mensagem do número do vendedor é interceptada **antes** de qualquer
  automação normal (não vira lead novo por engano).
- Campo opcional — deixando vazio, comportamento continua o mesmo de
  antes (só pausa e cria follow-up).

### Corrigido durante a auditoria desta rodada
- `enviarFotoCatalogoAction` estava sendo importado do arquivo errado
  no seletor de foto do chat (import apontava pra
  `catalogo-fotos.actions`, mas a função vive em `whatsapp.actions` —
  faz mais sentido lá, é envio de mensagem). Corrigido antes de gerar
  o zip, não chegou a subir quebrado.
- `numero_vendedor_perguntas` existia no banco e no service, mas não
  estava exposto na tela de Configurações → IA — sem isso não tinha
  como configurar sem mexer direto no banco. Adicionado o campo no
  schema, action e painel.

---

## [Fase 41] — Foto recebida e áudio (gravar e enviar) no WhatsApp Web

### Adicionado
- Migração `fase41_storage_whatsapp_midia.sql`: bucket privado
  `whatsapp-media` no Supabase Storage. Privado de propósito — acesso
  só por link temporário assinado (5 minutos), nunca URL fixa pública.
- **Recebendo mídia**: o Bridge agora baixa a foto/áudio de verdade
  (`downloadMediaMessage` do Baileys), manda em base64 pro Neotec OS,
  que sobe pro Storage e guarda só o **caminho** em
  `whatsapp_mensagens.url_midia` (nunca a URL final, que expira).
- **Rota `/api/whatsapp-midia`**: gera o link temporário sob demanda —
  o `<img>`/`<audio>` do chat aponta pra cá, não direto pro Storage.
- **Gravando e enviando áudio**: botão de microfone no chat usa
  `MediaRecorder` do navegador, grava, sobe pro Storage, e manda via
  nova rota do Bridge (`/enviar-midia`) — chega no WhatsApp como
  mensagem de voz (ícone de áudio, não anexo de arquivo).
- `WhatsappProvider` ganhou `enviarMidia()` na interface — implementado
  de verdade no WhatsApp Web, `MetaCloudProvider` retorna erro claro
  (Meta tem fluxo de upload próprio, não implementado ainda).

### Ficou de fora, com honestidade
- **Enviar imagem/documento**: os botões continuam desabilitados —
  gravar áudio já cobre o pedido mais concreto (voz), imagem/documento
  de saída fica pra uma próxima rodada se precisar.
- **Mídia recebida pela Meta Cloud API**: só WhatsApp Web baixa mídia de
  verdade por enquanto — a Meta usa um fluxo de download em duas etapas
  diferente (webhook manda só um ID, precisa de chamada extra pra
  baixar), não implementado nesta entrega.

---

## [Fase 40] — Painel do cliente com toggle, funil avança sozinho

### Adicionado
- **Painel do cliente na conversa**: agora começa **fechado** por padrão,
  com botão pra abrir/fechar — não ocupa espaço da conversa até alguém
  pedir pra ver.
- **Funil avança automaticamente**: achado real — todo o "CRM
  inteligente" (score, temperatura, objeção) atualizava o card, mas
  nada nunca movia ele de etapa. Card ficava preso na etapa inicial pra
  sempre. Agora, quando a IA detecta engajamento real (qualquer sinal de
  compra, ou temperatura sair de "frio"), o card avança pra próxima
  etapa — só uma vez, saindo da etapa mais inicial do funil. Dali pra
  frente, o resto do funil continua sendo movido manualmente pela
  equipe (decisão deliberada — não quis a automação decidindo o funil
  inteiro sozinha, só destravar o primeiro passo).

### Limitação conhecida, documentada
O avanço automático só roda quando a **IA de Atendimento está
respondendo de verdade** (dentro do fluxo dela) — se "Atendimento
automático" estiver desligado em Configurações → IA, os cards
continuam só avançando manualmente, como sempre foi.

---

## [Fase 39] — Mensagem do celular sincroniza, e IA insiste mais antes de pausar

### Corrigido — mensagem respondida direto pelo celular não aparecia
O Bridge ignorava de propósito toda mensagem marcada `fromMe` (pra não
duplicar o que o próprio Neotec OS manda) — mas o WhatsApp marca do
mesmo jeito uma mensagem mandada pelo sistema e uma respondida direto
no celular vinculado, não dá pra distinguir só pela mensagem. Agora o
Bridge encaminha toda mensagem `fromMe` pra uma rota nova
(`/api/integracoes/whatsapp-web/mensagem-saida`), que decide: se já
existe uma linha com esse `whatsapp_message_id` (mandada pelo próprio
Neotec OS), ignora como eco; se não existir depois de checar 3 vezes
(dá tempo do envio pelo sistema terminar, evita falso positivo por
corrida), é mensagem nova do celular — grava e pausa a IA (mesma regra
de "assumir conversa" que já existia pro envio manual dentro do sistema).

### Alterado — IA não pausa mais sozinha quando o lead fica "quente"
Decisão do dono do produto: a IA agora **continua tentando fechar a
venda** quando o cliente demonstra interesse forte, em vez de escalar
pra humano automaticamente. Só pausa nos dois casos que protegem contra
informação errada: cliente pede atendimento humano explicitamente, ou a
própria IA não tem confiança pra responder. "Quente" virou um aviso pro
time (follow-up informativo, prazo de 1h, sem pausar nada) — a IA só
para de verdade quando alguém aperta o botão manual.
- Prompt de sistema reforçado: quando o lead está quente, a IA agora é
  instruída a perguntar ativamente o que falta pra fechar (forma de
  pagamento, reserva, dúvida final) — não só responder passivamente.

---

## [Fase 38] — Correção importante: mesmo bug da Fase 37, achado em mais 3 lugares

### Corrigido
- **`getActiveProvider()`** (resolver de WhatsApp — Meta ou WhatsApp Web):
  usava client de sessão. Sem sessão (webhook), a RLS não achava a
  configuração, caía no padrão `"meta_cloud"` mesmo com WhatsApp Web
  selecionado — e como a Meta não estava configurada de verdade, todo
  envio da IA falhava com "Authentication Error". Envio manual
  funcionava normal (esse caminho tem sessão), por isso o sintoma
  confundia: "manual funciona, só a IA não manda nada".
- **`enviarMensagemIA()`**: mesma causa, uma camada abaixo — a gravação
  da mensagem em `whatsapp_mensagens` também usava client de sessão,
  falhando por RLS mesmo depois do envio (quando funcionava) já ter
  dado certo.
- **`buscarPrecoParaAtendimento()`** e **`buscarPrioridadeBuscaPreco()`**:
  mesma causa — a busca de preço (Estoque/Cotações) que a IA usa sempre
  voltava vazia sem sessão, fazendo a IA nunca achar preço nenhum.
- Todos os 4 corrigidos pra Service Role Key. As funções de **escrita**
  que ficam no mesmo arquivo (`salvarPrioridadeBuscaPreco`,
  `criarMapeamentoEmojiCor`, etc.) foram deixadas com client de sessão
  DE PROPÓSITO — são protegidas por RLS de cargo (admin/gerente), e
  trocar pra Service Role enfraqueceria essa proteção. Varredura
  completa do caminho do webhook confirmou que não sobrou mais nenhum
  client de sessão em código que roda sem usuário logado.

---

## [Fase 37] — Correção importante: IA de Atendimento falhava silenciosamente (sem sessão de usuário)

### Corrigido
- `buscarConfiguracaoIA()` usava o client de sessão de usuário
  (`createClient()`). Isso funciona normal quando chamado da tela
  Configurações → IA (tem sessão), mas a IA de Atendimento e o
  follow-up de recuperação de venda rodam dentro do processamento do
  **webhook** — servidor conversando com servidor, sem NENHUMA sessão de
  usuário. Sem sessão, a política de RLS não achava a configuração, a
  função retornava `null`, `getActiveAIProvider()` lançava erro **antes**
  de sequer tentar chamar a IA — e como esse erro específico acontece
  antes do laço de tentativas em `executarPromptIA`, não gerava nem
  linha em `ia_logs`. O sintoma: mensagem chegava, a conversa era pausada
  automaticamente (proteção contra erro técnico), mas sem nenhuma
  resposta e sem rastro nos logs — parecia que a IA nunca tinha tentado.
- Corrigido: `buscarConfiguracaoIA()` agora usa Service Role Key —
  funciona igual com ou sem sessão de usuário.
- Central de Cotações não foi afetada por esse bug (a interpretação
  roda numa Server Action disparada por usuário logado, então tinha
  sessão) — só os caminhos disparados por webhook (Atendimento, cron de
  follow-up) estavam quebrados.

---

## [Fase 36] — Redesign visual estrutural (aprovado após inventário + plano)

Diferente das rodadas anteriores (aditivas — mais card, mais gráfico, em
cima da mesma base visual), esta mexeu na BASE: tokens, tipografia,
componentes compartilhados. Isso propaga a mudança pras 51 páginas do
sistema de uma vez, sem precisar tocar cada tela individualmente.

### Camada 1 — Global (afeta o sistema inteiro)
- Sidebar aprofundada pra quase-preto (`#0B0D12`, era `#11131A`) —
  reforça o "chrome de controle" contra o conteúdo claro.
- Raio de canto reduzido: cards de 16px → 8px, controles de 10px → 6px.
  Sombra praticamente removida (`shadow-card` quase zero) — definição
  agora vem de borda de 1px, não de profundidade simulada.
- Fonte de display trocada: Sora → **Space Grotesk** (mais geométrica e
  angulosa — menos "app de consumo", mais "ferramenta técnica").
- Duas classes utilitárias novas, usadas em todo o sistema a partir de
  agora: `.neotec-dado` (números tabulares monoespaçados — todo valor
  grande de dashboard/score/dinheiro) e `.neotec-id-tag` (identificador
  estilo etiqueta — telefone, IMEI, número de OS).
- `PageHeader` (usado em quase toda tela): título maior, divisor sutil.
- Header mais compacto (16 → 14 de altura), alinhado com o bloco de logo
  da sidebar.

### Camada 2 — Dashboard
- `HeroStatCard` novo: linha de 6 cards grandes no topo (Faturamento,
  Vendas, Leads, Assistência, WhatsApp, IA) — tratamento visual
  deliberadamente diferente dos indicadores secundários (ícone como
  marca d'água, número em display, sem badge colorido ao redor).

### Camada 3 — CRM (Kanban)
- Avatar com iniciais no card (não existe upload de foto de cliente no
  sistema — iniciais é a alternativa honesta, não fingi ter uma foto).
- Telefone com `.neotec-id-tag`, score e valor com `.neotec-dado`.
- Produto desejado, temperatura, próxima ação, última interação já
  existiam (Fase 32) — só receberam o tratamento visual novo.

### Camada 4 — WhatsApp
- Telefone no cabeçalho do chat e na lista de conversas com
  `.neotec-id-tag`. Bolhas de mensagem herdam o raio menor
  automaticamente (via token compartilhado).

---

## [Fase 35] — Correção: eu tinha removido um campo real por engano na Fase 34

### Corrigido
- Na Fase 34, ao corrigir `clientes.temperatura` (que realmente não
  existia), removi por engano `temperatura` de `Conversa` também,
  presumindo (errado — pesquisa incompleta minha) que fosse tipo morto.
  `conversas` é uma tabela real, existe desde a Fase 1, usada na aba
  "Conversas" do Cliente 360° (`cliente-profile-tabs.tsx`) — e
  `temperatura` sempre foi uma coluna real dela, documentada
  explicitamente como "continua existindo" na própria Fase 10.
- **São três conceitos parecidos de nome, genuinamente diferentes**,
  cada um em sua tabela: `conversas.temperatura` (Fase 1, aba Conversas
  do Cliente 360°), `WhatsappConversa` (Fase 9, sistema de mensagens de
  verdade), `clientes.temperatura` (Fase 28, IA de Atendimento + Kanban).
  As três agora coexistem corretamente nos tipos.
- A migração da Fase 34 (criar `clientes.temperatura`) continua válida e
  necessária — o erro foi só na remoção indevida do campo de `Conversa`,
  não na adição em `Cliente`.

---

## [Fase 34] — Correção importante: clientes.temperatura nunca existiu no banco

### Corrigido
- Desde a Fase 28 (IA de Atendimento), várias partes do código
  referenciavam `clientes.temperatura` (o Kanban do CRM, o orquestrador
  da IA atualizando a temperatura do lead) — mas a coluna **nunca foi
  criada de verdade** no banco. O `temperatura: TemperaturaLead` que
  existia nos tipos pertencia a uma interface `Conversa` morta (nunca
  importada em lugar nenhum do projeto — sobra de um rascunho bem
  antigo), não ao `Cliente` real.
- Efeito prático até agora: a IA tentava gravar a temperatura do
  cliente a cada mensagem e isso falhava contra o banco real
  silenciosamente (sem travar o fluxo, mas sem gravar nada também); o
  Kanban não tinha como mostrar a cor de temperatura corretamente.
- Migração `fase34_temperatura_cliente.sql`: cria a coluna de verdade em
  `clientes` (`quente`/`morno`/`frio`, padrão `frio`). `Cliente` no
  TypeScript agora tem o campo certo; `Conversa` (tipo morto) perdeu o
  campo que nunca deveria ter tido.

---

## [Fase 33] — Correção: cron ajustado pro limite do plano Hobby da Vercel

### Corrigido
- `vercel.json` pedia execução de hora em hora (`0 * * * *`) — Vercel
  Hobby só permite 1x por dia. Ajustado pra `0 17 * * *` (14h Brasília).
  Efeito prático: o estágio D+0 ("algumas horas depois") deixa de ser
  preciso — dispara no mesmo dia se o cliente parou de responder de
  manhã, ou no dia seguinte se foi à tarde. D+1/D+3/D+5 não são afetados
  de forma relevante, já que são medidos em dias inteiros. Precisão de
  hora em hora exigiria o plano Pro da Vercel — registrado como
  limitação de infraestrutura, não de código.

---

## [Fase 32] — CRM inteligente: lead score, follow-up de recuperação automático, relatórios

### Infraestrutura nova: Vercel Cron
A sequência de follow-up (D+0/D+1/D+3/D+5) precisa de checagem periódica
— "algumas horas depois do cliente parar de responder" não é algo que
dispara sozinho por evento, precisa de algo perguntando "já passou
tempo suficiente?" de tempos em tempos. Implementado como Vercel Cron
Job (`vercel.json`, roda de hora em hora) chamando
`/api/cron/follow-up-vendas`, autenticado por `CRON_SECRET` (não por
sessão de usuário — rota liberada no middleware, protegida por dentro).

**Atenção**: o plano Hobby da Vercel historicamente só permite cron 1x
por dia, não de hora em hora — pra granularidade fina como "algumas
horas depois" funcionar de verdade, pode ser necessário o plano Pro.
Confirme isso no painel da Vercel antes de contar com o D+0 funcionando
no mesmo dia.

### Adicionado
- Migração `fase32_crm_inteligente.sql`: `crm_cards` ganha `score`,
  `objecao`, `resumo_ia`, `proxima_acao`, `status_recuperacao`
  (ativo/sem_retorno/recuperado), `sequencia_followup`,
  `ultima_resposta_cliente_em`, `perdido`, `motivo_perda`.
  `crm_score_eventos` guarda cada motivo de pontuação (não só o total).
- **Lead score**: pesos fixos em código (perguntou preço +10,
  disponibilidade +20, condição de pagamento +30, compra hoje +25,
  reserva +30, comparou modelos +15) — a IA detecta QUAL sinal apareceu,
  o código soma os pontos. Mantém auditável, evita a IA "inventar" score
  diferente a cada chamada.
- **Temperatura refinada**: critérios específicos no prompt (quente =
  quer comprar/perguntou pagamento/pediu reserva/comparou modelos; morno
  = pesquisando; frio = só pediu informação).
- **Recuperação de objeção de preço**: "achei caro" não perde a venda —
  a IA pergunta o valor que o cliente tinha em mente e oferece verificar
  a melhor condição, em vez de desistir.
- **Follow-up de recuperação automático**: sequência D+0 (3h sem
  resposta) → D+1 → D+3 → D+5 (final, marca "sem retorno"). Mensagens
  baseadas nos templates definidos pelo dono do produto, com a IA
  personalizando pro contexto (nome, produto, resumo da conversa) — se a
  IA falhar, cai pro template puro (isso roda sem supervisão humana,
  precisa sempre mandar algo). Respeita IA pausada — humano assumiu a
  conversa, o follow-up automático não passa por cima.
- **Card do Kanban enriquecido**: badge de score, resumo da IA, badge de
  objeção, badge de "sem retorno"/"recuperado pela IA", próxima ação
  sugerida, botão "Marcar como perdido" (com motivo) / "Reabrir".
- **Relatórios do CRM** (`/crm/relatorios`): total de leads, taxa de
  conversão (cliente com pelo menos 1 venda concluída ÷ total de leads),
  tempo médio até fechar, vendas por vendedor (reaproveita
  `obterDesempenhoEquipe`, já existente), motivos de perda, contagem de
  recuperados pela IA e sem retorno.

### Ficou de fora, com honestidade
- **"Aprendizado da IA" (quais mensagens convertem mais, qual abordagem
  funciona melhor)**: não implementado como análise automática — exigiria
  volume de dados histórico + um pipeline de correlação mensagem→
  resultado que ainda não existe. O que ESTÁ pronto agora é a **captura**
  dos dados que essa análise precisaria (score events, motivo de perda,
  recuperação pela IA) — a base pra fazer isso depois, não a análise em
  si.
- Score e temperatura continuam sendo classificados pela IA a cada
  mensagem — não há ajuste automático de peso com base em resultado
  passado (isso seria a parte de "aprendizado" mencionada acima).

---

## [Fase 31] — Evolução da Central de Comunicação

Auditoria prévia confirmou que boa parte do pedido já existia (IA
ativa/pausada, status de entrega, tempo real, painel do cliente, RLS
multi-loja) — o esforço foi todo nos itens genuinamente novos.

### Adicionado
- **Chat**: auto-scroll pra mensagem mais recente (só quando o usuário já
  estava perto do fim — não interrompe quem está lendo mensagens
  antigas), botão "Ir para mensagem mais recente" quando necessário,
  separador de dia ("Hoje"/"Ontem"/data), animação sutil em mensagem
  nova, seletor de emoji (sem dependência nova — Popover não existia no
  projeto, implementado com estado local + clique-fora).
- **Lista de conversas**: busca por nome/telefone, filtros (Todos / Não
  lidas / IA ativa / Aguardando humano).
- **Badge de não lidas no menu lateral** ("Comunicação" com contador
  vermelho), em tempo real via Realtime — aparece na sidebar desktop e
  no menu mobile.
- **Notificações configuráveis** (`Configurações → Notificações`): som
  (beep sintetizado via Web Audio, sem arquivo externo), notificação
  desktop, auto-abrir conversa nova. Guardado em `localStorage` de
  propósito — é preferência do dispositivo/navegador, não da loja (única
  exceção válida à regra geral de não usar localStorage no projeto).
- **Ações rápidas no chat**: Criar OS e Criar Orçamento (levam pra tela
  certa com o cliente já pré-selecionado via `?clienteId=`), Adicionar
  observação (cria follow-up urgente no CRM na hora).
- **Painel do cliente enriquecido**: tags computadas (Novo cliente /
  Cliente antigo / Compra realizada / Em assistência / VIP) e etapa
  atual no funil do CRM, com a cor da etapa.

### Ficou de fora, com honestidade
- **Enviar catálogo / Enviar localização**: dependem de conteúdo real
  que ainda não existe configurado (PDF do catálogo, coordenadas da
  loja) — um botão sem o que enviar seria pior que não ter o botão.
- **Envio de imagem/documento/áudio/vídeo**: continua dependendo de
  Storage + endpoint de mídia (Cloud API/Bridge), decisão já registrada
  desde a Fase 9.
- **Preview da última mensagem na lista de conversas**: exigiria uma
  consulta adicional por conversa (subquery ou join complexo) — avaliado
  como não crítico frente ao resto do escopo desta rodada.
- **Paginação/carregamento incremental na lista de conversas**: não
  implementado — interage de forma não trivial com o Realtime (que
  insere no topo da lista); no volume de uma loja física isso não é
  gargalo real ainda. Fica documentado como próximo passo se o volume
  crescer muito.

---

## [Fase 30] — Redesign visual: dashboard com gráficos, CRM enriquecido, painel do cliente na conversa

Escopo revisado por auditoria antes de implementar — Design System (Dialog,
StatusBadge, PageHeader, skeletons) já existia da Fase 20, não foi refeito.

### Decisão de arquitetura de navegação
A reestruturação de sidebar em submenus aninhados (CRM > Clientes/
Conversas/Oportunidades, Vendas > Produtos/Estoque/Orçamentos...) foi
avaliada e **não implementada como pedido** — reorganizaria itens hoje
independentes em sub-itens de outro módulo, mudando a arquitetura de
navegação que a equipe já usa (decisão pensada na Fase 10), não só o
visual. Em vez disso, refinei o que já existe: transição mais suave no
hover/ativo, indicador de página atual com opacidade animada, ícone reage
ao estado ativo. Fica registrado como decisão pra revisitar se o dono do
produto confirmar que quer a reestruturação completa mesmo.

### Adicionado
- **Dashboard**: cards que faltavam (Vendas hoje, Faturamento hoje,
  Novos clientes hoje, OS em andamento, Follow-ups atrasados — esse
  último reaproveita `categorizarFollowups`, já existente, não duplica
  lógica). 4 gráficos novos (recharts, já era dependência): vendas por
  período, origem dos clientes, funil do CRM, desempenho da equipe.
- **CRM**: card do Kanban agora mostra telefone, origem, temperatura
  (com `StatusBadge` colorido e borda lateral por cor), última interação
  — além do que já existia (produto/título, valor, tags, indicador de
  conversa). Animação sutil de entrada quando o card muda de coluna
  (`animate-fade-in`, token já existente da Fase 20 — sem adicionar
  biblioteca de animação nova).
- **Comunicação**: painel lateral com informações do cliente na tela de
  conversa (compras, OS em aberto, garantias ativas, cashback) — visível
  em telas grandes, link direto pro perfil completo. Reaproveita
  `obterSaldoCashback` já existente.
- Paleta de cores conferida contra o pedido (azul tecnológico, verde,
  vermelho, âmbar) — já batia, nenhuma mudança necessária.

---

## [Fase 29] — Correção: erro de build no interpretador de cotações

### Corrigido
- `cotacoes-ia.service.ts` usava `.map().filter((item): item is Tipo => item !== null)`
  pra descartar itens sem preço válido — o TypeScript não conseguia
  provar a substituição de tipo de forma confiável nesse encadeamento
  específico, quebrando o build (`npm run build` falhava). Reescrito com
  um loop `for...of` simples, empurrando pro array só os itens válidos —
  mesmo resultado, sem a ambiguidade de tipo.

---

## [Fase 27-28] — Central de Cotações Inteligente + IA de Atendimento

### Central de Cotações Inteligente (Fase 27)
- Migração `fase27_central_cotacoes.sql`: `cotacoes`, `cotacao_itens`,
  `mapeamento_emoji_cor` (configurável, semente com os 7 emojis da
  missão original), `prioridade_busca_preco` (configurável — Estoque →
  Seminovos → Lacrados → Fornecedores por padrão). `categoria` e
  `fornecedor` são texto livre, não enum — permite qualquer categoria
  sem migração nova, como pedido.
- **Motor de interpretação por IA** (`cotacoes-ia.service.ts`): o prompt
  entende sequência de bateria como múltiplos aparelhos (ex:
  "90%⚫️90%🩶92%💛93%⚪️" → 4 itens separados), usa o mapa de emoji do
  banco (não hard-coded), nunca inventa preço — item sem preço claro é
  descartado, não estimado.
- **Nova Cotação**: colar texto → "Interpretar com IA" → prévia
  totalmente editável (cada campo, adicionar/remover linha) → só depois
  salva. IA nunca grava direto.
- Histórico nunca apaga — arquivar/reativar/duplicar. Comparação entre
  duas cotações (subiu/caiu/só numa das duas, com percentual). Dashboard
  com última importação, preço médio, quantidade por categoria, gráfico
  de evolução (recharts).
- Busca rápida **sem IA** — parser determinístico, cobre os exemplos da
  missão ("15 pro", "16 preto", "14 acima de 90%", "13 256"...). Decisão
  deliberada: latência de chamada de IA a cada busca seria ruim demais
  pra "pesquisa extremamente rápida".
- Configurações → Cotações: mapeamento de emoji (adicionar/remover) e
  reordenar prioridade de busca.

### IA de Atendimento (Fase 28)
- Migração `fase28_ia_atendimento.sql`: `configuracoes_ia.atendimento_automatico_ativo`
  (flag PRÓPRIA, separada de "IA ativa" — dá pra ligar IA só pra
  Cotações sem deixar ela falar com cliente ainda), `whatsapp_conversas.ia_pausada`,
  `whatsapp_mensagens.enviado_por_ia`.
- **4 regras de escalonamento pra humano**, definidas pelo dono do
  produto: cliente classificado como "quente" (reaproveita o campo
  `temperatura` que já existia em `clientes`, não é conceito novo),
  cliente pede atendimento humano explicitamente, IA sem confiança pra
  responder, e botão manual de pausa em toda conversa. Qualquer uma
  delas pausa a IA naquela conversa e cria um follow-up urgente (15 min)
  no CRM.
- **Nunca inventa preço**: busca primeiro (RAG simples — Estoque →
  Seminovos → Lacrados → Fornecedores, na ordem configurada em
  Configurações → Cotações), injeta o resultado real no prompt como
  fato. Sem resultado nenhum, a IA admite que não sabe e escala.
- Auto-pausa quando um humano manda mensagem manualmente na conversa —
  "assumir conversa" implícito, sem precisar de ação extra.
- Chat: selo "🤖 IA" nas mensagens que a IA mandou, botão "IA ativa /
  IA pausada" no cabeçalho de cada conversa.

### Confirmado por auditoria antes de implementar
Central de Cotações é domínio separado do estoque (`produtos`/`aparelhos`)
de propósito — cotação é oferta de fornecedor, nunca vira inventário da
Neotec automaticamente. IA de Atendimento só entra em produção depois
que Central de Cotações estiver validada em uso real, conforme decidido.

---

## [Fase 26] — Infraestrutura central de IA (multi-provedor)

Base pra Central de Cotações Inteligente (próxima fase) e qualquer
módulo futuro que precisar de IA — mesmo padrão de abstração já usado
pro WhatsApp (`WhatsappProvider`), aplicado aqui pra `AIProvider`.

### Adicionado
- Migração `fase26_infraestrutura_ia.sql`: `configuracoes_ia` (provedor
  ativo, modelo, temperatura, limite de tokens, prompt de sistema,
  ligado/desligado), `ia_logs` (toda chamada, sucesso ou erro, tokens,
  custo estimado, duração), `ia_cache` (preparado, opcional por chamada).
- **`AIProvider`**: interface única. Implementações reais: `OpenAIProvider`
  (padrão ativo) e `AnthropicProvider` (segunda implementação completa,
  não só um stub — confirma que a abstração funciona de verdade com mais
  de um provedor). `GeminiProvider` e `LocalProvider` são stubs
  explícitos, com erro claro se selecionados antes de serem
  implementados de verdade.
- **`executarPromptIA()`**: ponto único de entrada pra IA no sistema
  inteiro — retry (3 tentativas, backoff simples), timeout (30s por
  provider), log automático, cache opcional por `cacheKey`. Nenhum
  módulo deve chamar um provider diretamente.
- **Configurações → IA**: escolher provedor/modelo, ativar/desativar,
  temperatura, limite de tokens, prompt de sistema, botão "Testar
  conexão" (chama a IA de verdade com um prompt trivial), painel de
  consumo estimado (chamadas, tokens, custo aproximado, taxa de sucesso
  dos últimos 30 dias).

### Decisão de segurança
A API Key em si **nunca** fica no banco nem trafega pro navegador — vive
só em variável de ambiente (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`,
`GEMINI_API_KEY`). A tela de Configurações mostra se cada provedor tem
chave configurada (✓/✗), não edita o valor. Todo o resto (provedor
ativo, modelo, comportamento) fica no banco, trocável sem deploy.

### Confirmado por auditoria antes de implementar
Não existia nenhuma IA/atendente construído no Neotec OS até esta fase —
a única menção a "IA" no código era um comentário indicando ausência
dela. "IA do atendimento" continua fora do escopo desta entrega — é a
Central de Cotações (próxima fase) que vai consumir essa infraestrutura
primeiro.

---

## [Fase 25] — CRM em tempo real

### Adicionado
- Migração `fase25_realtime_crm.sql`: Realtime habilitado em `crm_cards`,
  `crm_followups` e `retornos`.
- `useCrmRealtime` / `CrmRealtimeListener`: diferente do chat (Fase 24),
  os cards do Pipeline dependem de dado combinado (cliente, tags,
  conversa vinculada) que o payload puro do Realtime não traz pronto —
  em vez de duplicar a lógica de junção no navegador, o hook só escuta
  mudança em `crm_cards`/`crm_followups` e pede pro Next.js buscar os
  dados de novo (`router.refresh()`, com debounce de 600ms pra não
  disparar várias vezes seguidas se chegar mensagem em rajada).
- Resultado prático: lead criado automaticamente por mensagem nova do
  WhatsApp aparece no Pipeline sozinho, sem precisar recarregar a tela.

---

## [Fase 24] — Central de Comunicação em tempo real + notificação do navegador

### Adicionado
- Migração `fase24_realtime_comunicacao.sql`: Realtime habilitado em
  `whatsapp_conversas` e `whatsapp_mensagens` (só `integracoes_whatsapp`
  tinha isso até agora).
- `ChatPanel`: mensagem nova (recebida ou enviada) aparece na conversa
  aberta sozinha, sem precisar recarregar a página. Atualização de
  status de entrega (enviado → entregue → lido) também chega em tempo
  real.
- `ConversasList`: lista de conversas atualiza sozinha — conversa nova
  aparece, contador de não lidas muda, ordenação por última mensagem se
  ajusta — tudo sem F5.
- **Notificação do navegador**: mensagem de entrada dispara notificação
  nativa quando a aba não está em foco (pede permissão uma vez,
  silenciosa se negada). Só notifica mensagem do CLIENTE — nunca a que a
  própria equipe manda.

---

## [Fase 26] — WhatsApp Web: suporte a contas migradas pra LID

### Contexto
O WhatsApp está migrando parte das contas pra um identificador interno
("LID"), diferente do número de telefone — pra algumas contas, o
telefone real simplesmente não fica disponível pro Bridge nenhuma hora.
Isso quebrava tanto o recebimento (telefone errado salvo) quanto a
resposta (resolução por telefone falhava).

### Adicionado
- Migração `fase23_jid_envio_whatsapp_web.sql`: coluna
  `whatsapp_conversas.jid_envio` — guarda o identificador exato de
  resposta que o WhatsApp deu na mensagem recebida (LID ou telefone),
  separado do `telefone` (que continua só pra exibição/achar-criar
  cliente).
- `WhatsappProvider.enviarTexto` ganhou um terceiro parâmetro opcional
  (`jidDireto`) — Meta Cloud API ignora, WhatsApp Web usa quando
  disponível, evitando depender de resolver telefone pra responder.
- Bridge: `/enviar` aceita `jid` direto agora; só tenta resolver por
  telefone (`onWhatsApp`) quando não tem o JID de uma conversa anterior.
- Logs de diagnóstico adicionados no Bridge (`messages.upsert` recebido,
  mensagem processada, confirmação do Neotec OS) — antes só logava erro,
  dificultando saber se o problema era "não chegou" ou "chegou e falhou
  em algum ponto depois".

---

## [Fase 25] — Correção: formato do telefone (causa raiz de envio falhar e leads duplicando)

### Corrigido
- **Telefone salvo no cadastro nunca tem "55"** (código do Brasil) — só
  DDD + número (`clientes.schema.ts` sempre validou assim). Mensagem
  recebida (Meta ou WhatsApp Web) chega com o número **completo**, com
  "55". Isso causava dois problemas reais, silenciosos até agora:
  1. **Envio falhava** — `to: telefone` ia sem "55" pra Meta, e a
     resolução de JID do WhatsApp Web (`onWhatsApp`) não achava o
     contato. Corrigido com `paraFormatoInternacionalBR()`, aplicado no
     único ponto de envio (`whatsapp.service.ts`) — vale pros dois
     provedores de uma vez.
  2. **Lead duplicava a cada mensagem, mesmo de cliente já cadastrado**
     — a automação comparava telefone com "55" contra cadastro sem "55",
     nunca casava. Corrigido com `paraFormatoLocalBR()` em
     `whatsapp.automacao.ts`, aplicado antes de buscar/criar cliente.
- Utilitários novos em `utils/telefone.ts` — um único lugar que sabe
  converter entre os dois formatos, ao invés de cada ponto do sistema
  reinventar isso.

### Pendência que fica pra você decidir (não mexi sozinho)
Clientes criados automaticamente **antes** desse fix podem ter ficado
com `whatsapp` salvo COM "55" (formato errado, diferente do resto do
cadastro) — e podem existir duplicados de um mesmo cliente por causa
disso. Não fiz limpeza de dado automática porque mesclar cadastro de
cliente é operação sensível (risco de perder histórico se feito errado).
Se quiser, rodo uma consulta pra você primeiro ver quantos casos existem
antes de decidirmos o que fazer.

---

## [Fase 24] — Correção: whatsapp_logs sem política de INSERT

### Corrigido
- `whatsapp_logs` só tinha RLS de SELECT (admin) desde que a tabela foi
  criada na Fase 9 — nunca teve política de INSERT pra ninguém. Isso
  fazia todo log de envio/recebimento falhar silenciosamente
  (`registrarLog` engole o erro de propósito, pra log não derrubar o
  envio de verdade) — mas também escondia o motivo real de falhas de
  entrega, dificultando diagnóstico.
- `registrarLog` agora usa a Service Role Key — é infraestrutura de
  auditoria, não dado de usuário, não deveria depender de RLS de sessão.

---

## [Fase 23] — Correção: erro ao salvar provedor de WhatsApp

### Corrigido
- `salvarProviderAtivo` usava `.neq("id", "")` tentando dizer "atualiza a
  única linha que existir" sem saber o id de antemão — mas `id` é `uuid`,
  e comparar com string vazia quebra (`invalid input syntax for type
  uuid: ""`). Corrigido: busca o id real da linha (RLS já garante que só
  existe uma por loja) antes de atualizar.

---

## [Fase 22] — Multi-provider WhatsApp: Meta Cloud API + WhatsApp Web (QR Code)

### Achado arquitetural crítico (documentado antes de implementar)
A Vercel roda em funções serverless — sem estado entre requisições, sem
processo em segundo plano. O Baileys (WhatsApp Web) precisa de uma
conexão WebSocket permanente, aberta 24h. Isso é incompatível com
serverless por natureza, não por configuração. Solução: o serviço que
roda o Baileys de verdade (`whatsapp-bridge/`, projeto **separado**, fora
deste repositório) precisa de hospedagem própria e sempre ligada
(recomendado: Railway). Ele conversa com o Neotec OS só por HTTP
autenticado — nunca acessa o banco diretamente.

### Adicionado
- Migração `fase22_integracoes_whatsapp_multiprovider.sql`: tabela
  `integracoes_whatsapp` (provider ativo, status, número, QR Code, contador
  de mensagens do dia), função `incrementar_mensagens_hoje_whatsapp_web()`,
  Realtime habilitado nesta tabela.
- **Camada de abstração `WhatsappProvider`** (`services/whatsapp/providers/`):
  interface única (`enviarTexto`, `enviarTemplate`, `obterStatus`).
  `MetaCloudProvider` encapsula a integração oficial já existente (nenhuma
  lógica de envio mudou, só passou a ficar atrás da interface).
  `WhatsAppWebProvider` é um cliente HTTP puro pro serviço Bridge — não
  roda Baileys dentro do Neotec OS. `provider-resolver.ts` é o único
  lugar que decide qual provider está ativo, lendo do banco.
- `whatsapp.service.ts` refatorado: `enviarMensagem`/`enviarMensagemTemplate`
  passam pelo provider ativo. Recebimento de mensagem normalizado
  (`receberMensagemNormalizada` — substitui `receberMensagemWebhook`):
  tanto o webhook da Meta quanto o endpoint que recebe evento do Bridge
  traduzem seu payload específico pro mesmo formato antes de chamar essa
  função — a lógica de "achar/criar cliente, abrir conversa, rodar
  automação" existe uma vez só, os dois provedores compartilham.
- 3 endpoints novos (`/api/integracoes/whatsapp-web/{status,qr,mensagem}`),
  autenticados por segredo compartilhado (`WHATSAPP_WEB_BRIDGE_SECRET`),
  chamados pelo Bridge — nunca por sessão de usuário.
- Tela **Configurações → Integrações → WhatsApp**: escolha do provider,
  card de status do WhatsApp Web com QR Code, atualização em tempo real
  via Supabase Realtime (sem precisar recarregar a página) — tema escuro,
  conforme pedido.
- Card de status do WhatsApp no Dashboard.
- **`whatsapp-bridge/`**: projeto Node.js separado, com Baileys, pronto
  pra deploy no Railway (README com passo a passo completo). Reconexão
  automática, logout de verdade (limpa sessão), geração de QR Code,
  encaminha mensagem recebida pro Neotec OS em formato já normalizado.

### Confirmado, não quebrado
- O funil do CRM (automação "nova mensagem → lead → cliente → follow-up →
  card") continua funcionando exatamente igual — só mudou o nome da
  função de entrada (`receberMensagemWebhook` → `receberMensagemNormalizada`),
  nenhuma lógica de automação foi alterada.
- Meta Cloud API continua sendo o provider padrão; nada muda pra quem não
  mexer na tela de Configurações.

### Risco documentado, não escondido
Baileys é biblioteca não-oficial (engenharia reversa do protocolo do
WhatsApp) — risco real de banimento do número em uso comercial intenso.
Decisão consciente do dono do produto, registrada aqui e no
`whatsapp-bridge/README.md`.

---

## [Fase 21] — Correção crítica: erro de servidor em /crm e /clientes

### Corrigido
- **Bug real, introduzido na Fase 20**: `paginar()` (dentro de
  `components/ui/pagination.tsx`) e `contarFollowupsUrgentes()` (dentro
  de `components/crm/pipeline-sidebar.tsx`) são funções utilitárias
  puras, mas estavam em arquivos com `"use client"` no topo. Server
  Components (`/clientes` e `/crm`, ambos `page.tsx` assíncronos) as
  importavam e chamavam diretamente — isso quebra em runtime, porque o
  bundler trata **todo** export de um arquivo `"use client"` como
  referência de cliente, mesmo que não seja um componente React.
- **Correção**: as duas funções foram extraídas pra arquivos utilitários
  puros, sem `"use client"` — `utils/paginar.ts` e `utils/followups.ts`
  (esse último também exporta `categorizarFollowups`, usada pelo
  componente visual `FollowupsPanel`, e o tipo `ItemFollowupUnificado`).
  Os componentes React (`Pagination`, `FollowupsPanel`,
  `NovaOportunidadeButton`) continuam nos arquivos `"use client"`
  originais — só a lógica pura saiu de lá.
- Rodada uma varredura no projeto inteiro atrás do mesmo padrão (função
  utilitária de nome minúsculo exportada de arquivo `"use client"`) —
  os únicos outros casos encontrados são hooks React (`useCurrentUser`,
  `useClientes`), que **corretamente** ficam em arquivos client (hook só
  pode ser chamado de dentro de Client Component). Nenhum outro caso do
  bug real.

### Nota técnica pra não repetir
Regra prática: um arquivo `"use client"` só deve exportar **componentes
React** e **hooks** — nunca uma função utilitária pura que algum Server
Component vá chamar diretamente. Se uma função não usa `useState`,
`useEffect` ou outro hook, e não retorna JSX, ela não pertence a um
arquivo `"use client"`.

---

## [Fase 20] — Reformulação visual: Design System

Etapa exclusivamente visual — nenhuma regra de negócio ou funcionalidade
nova, conforme pedido. Abordagem: melhorar os **componentes
compartilhados** (Card, Table, Button, Badge...) em vez de reescrever
cada uma das ~40 telas — como a maioria já é composta a partir desses
primitivos, a melhoria se propaga sozinha.

### Adicionado
- **`Dialog`** (`components/ui/dialog.tsx`) — modal de verdade, não
  existia (só havia `Sheet`, painel lateral).
- **`StatusBadge`** único — substitui as 48 ocorrências de cor de status
  escrita na mão (`text-success`, `bg-danger`...) encontradas na
  auditoria. Aplicado em Assistência (OS), Vendas, Orçamentos e
  Financeiro nesta rodada; os mapeamentos de status por domínio ficam em
  `utils/status-os.ts` e `utils/status-venda.ts`.
- **`PageHeader`** — título de página padronizado (a auditoria achou 4
  tamanhos de título diferentes sem critério). Aplicado em Clientes como
  referência.
- **`Pagination`** (via query string, mesmo padrão da busca de Clientes)
  — aplicada em Clientes; volume ainda pequeno nas outras listagens, mas
  o componente já está pronto pra quando fizer sentido.
- **Estados de carregamento**: `loading.tsx` em 9 rotas principais
  (Dashboard, Clientes, Estoque, Vendas, Assistência, CRM, Financeiro,
  Investidores, Consignação) usando `Skeleton` — componente existia desde
  o Sprint 0, nunca tinha sido usado em lugar nenhum.
- **Variante `success` no Button** — antes só existia `default` pra
  qualquer ação, inclusive "aprovar"/"concluir".
- **Saudação por horário no Topbar** ("Bom dia, Nhew") — calculada com
  fuso horário explícito de São Paulo (o servidor da Vercel roda em
  Washington, calcular sem isso dava saudação errada).
- **Busca rápida no cabeçalho** — atalho pra busca de Clientes que já
  existia, sem criar infraestrutura de busca nova.
- **`DESIGN_SYSTEM.md`** — guia de referência dos padrões (tipografia,
  cor de status, botões, cards, modais, layout de página), incluindo o
  que foi deliberadamente deixado de fora e por quê.

### Auditoria — o que foi encontrado e a decisão tomada
- Notificações reais, date picker customizado, busca global de
  verdade e ordenação de coluna em toda tabela foram avaliados e
  **deixados de fora de propósito** — todos exigiriam ou inventar dado
  que não existe, ou um esforço desproporcional pra uma etapa
  exclusivamente visual. Detalhado no `DESIGN_SYSTEM.md`.

---

## [Fase 19] — UX/UI premium: Clientes, Assistência, Estoque, CRM

### Clientes
- Busca por nome, telefone, CPF **e e-mail** (antes só nome/telefone),
  com filtros de nível (Normal/VIP) e origem — tudo via query string
  (`?busca=...&nivel=...&origem=...`), sem estado de cliente escondido:
  resultado é compartilhável e volta certo se der F5.

### Assistência Técnica
- Migração `fase18_diagnostico_inicial_estoque_minimo.sql`: campo
  **Diagnóstico Inicial** — terceiro nível, separado de `defeito`
  (relato do cliente) e `diagnostico` (avaliação técnica pós-abertura).
  Capturado na abertura da OS, visível o tempo todo na tela de detalhe e
  na impressão.
- **Página de detalhe da OS redesenhada por completo**: cabeçalho com
  controle de status embutido (antes só dava pra mudar status pelo
  Kanban — bug de fluxo real, corrigido) e indicação do próximo passo
  ("Próximo passo: Definir o orçamento do reparo"); coluna principal com
  a "história" do reparo em ordem (defeito → diagnóstico inicial →
  diagnóstico técnico); sidebar com aparelho, cliente (com link) e
  prazos/garantia sempre visíveis sem rolar a tela; checklists de
  recebimento/entrega viraram abas em vez de dois cards competindo por
  espaço.
- `STATUS_OS_OPTIONS` virou fonte única (`utils/status-os.ts`) — Kanban e
  página de detalhe usavam listas duplicadas antes.
- Confirmado por auditoria: **não existia** "Checklist de Entrega" na
  abertura da OS pra remover — só existe "Checklist de recebimento" ali.
  O checklist de entrega sempre foi exclusivo da tela de detalhe.

### Estoque
- Migração inclui `produtos.estoque_minimo` — limite definido
  manualmente (a quantidade em si continua **calculada**, nunca
  armazenada solta, mesmo princípio de sempre).
- Tabela de produtos agora mostra quantidade atual (com destaque visual
  quando abaixo do mínimo), estoque mínimo, custo, preço de venda e
  **lucro** (calculado, só visível pra quem já via custo).
- **Entrada em lote** (`/estoque/entrada-lote`): lança vários produtos de
  uma vez ao receber mercadoria, sem abrir cadastro por item. Custo
  unitário informado atualiza o catálogo junto (reflete preço novo do
  fornecedor).

### CRM
- "Nova oportunidade" virou botão de destaque (`size="lg"`), abre um
  painel lateral em vez de ocupar espaço fixo na tela o tempo todo.
- Follow-ups pendentes virou **aba própria**, com badge de contagem
  (conta atrasados + hoje — "o que precisa de atenção agora"). Categoriza
  em Atrasados (destacados em vermelho), Hoje e Próximos — antes só
  mostrava "hoje", achados em atraso ficavam invisíveis.

---

## [Fase 17] — Bug crítico: loop de redirecionamento no Portal do Cliente

### Corrigido
- **`/portal/login`, `/portal/cadastro` e `/portal/trocar-senha` estavam
  dentro da mesma pasta que o layout protegido do Portal.** Isso significa
  que o layout que exige sessão válida (`(portal)/portal/layout.tsx`)
  também envolvia essas três páginas — que existem justamente para quem
  NÃO tem sessão ainda. Resultado: visitar `/portal/login` sem estar
  logado disparava `redirect("/portal/login")` pro próprio layout,
  gerando um loop infinito. Mesmo problema em `/portal/trocar-senha`
  (redirecionava pra si mesma quando `senha_provisoria` era `true`).
  Isso explica o "clico e não vai pra lugar nenhum" — a página nunca
  chegava a terminar de carregar.
- **Correção**: as páginas protegidas (`dashboard`, `ordens`, `compras`,
  `cashback`, `garantias`, `historico`, `notificacoes`, `perfil`) foram
  movidas para dentro de um route group `(protegido)` — mesmas URLs
  (`/portal/dashboard` etc., route group não aparece na URL), mas agora
  só elas ficam sob o layout que exige sessão. `login`, `cadastro` e
  `trocar-senha` ficaram de fora, cada uma com a checagem que
  efetivamente faz sentido pra ela (`trocar-senha` agora faz sua própria
  checagem simples — só exige sessão, sem checar `senha_provisoria`,
  já que resolver isso é o propósito da própria tela).

### Nota
- Esse é o tipo de bug que só aparece testando o fluxo de ponta a ponta
  (clicar em "Portal do Cliente" a partir do zero, sem sessão) — não
  aparecia em nenhuma auditoria estática anterior porque o código de
  cada página, isolado, estava correto. O problema era só na composição
  das pastas.

---

## [Fase 16] — Hub de login reconstruído

### Alterado
- `/login` reconstruído do zero: nova ordem de prioridade (Portal do
  Cliente em destaque no topo, depois Consultar OS, Área da Equipe, e
  Loja Virtual por último) — reflete que o cliente logando é mais comum
  que a equipe usando esse hub.
- **Consultar Ordem de Serviço agora é um acordeão embutido na própria
  tela** — o formulário (`ConsultaOSForm`, já existente) abre inline ao
  clicar, sem navegar pra `/consultar-os`. A rota antiga continua
  existindo (não foi removida — pode ser útil como link direto vindo de
  fora, ex: QR code no balcão), só não é mais o caminho principal.
- **Loja Virtual aponta pro domínio externo** `neotecbrasil.com`, abre em
  nova aba. `/loja` (rota interna) virou um redirect de segurança pro
  mesmo domínio, caso algum link antigo aponte pra ela.
- Visual: cards com mais peso pro Portal do Cliente (maior, cor de marca),
  demais opções mais discretas — hierarquia visual reflete a nova ordem
  de importância.

### Auditoria
- Não foi encontrado bug de código nesta tela por leitura estática do
  componente anterior — todas as rotas referenciadas existiam e
  funcionavam. Reconstruída de qualquer forma, já que as mudanças
  pedidas (ordem, visual, formulário embutido) exigiam reescrita mesmo.

---

## [Fase 15] — PDV rápido, checklist embutido na criação da OS, padrão de desenho

### Adicionado
- Migração `fase14_venda_sem_cliente.sql`: `vendas.cliente_id` agora é
  opcional (venda de balcão, sem cliente vinculado). Trigger de timeline
  ajustado pra pular a gravação quando não há cliente.
- **PDV rápido** (`/vendas/pdv`): carrinho com múltiplos itens (aparelho
  do estoque + produtos/acessórios misturados na mesma venda), cliente
  opcional, forma de pagamento, desconto. Reaproveita o mesmo padrão de
  efeitos colaterais da venda por orçamento (baixa estoque item a item,
  gera financeiro, gera garantia se aplicável) — só que para N itens de
  uma vez. Dashboard → "Nova Venda" aponta pra cá agora.
- **"Novo orçamento" virou opção separada**, ao lado do PDV na página de
  Vendas — deixou de ser o único caminho pra vender.
- Checklist de recebimento (com a senha) agora é preenchido **na mesma
  tela de criação da OS**, não numa etapa separada depois. O checklist
  na página de detalhe continua existindo — serve pra completar/corrigir
  depois, não é mais o único lugar de preenchê-lo.
- `PatternLockPad`: grade 3x3 de pontos pra registrar o padrão de
  desenho da senha (estilo Android), com suporte a mouse e toque
  (Pointer Events — funciona igual em desktop e celular). Puramente de
  referência pro técnico, não valida nem trava nada.
- Migração `fase13_tipo_senha_aparelho.sql` (retomando a numeração):
  `checklist_os.senha_tipo` (numérica ou desenho).

### Notas de implementação
- O PDV chama a Server Action passando um objeto tipado direto (não
  `FormData`) — carrinho dinâmico com N itens não se beneficiaria do
  padrão de formulário estático usado no resto do projeto.

---

## [Fase 13] — Correção do bug de clientes, senha da OS, investidor x aparelho, login

### Corrigido (bugs reais, confirmados no código)
- **Clientes: linha da lista sem link.** Era isso — não tinha nada a ver
  com permissão/RLS como eu vinha suspeitando. `ClientesTable` nunca
  teve `<Link>` nem `onClick` nas linhas; clicar num cliente literalmente
  não fazia nada. Corrigido; auditoria rápida nas outras tabelas do
  sistema não achou o mesmo problema em nenhuma outra (vendas e
  aparelhos já tinham o link certo).
- **"Esqueci minha senha" era um botão morto** — sem `onClick`, sem link,
  desde a primeira versão da tela de login. Implementado o fluxo
  completo: `/login/equipe/recuperar` (pede e-mail, chama
  `resetPasswordForEmail`) → e-mail com link → `/login/equipe/redefinir-senha`
  (nova senha). Precisa de `NEXT_PUBLIC_SITE_URL` configurada (nova
  variável de ambiente, documentada no `.env.local.example`).
- **Login da equipe não verificava se a conta era da equipe** — só o
  portal tinha essa checagem (Fase F). Agora simétrico: login que só
  existe pro Portal do Cliente não entra mais na área da equipe.
- **Investidor vinculado a aparelho: schema pronto desde a Fase 6, campo
  sumido da tela.** `investidor_id` sempre existiu no formulário de
  aparelho a nível de dado — só faltava o `<Select>` de verdade.
  Adicionado, além de uma forma de vincular um aparelho **já existente**
  a um investidor direto da página dele (`listarAparelhosSemInvestidor` +
  `vincularAparelhoAoInvestidor`).
- 2 `console.log` de depuração esquecidos no webhook do WhatsApp — um
  deles logava o payload inteiro (telefone e conteúdo de mensagem de
  cliente) nos logs da Vercel. Removidos; `whatsapp_logs` já cobre isso
  de forma estruturada.

### Adicionado
- Migração `fase13_tipo_senha_aparelho.sql`: `checklist_os.senha_tipo`
  (numérica ou padrão de desenho) — checklist de recebimento agora
  distingue os dois tipos, não só um campo de texto genérico.

### Auditoria de código (pente fino)
- Todas as Server Actions (`*.actions.ts`) chamam `revalidatePath` — sem
  ação órfã deixando tela desatualizada.
- Nenhum outro botão sem `onClick`/`asChild` encontrado além do já corrigido.
- **Gaps de produto identificados, não corrigidos ainda** (fora do escopo
  desta rodada, ficam pra próxima se fizer sentido): `orcamentos-table.tsx`
  e `produtos-table.tsx` não têm link de linha porque **não existe página
  de detalhe** pra orçamento nem pra produto do catálogo — diferente do
  bug de clientes, aqui não tem link porque não tem pra onde ir ainda.

---

## [Fase 12] — Botões por cargo, OS com cadastro embutido, Pipeline ligado às conversas

### Adicionado
- Migração `fase12_os_aparelho_descricao.sql`: `ordens_servico.aparelho_descricao`
  (texto livre) — cobre o caso mais comum de assistência técnica (aparelho
  é do CLIENTE, não do estoque da loja). `aparelho_id` continua existindo
  e opcional, pro caso de conserto em item do próprio estoque antes de
  revender.
- Nova OS: toggle "Cliente existente / Cliente novo" — cadastra o cliente
  ali mesmo, sem sair da tela, se ele ainda não existir.
- Pipeline: cada card mostra um ícone de conversa (com contador de não
  lidas) **só quando já existe uma conversa vinculada** — card criado
  manualmente sem contato por WhatsApp não tem indicador, por decisão
  explícita (não faz sentido linkar pra lugar nenhum).
- "Follow-ups pendentes" do Pipeline agora mescla `crm_followups` com os
  Retornos **só de hoje** (`listarRetornosDeHoje`) — a agenda completa
  continua em `/crm/retornos`, sem filtro de data.

### Corrigido
- Botões grandes do dashboard agora são filtrados por cargo — Técnico não
  vê mais "Nova Venda", por exemplo. Mesmo princípio já aplicado à
  sidebar na Fase 10, faltava aplicar aqui também.

---

## [Fase 11] — Autocadastro do Portal + senha do aparelho na OS

### Adicionado
- Migração `fase11_senha_aparelho_os.sql`: coluna `checklist_os.senha_valor`
  (texto) — antes só existia `senha_informada` (boolean, sem guardar o
  valor). Campo visível só no checklist de recebimento (não faz sentido
  capturar de novo na entrega).
- `/portal/cadastro`: autocadastro do cliente no Portal. Vincula
  automaticamente a um cadastro já existente se o WhatsApp ou CPF
  informado bater com um cliente que já comprou na loja antes de ter
  portal — só preenche campos vazios, nunca sobrescreve dado que a loja
  já tinha. Se ninguém bater, cria cliente novo. Diferente do fluxo
  assistido pela equipe (Fase F): aqui o cliente escolhe a própria senha,
  não recebe senha provisória (não faz sentido forçar troca de uma senha
  que ele mesmo definiu).
- Link "Não tenho conta" na tela de login do Portal.

### Investigado (aguardando confirmação)
- Relato de "cliente sem informação" e "cashback não aparece": código
  revisado linha a linha, estrutura está correta. Duas hipóteses em
  aberto — cliente de teste sem histórico real (comportamento esperado)
  ou possível dessincronia de `loja_id` entre `usuarios` e
  `clientes`/`vendas` pós multi-tenant (Fase 3). Query de diagnóstico
  fornecida separadamente; fix será aplicado assim que confirmado.

---

## [Fase 10] — Consolidação CRM/Comunicação + Reorganização de navegação + Refinamento visual

### Removido
- Funil antigo por completo: coluna `conversas.etapa_funil`, enum `etapa_funil`
  (migração `fase10_remover_funil_antigo.sql`), `funil-kanban.tsx`,
  `conversa-card.tsx`, `moverConversaEtapa`/`moverConversaEtapaAction`.
  Decisão do dono do produto: apagar, não aposentar — os dois funis
  paralelos geravam confusão real de uso (CRM parecia parado porque a
  automação de mensagens alimentava só o Pipeline).
- Campo `leadsNovos` do dashboard (contagem morta, baseada no funil
  removido e nunca renderizada na tela — `comunicacao.novosLeads` já
  cobria esse número, calculado a partir de `crm_cards`).

### Alterado
- `/crm` agora É o Pipeline configurável (antes em `/comunicacao/pipeline`)
  — 13 etapas, cards, follow-ups. `/comunicacao` ficou só com conversas.
- `services/crm/crm.service.ts` e `crm.actions.ts`: mantidos (nome do
  arquivo preservado para não gerar churn de import sem necessidade
  técnica real), mas o escopo agora é só a agenda de retornos.
- Sidebar reescrita: agrupada em 4 seções (Relacionamento / Operação /
  Gestão / Sistema) e **filtrada por cargo** — Vendedor e Técnico não
  veem mais Financeiro, Investidores, Consignação, Analytics ou
  Configurações no menu (antes apareciam mesmo sem conseguir usar,
  porque o RLS bloqueava o dado mas o item continuava visível).
  `Sidebar`, `MobileNav`, `BottomNav` agora recebem `cargo` como prop.
- Aba Conversas do Cliente 360°: badge trocado de `etapa_funil`
  (removido) para `temperatura`.

### Refinamento visual
- `Card`: raio maior (14px → 16px), sombra mais suave e difusa, borda
  em opacidade reduzida (`border-border/70`), padding interno maior
  (p-5 → p-6), token `shadow-card-hover` novo para estados interativos.
- `Table`: cabeçalho em caixa alta com tracking, células com mais
  respiro (p-4 → px-5 py-3.5), hover de linha mais sutil.
- `IndicadorCard`, `StatCard`, `ActionButton`: ícones em container maior
  (`rounded-lg` em vez de `rounded-md`), micro-interação de elevação no
  hover para itens clicáveis (`hover:-translate-y-0.5` + sombra), sem
  alterar os itens não-clicáveis (não faz sentido dar affordance de clique
  em algo que não é clicável).
- Espaçamento geral: padding da área de conteúdo no desktop (p-6 → p-8),
  mais respiro de tela — parte do objetivo de aparência premium.

---

## [Fase 9] — Central de Comunicação e CRM configurável

### Adicionado
- Migração `fase9_central_comunicacao.sql`: tabelas `crm_etapas`,
  `crm_cards`, `crm_card_tags`, `crm_followups`, `crm_tags`,
  `whatsapp_conversas`, `whatsapp_mensagens`, `whatsapp_templates`,
  `whatsapp_logs` — todas com RLS multi-tenant (mesmo padrão da Fase 3).
  Seed das 13 etapas do funil pedido na missão (Lead → ... → Cliente VIP).
- `src/services/whatsapp/`: reestruturado na forma pedida —
  `whatsapp.api.ts` (cliente oficial da Meta Cloud API, envio desligado
  por padrão via `WHATSAPP_INTEGRACAO_ATIVA`), `whatsapp.templates.ts`
  (CRUD de templates, com `status_aprovacao` espelhando o ciclo de vida
  de aprovação da Meta), `whatsapp.logs.ts` (auditoria de toda chamada de
  API e todo webhook recebido), `whatsapp.automacao.ts` (nova mensagem →
  lead → cliente → follow-up → CRM, determinístico, sem IA).
- `src/app/api/whatsapp/webhook/route.ts`: Route Handler oficial —
  `GET` faz o handshake de verificação da Meta, `POST` recebe mensagens e
  status de entrega, valida a assinatura `X-Hub-Signature-256` quando
  `WHATSAPP_APP_SECRET` está configurado.
- `services/crm-pipeline/`: etapas, cards, tags e follow-ups do funil
  configurável — pasta nova, separada de `services/crm` (que continua
  servindo o `/crm` antigo) para não misturar os dois modelos.
- `/comunicacao`: interface inspirada no WhatsApp Web (lista à esquerda,
  chat à direita), mobile-first de verdade — em celular mostra lista OU
  chat, nunca os dois espremidos.
- `/comunicacao/pipeline`: Kanban do funil configurável, com follow-ups
  pendentes e criação rápida de oportunidade.
- Dashboard: nova seção Comunicação (mensagens hoje, conversas abertas,
  sem resposta, novos leads, retornos, tempo médio de resposta).
- Menu: item Comunicação adicionado — CRM (antigo) mantido.

### Decisão arquitetural — por que `conversas`/`mensagens`/`retornos` não foram tocadas
Esta fase poderia ter renomeado ou migrado essas tabelas da Fase 1 para o
novo modelo. Optei por não fazer isso: a missão explicitamente pede para
nunca renomear tabela sem motivo técnico real e para preservar
compatibilidade. `/crm` continua funcionando exatamente como estava. As
tabelas novas (`whatsapp_*`, `crm_*`) são uma segunda geração que
convive com a primeira — consolidar as duas é decisão de produto (qual
funil a equipe vai efetivamente usar), não uma decisão técnica para tomar
sem validar com quem vende no dia a dia.

---

## [Fase G] — Analytics
### Adicionado
- `services/analytics/analytics.service.ts`: faturamento por dia, lucro,
  desempenho por vendedor e por técnico (últimos 30 dias).
- `/analytics`: página restrita a admin/gerente (mesma regra de quem vê
  lucro) — gráfico de faturamento (recharts) + rankings.
- Dependência nova: `recharts`.

### Notas
- WhatsApp (camada de eventos) e Loja Virtual (placeholder) — que também
  fazem parte do escopo da Fase G da missão — já haviam sido entregues
  nas Fases C e F respectivamente, porque a OS e o hub de login
  dependiam delas para funcionar de ponta a ponta. Registrado aqui só
  para não parecer que ficaram de fora.

## [Fase F] — Portal do Cliente, Consulta Pública de OS, Login redesenhado
### Adicionado
- Migração `fase8_portal_cliente_consulta_publica.sql`: `clientes.portal_user_id`
  + `senha_provisoria`, policies de RLS somente-leitura escopadas por
  `current_portal_cliente_id()`, função pública `consultar_os_publico`
  (grant para `anon` — única função do sistema chamável sem sessão).
- `lib/supabase/admin.ts`: cliente com Service Role Key, uso restrito a
  Server Actions administrativas (criação de usuário do portal).
- `services/portal`: criação de acesso (gera senha provisória, mostrada
  uma única vez para a equipe) e troca de senha obrigatória no 1º acesso.
- Grupo de rotas `(portal)`: login próprio, dashboard, ordens, compras,
  cashback, garantias, histórico, notificações, perfil — shell mobile
  com navegação inferior própria, sem sidebar da equipe.
- `/consultar-os`: rota totalmente pública, sem sessão.
- `/loja`: placeholder da Loja Virtual.
- Hub de login (`/login`) com 4 entradas: Área da Equipe, Portal do
  Cliente, Consultar Ordem, Loja Virtual. Login da equipe movido para
  `/login/equipe`.

### Alterado
- `lib/supabase/middleware.ts`: rotas públicas (`/login`, `/portal`,
  `/consultar-os`, `/loja`) isentas da exigência de sessão de equipe —
  sem isso o Portal e a consulta pública ficariam inacessíveis.

### Decisão arquitetural
- **Login do Portal por e-mail, não por CPF.** CPF é opcional na base
  atual e é dado sensível (LGPD) — usá-lo como credencial pública
  contrariava os dois. Detalhes em `ARCHITECTURE.md`.

## [Fase E] — Investidores e Consignação
### Adicionado
- Migração `fase7_investidores_consignacao.sql`: tabelas `investidores`,
  `investidor_movimentos`, `consignacoes`; views `vw_investidor_resumo`
  e `vw_consignacao_resumo` (capital aplicado e lucro **calculados**,
  nunca armazenados soltos — mesmo princípio do cashback); liga os FKs
  de `aparelhos.investidor_id`/`consignacao_id` que ficaram pendentes
  da Fase 6.
- Módulos completos: `/investidores` (resumo, aportes/saques, aparelhos
  aplicados) e `/consignacao` (proprietário, valor combinado, lucro da
  loja ao vender).

### Nota de modelagem
- Saque de investidor é bloqueado no service se exceder o capital livre
  calculado — validação de negócio que a constraint do banco (`valor > 0`)
  não cobre sozinha.

## [Fase D] — Estoque Comercial vs. Estoque de Aparelhos
### Adicionado
- Migração `fase6_estoque_origens.sql`: `origem_entrada` (fornecedor,
  cliente, troca, compra, consignação, investidor, marketplace, leilão),
  `fornecedor`, `preco_minimo`, `preco_sugerido` em `aparelhos`; view
  `vw_aparelhos_seguro` recriada para mascarar também `preco_minimo`.

### Alterado
- Abas do Estoque renomeadas para a terminologia da missão: "Estoque de
  Aparelhos" / "Estoque Comercial" (o conceito de dois estoques já
  existia desde a Fase 1 como `aparelhos` vs. `produtos` — só faltava o
  nome na interface).

## [Fase C] — Ordem de Serviço completa
### Adicionado
- Migração `fase5_os_completa.sql`: numeração automática `OS000001`
  (sequence + trigger), `prazo`/`urgente`, tabela `checklist_os`
  (recebimento/entrega, itens: liga, molhado, arranhado, tela, Face ID,
  Touch, botões, câmeras, biometria, senha), fila de notificações
  WhatsApp (`fila_notificacoes` + `registrar_evento_whatsapp`).
- `services/whatsapp`: camada de eventos preparada (não envia de
  verdade — grava na fila com status `desativado`). Chamada por Vendas,
  Assistência e Cashback nos pontos certos do fluxo.
- Kanban de OS: número, modelo do aparelho, foto, valor, prazo, badge de
  urgência e de atraso.
- Impressão A4 e cupom térmico (`/impressao/os/[id]`), rota sem
  sidebar/topbar mas ainda autenticada.

## [Fase B] — Cliente 360° e Dashboard orientado a ação
### Adicionado
- Migração `fase4_cliente360.sql`: Apple ID, cidade/UF, aceita
  marketing, índice de aniversário.
- Perfil do cliente com 8 abas: Timeline, Ordens, Compras, Orçamentos,
  Garantias, Cashback, Conversas, Fotos.
- Dashboard reconstruído em torno de ação, não de módulo: 6 botões
  grandes (Nova OS, Nova Venda, Entrada de Aparelho, Novo Cliente,
  Buscar Cliente, Agenda de Retornos) + indicadores (OS em atraso,
  entregas do dia, estoque baixo, pendências, financeiro do dia,
  próximos aniversários).
- `components/layout/bottom-nav.tsx`: navegação inferior fixa,
  visível só em telas pequenas — mobile first de verdade, não só
  responsivo.

### Corrigido
- `services/clientes/clientes.service.ts` e `types/database.ts` tinham
  dois bugs de sintaxe (funções com assinatura cortada, provavelmente de
  uma edição anterior) que impediriam o projeto de compilar. Corrigidos
  ao estender esses mesmos arquivos para o Cliente 360°.

---

## [Fase A] — Multi-tenant, cargos, timeline

### Adicionado
- Migração `fase3_multitenant_cargos_timeline.sql`:
  - Função `current_user_loja_id()` e escopo de `loja_id` em todas as
    policies de RLS existentes (isolamento real entre lojas).
  - Novos cargos `gerente` e `caixa` no enum `cargo_usuario`.
  - Tabela `timeline_eventos` + triggers automáticos em vendas, ordens de
    serviço, cashback, garantias e cadastro de cliente.
  - RLS de `financeiro` ajustada: admin/gerente têm acesso completo; caixa
    consulta e lança, sem editar/excluir.
- `utils/permissions.ts`: fonte única para regras de visibilidade por
  cargo (`podeVerCusto`, `podeVerFinanceiro`, `podeVerCusto`, `CARGO_LABEL`).
- `services/timeline/timeline.service.ts`: leitura da timeline do cliente
  (escrita é feita só por trigger, nunca pela aplicação).
- `ARCHITECTURE.md`: registro vivo de decisões arquiteturais.

### Alterado
- `types/database.ts`: `CargoUsuario` agora inclui `gerente` e `caixa`.
- `components/estoque/produtos-table.tsx`, `aparelhos-table.tsx`,
  `components/vendas/vendas-table.tsx`, `components/layout/user-menu.tsx`,
  `app/(sistema)/clientes/[id]/page.tsx`: checagens de cargo duplicadas
  substituídas pelos helpers de `utils/permissions.ts`.

### Notas de migração
- A migração Fase 3 precisa rodar em **duas execuções** no SQL Editor do
  Supabase (o Postgres não permite usar um valor de enum recém-criado na
  mesma transação em que foi adicionado). Instruções no topo do arquivo SQL.

---

## [Fase 2] — Assistência, Financeiro, Cashback, Garantias
- Tabelas `ordens_servico`, `pecas_os`, `financeiro`, `cashback`, `garantias`.
- Funções `SECURITY DEFINER`: `obter_custo_produto`, `atualizar_checklist_venda`,
  `registrar_lancamento_financeiro`.
- Módulos completos: CRM (funil + retornos), Estoque (produtos + aparelhos
  + checklist de qualidade), Vendas (orçamento → venda automática +
  checklist de entrega), Assistência (Kanban de OS + peças), Financeiro.

## [Fase 1 / Sprint 0] — Fundação
- Next.js 15 + TypeScript + Tailwind + shadcn/ui + Supabase Auth.
- Login, layout protegido (sidebar/topbar), Dashboard inicial, CRUD de Clientes.
- Schema inicial: usuários, clientes, CRM, produtos, aparelhos, vendas,
  orçamentos — com RLS e views mascaradas de custo desde o início.
