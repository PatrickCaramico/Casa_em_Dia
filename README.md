# Casa em Dia

[![Testes](https://github.com/PatrickCaramico/Casa_em_Dia/actions/workflows/testes.yml/badge.svg)](https://github.com/PatrickCaramico/Casa_em_Dia/actions/workflows/testes.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-7B2FD6)](LICENSE)

O quadro da casa que se organiza sozinho, para um casal dividir as tarefas pela **disponibilidade real de cada um**, e não por um 50/50 cego.

Quem está de home office não vira o empregado da casa. Quem chega às 20h não encontra uma pilha de tarefas.
Faz quem tem tempo e energia naquele momento, e o app compensa ao longo das semanas.

HTML, CSS e JavaScript puro: sem instalação e sem login. Funciona sem internet, e nenhum dado sai do seu navegador, a menos que você ligue a sincronização da casa, que é opcional.

**[Abrir o Casa em Dia](https://patrickcaramico.github.io/Casa_em_Dia/)** no celular ou no computador.

![Tela Hoje: a casa com uma janela acesa para cada tarefa feita e as tarefas de cada pessoa](docs/hoje.webp)

Cada tarefa do dia é uma janela da casa. Concluir acende a luz, na cor de quem fez.

<img src="docs/celular-hoje.webp" alt="Tela Hoje no celular" width="265"> <img src="docs/celular-opcoes.webp" alt="Opções de uma tarefa: quem fez, hoje não consigo, adiar, trocar e pular" width="265"> <img src="docs/celular-claro.webp" alt="Tema claro, com o motivo de cada escolha" width="265">

![Semana: a divisão medida contra o combinado e a previsão dos próximos sete dias](docs/semana.webp)

<img src="docs/celular-rotina.webp" alt="Rotina de uma pessoa, por dia e período" width="265"> <img src="docs/celular-mutirao.webp" alt="Mutirão antes da visita, dividido pelo tempo de cada um" width="265"> <img src="docs/celular-mes.webp" alt="Imagem com o resumo do mês" width="265">

## Um perfil para cada pessoa

Na primeira vez em cada aparelho, o app pergunta **quem está usando** e passa a abrir direto no quadro daquela pessoa. Trocar leva um toque na foto do topo.

<img src="docs/celular-perfis.webp" alt="Quem está usando? Cartões com o avatar de cada pessoa e a opção Todos" width="265"> <img src="docs/celular-minhas.webp" alt="Tela Hoje na visão Minhas, só com as tarefas de uma pessoa" width="265"> <img src="docs/celular-avatares.webp" alt="Galeria de avatares ilustrados" width="265">

- **Minhas ou Casa toda:** Hoje, Semana e Histórico mostram só o que é seu ou o quadro inteiro. Tarefa para fazer juntos aparece para os dois.
- **Foto, avatar ou inicial:** a foto é recortada em círculo e reduzida no aparelho. Quem não quer foto escolhe entre 16 avatares.
- **Tema, tamanho da letra, alto contraste e teto do dia** são de cada perfil. O tema pode ser escuro, claro, o do sistema ou por horário.
- **PIN opcional,** pedido na troca de perfil. É uma trava contra toque errado, não segurança: não esconde os dados de quem tem o aparelho nas mãos.
- **Todos:** para um tablet na sala, que mostra a casa toda.

## O mesmo quadro nos dois celulares

Opcional e desligado por padrão. Em *Configurações*, uma pessoa toca em **Criar a casa** e a outra aponta a câmera para o QR ou abre o link. Sem conta e sem senha.

<img src="docs/celular-convite.webp" alt="Convite da casa com QR e código" width="265">

- **O código do convite é a chave.** Quem tiver o link vê e muda o quadro inteiro, então guarde como uma senha.
- **O conteúdo vai cifrado.** O aparelho cifra tudo com o código antes de enviar. A nuvem vê o tipo, o tamanho e a hora de cada registro, e não o conteúdo.
- **Sem internet, tudo continua funcionando.** As mudanças esperam numa fila. Se os dois mexerem na mesma coisa, vale a mudança mais recente, e a mesma tarefa concluída nos dois aparelhos conta uma vez só. Se um reabre e o outro conclui, vale o mais recente.
- **Vai junto:** tarefas, histórico, perfis (com a foto pequena), projetos, exceções e a rotina de cada dia. **Não vai:** as fotos dos projetos e das tarefas, que ficam no aparelho em que foram tiradas.
- **Sair da casa** para de sincronizar aquele aparelho. **Apagar da nuvem** encerra a casa para todos. Nos dois casos, o quadro local continua inteiro.

### Ligar a sincronização no seu site

Quem publica o site faz isto uma vez, em uns 10 minutos:

1. Crie uma conta e um projeto gratuito em <https://supabase.com/dashboard>. Escolha a região *São Paulo* e guarde a senha do banco: o app não precisa dela.
2. Em **SQL Editor**, cole todo o conteúdo de [`nuvem/supabase.sql`](nuvem/supabase.sql) e clique em **Run**.
3. Em **Project Settings → API Keys**, copie a chave **pública** (*publishable*, começa com `sb_publishable_`). O endereço do projeto está em **Data API** e termina em `.supabase.co`.
4. Cole os dois em [`js/config.js`](js/config.js), rode `npm run marca` e publique.

Nunca use a chave secreta (`sb_secret_` ou `service_role`). A pública pode ficar no site: as tabelas estão fechadas por Row Level Security, e só as três funções do SQL respondem, com a senha derivada do código da casa.
No plano gratuito, o Supabase pausa projetos sem uso por cerca de uma semana. Basta reativar no painel; os aparelhos guardam tudo e continuam de onde pararam.

## Começar em um minuto

1. Diga quem divide a casa e como é a semana de cada um.
2. Desmarque, entre as 16 tarefas prontas, as que não fazem sentido.
3. Combinem a divisão. O quadro já abre montado.

No dia a dia, toque no botão grande para concluir. Se foi a outra pessoa, mais um toque no aviso corrige.
Toque no nome da tarefa para ver o resto: *Hoje não consigo*, *Adiar*, *Trocar*, *Pular esta vez* e *Editar*.

**Marcou por engano?** Em *Feitas hoje* ou no *Histórico*, toque em **Reabrir** e a tarefa volta para hoje; no aviso, mais um toque deixa na data em que estava marcada. Se ela foi feita, mas por outra pessoa ou em outro dia, toque nos três pontinhos ao lado e corrija quem fez, o dia, a hora ou a foto. Nos dois casos os pontos e a próxima vez se ajustam, dá para desfazer, e o Histórico guarda a anotação.

<img src="docs/celular-feitas.webp" alt="Feitas hoje, com o botão Reabrir em cada tarefa" width="265"> <img src="docs/celular-corrigir.webp" alt="Corrigir uma conclusão: quem fez, dia, hora e foto" width="265">

**Amanhã vai ser diferente?** Em *Configurações → Minha rotina*, toque em **Amanhã na empresa**, **Amanhã em casa** ou **Outro dia**, ajuste a saída e a chegada e veja a prévia antes de salvar. Vale só naquela data, aparece para os dois e dá para editar ou cancelar: as tarefas voltam para onde estavam.

<img src="docs/celular-minha-rotina.webp" alt="Minha rotina: a semana de sempre e os atalhos para um dia diferente" width="265"> <img src="docs/celular-previa.webp" alt="Prévia de um dia fora: o que muda de pessoa, o que espera a chegada e o que fica para outro dia" width="265">

## Como o rodízio decide

Cada tarefa mostra o motivo em uma frase, como "Vez da Lara: o Patrick fez da última vez". Por trás dela:

1. **Quem pode.** O dia tem quatro períodos: manhã, almoço, tarde e noite. Em cada um a pessoa está livre, em home office ou fora.
   - *Home office* é horário protegido: só tarefas de até 15 minutos (dá para mudar), e no máximo um intervalo desses por período.
   - Quem chega às 19h ou depois tem até 45 minutos naquela noite, sem nada pesado, e começa meia hora depois de chegar.
   - Quem viaja ou está doente não recebe nada.
2. **Quem está mais longe do combinado.** O esforço é medido em pontos: 1 ponto são 10 minutos de tarefa leve. Média pesa 1,5 e pesada pesa 2.
   Contam as últimas quatro semanas, o que já está marcado e os favores em aberto.
3. **Ajustes pequenos:** período preferido, quem fez por último e quanto cada um já tem no dia.
4. **Teto do dia.** Se passaria do teto, a tarefa vai para outro dia, e a frase diz isso.

**Um dia com rotina própria.** Quando alguém marca que vai estar fora, com hora de sair e de chegar:

- a tarefa com período marcado fica com quem está em casa. Se não há ninguém, vira *urgente* para quem chega primeiro;
- a que pode ser a qualquer hora espera a chegada, com 30 minutos de respiro. Com a casa vazia da manhã à tarde, segue para outro dia, menos as que voltam em menos de quatro dias, que esperam a noite;
- chegando às 19h ou depois, são no máximo duas tarefas, 45 minutos ao todo e nada pesado. O resto vai para outro dia, sem contar atraso;
- a escolha feita à mão na prévia vale mais que tudo isso, e o esforço a mais de quem ficou é compensado nos dias seguintes.

**Exceções não viram dívida.** Se um viajou e o outro segurou a casa, aqueles dias não contam contra quem viajou: o rodízio retoma de onde parou.

**Favores voltam.** Passar ou trocar uma vez gera um crédito, que dá prioridade à compensação nas próximas tarefas e some quando ela acontece.

**Atraso não se multiplica.** Cada tarefa tem uma única ocorrência aberta. Dez dias sem varrer continuam sendo uma varrida.

## Um dia por inteiro

Na Semana, toque em um dia. Abre um painel com tudo daquele dia, por pessoa e por período: o que falta, o que foi feito, o que foi pulado e o que foi para outra data. Dá para concluir, adiar, trocar, reabrir e corrigir dali mesmo.

<img src="docs/celular-dia.webp" alt="Detalhe de um dia no celular, com as tarefas de cada pessoa por período" width="265"> <img src="docs/celular-mover.webp" alt="Mover uma tarefa: em quais dias cabe e por que não cabe nos outros" width="265">

![Detalhe de um dia no computador, ao lado da Semana](docs/dia.webp)

- **Mover entre dias:** arraste no computador, ou use *Mover para outro dia*. Se a pessoa está fora ou no teto, o app diz por quê e sugere quem pode ou o próximo dia que cabe. A escolha de vocês vale mais que a dele.
- **Um dia que ainda vem não se conclui por engano:** ali a opção é *Adiantar para hoje*.
- **Repetições previstas** (a louça de quinta, enquanto a de hoje não foi feita) aparecem como previsão e só se editam. As outras ações chegam quando a vez anterior for feita.
- **Outras semanas:** as setas mostram até três à frente. As que passaram são só para ver; correções ficam no Histórico.
- **Feriados nacionais e aniversários** aparecem no cartão e não mudam a divisão.
- **Mandar o dia** por texto ou imagem, para quem não está com o app aberto.

## O que mais ele faz

- **Tenho 10 minutos:** diga o tempo e receba uma lista que cabe nele, começando pelo que atrasou.
- **Sugestões gentis:** "ficou para depois em 4 das últimas 6 segundas, quer mudar para terça?". Um toque aceita, outro dispensa para sempre, e nunca há mais de uma por dia.
- **Tipo de casa:** casal, quem mora só, república ou família, com pessoas, divisão e tarefas de partida. Criança recebe só tarefas leves de até 15 minutos.
- **Busca geral:** na lupa ou com Ctrl+K, acha tarefas, projetos, mercado, telas e atalhos.
- **Gestos e teclado:** no celular, arraste a tarefa para a direita para concluir ou para a esquerda para adiar. No computador, com o foco em uma tarefa, setas andam, Enter abre, C conclui e A adia.
- **Conquistas leves:** cada semana que termina sem nada para trás traz um detalhe para a casa: flores, um gato, uma árvore, luzes de Natal em dezembro. O que foi ganho não se perde, e não há placar entre vocês.
- **Foto da tarefa feita,** opcional por tarefa. Fica só no aparelho, some depois de 90 dias e dá para compartilhar.
- **Energia do dia:** cansado, normal ou disposto. O teto de hoje muda, e o app redistribui ou adianta o que cabe.
- **Mercado:** "acabou o café" em um toque, junto com os materiais dos projetos, pronto para mandar no WhatsApp.
- **Vou sair:** janelas, gás, lixo e plantas divididos entre quem sai. Na viagem, quem viaja sai do rodízio e volta sem dívida.
- **Quadro da cozinha:** tela cheia com relógio e letra grande, para um tablet ou TV.
- **Folha para a geladeira:** a semana em uma imagem A4, com QR para abrir o app. Fica na tela Semana.
- **Vem visita:** um mutirão dividido pelo tempo de cada um, começando pelo que a visita vê.
- **Manutenção:** filtro do ar, refil, extintor e backup ficam em uma tela própria, com a última vez e o vencimento.
- **Projetos da casa:** materiais, custo e fotos de antes e depois.
- **Histórico:** quem fez o quê, esforço por semana, o que mais atrasa e o resumo do mês em imagem ou texto.
- **WhatsApp:** você escolhe o que entra e edita o texto antes de mandar.

![Quadro da cozinha: relógio, a casa com as luzes acesas e as tarefas de cada um](docs/quadro.webp)

<img src="docs/celular-mercado.webp" alt="Lista de mercado com sugestões" width="265"> <img src="docs/geladeira.webp" alt="Folha da semana para a geladeira" width="265"> <img src="docs/celular-busca.webp" alt="Busca geral com tarefas e atalhos" width="265">

![Histórico: números do mês e esforço por semana](docs/historico.webp)

## Avisos: o que ele faz e o que não faz

Um app da web sem servidor não consegue garantir notificação quando está fechado, então ele não promete isso.

- Ao abrir, a tela Hoje traz o resumo do dia, o que atrasou e a manutenção que está perto de vencer.
- Em *Configurações → Lembretes no calendário*, ele gera um arquivo `.ics` com os próximos dias. Aí quem avisa é o calendário do celular.
  O arquivo é um retrato do momento: se o quadro mudar bastante, exporte de novo.

## Instalar no celular

- **Android (Chrome):** abra o endereço, toque no menu de três pontinhos e em *Instalar app*.
- **iPhone (Safari):** toque em *Compartilhar* e em *Adicionar à Tela de Início*.

Abra uma vez com internet. Depois, funciona sem conexão. Quando sair uma versão nova, aparece um aviso com o resumo do que mudou, e ela só entra quando você tocar em *Atualizar* ou fechar o app.

## Versões

O número no topo abre a lista de versões, com o que mudou em cada uma. Dá para visitar as antigas: elas abrem com uma cópia do quadro, avisam que é uma visita, e nada do que se faz lá é gravado.

## Seus dados

Ficam no navegador, neste endereço e neste aparelho, e também na nuvem da casa se você criar uma. Limpar os dados do navegador apaga tudo, então vale baixar um backup de vez em quando em *Configurações*.

- **Restaurar** pergunta se você quer só acrescentar o que falta ou substituir tudo, e avisa quando o arquivo é mais antigo que o que está no aparelho.
- As fotos dos projetos ficam só no aparelho e não entram no backup.

Uma política de segurança na própria página só deixa o navegador falar com este endereço e com a nuvem opcional (`*.supabase.co`), que fica muda até alguém criar uma casa.

## O dia em JSON

Em *Configurações → Backup → Só o dia, em JSON*, o app baixa um arquivo simples para outros programas lerem. Só sai quando você pede.

```json
{
 "app": "casa-em-dia", "tipo": "dia", "formato": 1, "data": "2027-01-06",
 "frase": "Hoje são 2 tarefas leves.",
 "resumo": { "pendentes": 2, "atrasadas": 0, "feitas": 1 },
 "tarefas": [
  { "nome": "Lavar a louça", "comodo": "Cozinha", "periodo": "Noite", "minutos": 20,
    "responsaveis": ["Patrick"], "situacao": "pendente", "data": "2027-01-06", "diasDeAtraso": 0 }
 ]
}
```

`situacao` é `pendente`, `atrasada` ou `feita`. Se algum campo mudar de sentido, `formato` sobe.

## Publicar a sua cópia

**No computador, sem publicar:** baixe o repositório e abra o `index.html` com dois cliques. Só a instalação e o modo sem internet precisam de um endereço `http`.

**GitHub Pages:** faça um fork, vá em *Settings → Pages* e escolha *Source: GitHub Actions*. Cada mudança na `main` publica sozinha.

**Netlify:** em *Add new project*, ligue o seu repositório. O `netlify.toml` já diz o que publicar. Sem ligar ao GitHub, arraste a pasta do projeto para <https://app.netlify.com/drop>.

## Para quem vai mexer no código

Não há build: edite e recarregue. Os módulos são scripts comuns, para que o app também abra direto do disco.

| Onde | O quê |
|---|---|
| `js/datas.js`, `js/recorrencia.js` | Calendário e quando cada tarefa volta |
| `js/perfis.js`, `js/avatares.js` | O que é de cada perfil, o recorte Minhas e os avatares |
| `js/disponibilidade.js` | Rotina, exceções e o que cabe em cada período |
| `js/equilibrio.js`, `js/rodizio.js` | Pontos, divisão combinada, escolha do responsável e previsão da semana |
| `js/rotina.js` | A rotina de um dia: quem fica com o quê, a prévia e a volta ao que era |
| `js/dias.js`, `js/feriados.js` | Tudo o que há em um dia, o que cabe em cada data, a frase da semana e os feriados |
| `js/acoes.js`, `js/modos.js` | Concluir, reabrir, corrigir, adiar, trocar, créditos, dez minutos e mutirão |
| `js/modelo.js`, `js/loja.js` | Formato dos dados, limpeza, backup, gravação e desfazer |
| `js/resumos.js`, `js/agenda.js` | Frases, estatísticas, textos e `.ics` |
| `js/insights.js`, `js/enfeites.js`, `js/casas.js`, `js/busca.js` | Sugestões, conquistas, tipos de casa e a busca geral |
| `js/sinc.js`, `js/nuvem.js`, `js/config.js`, `nuvem/supabase.sql` | Sincronização: a regra de juntar, a conexão, o endereço e o banco |
| `js/tela-*.js`, `js/ui.js`, `js/casa.js` | Telas, peças comuns e o desenho da casa |

```bash
npm install           # uma vez, só para os testes
npm test              # lógica, sincronização em um Postgres local, contraste dos temas e modo sem internet
npm run navegador     # fluxos reais, acessibilidade (axe), sem internet e atualização
npm run servir        # http://localhost:8080
npm run marca         # depois de mudar qualquer arquivo do app ou o CHANGELOG: atualiza js/versoes.js e sw.js
npm run arquivar      # recria versoes/ a partir das tags, para a visita às versões antigas
```

Na primeira vez, `npx playwright install chromium` baixa o navegador dos testes. Para usar o Edge ou o Chrome já instalado, defina `NAVEGADOR=msedge` ou `NAVEGADOR=chrome`.

Os testes simulam semanas inteiras: com um em home office e o outro chegando às 20h, o esforço de cada um fica a menos de 5 pontos percentuais do combinado, e ninguém passa do teto do dia.

Para lançar uma versão, suba o número em `package.json` e `js/modelo.js`, escreva no `CHANGELOG.md` e rode `npm run marca` e `npm run arquivar`. A anterior precisa ter a tag `vX.Y.Z`.

## Próximos passos

- **Agir em repetições previstas:** mover ou trocar a louça de quinta antes de a de hoje ser feita.
- **Notificações de verdade**, com um servidor pequeno e opcional para quem quiser ligar.

## Licença

[MIT](LICENSE). As fontes Bricolage Grotesque e Figtree seguem a [SIL Open Font License](fontes/LICENCAS.txt).
