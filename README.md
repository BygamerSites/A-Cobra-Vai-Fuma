# A Cobra Vai Fumar

Versão jogável do jogo histórico da FEB em `index.html`. O jogo usa os arquivos de áudio locais da pasta `audio/` (não requer API ou serviço de áudio externo).

## Abrir o jogo

Sirva a pasta em um servidor HTTP estático e abra `index.html`. Por exemplo:

```sh
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000/`. A primeira interação do jogador libera o áudio no navegador.

## Modo LAN com internet local

O menu inicial tem o botão **7. Modo LAN com internet local**, para partidas competitivas na mesma rede (casa, lan house, escritório), sem conta e sem servidor de jogo.

- **Criar sala:** escolha o nome, clique em *Criar sala* e o jogo gera um **código de 4 letras** (ex.: `GSKM`). O host também escolhe um dos três mapas da campanha (Monte Castelo, Montese ou Fornovo) e todos entram no mesmo mapa.
- **Entrar:** digite o código de 4 letras. A sala aceita **até 10 jogadores**; novas tentativas recebem *Sala cheia (10/10)*.
- **Sala de espera:** mostra o código, o mapa, a lista numerada de P1 a P10, o ping e o aviso **“AGUARDANDO INICIALIZAÇÃO DE JOGO”**. Só o host vê o botão **▶ Iniciar partida** — ninguém salta do avião antes disso.
- **Partida:** é o modo **Contra BR**: todos saltam do C-47 de paraquedas, a zona verde fecha aos poucos, as caixas e casas dão armas, colete e bazuca. O host é autoritativo (vida, dano, abates, zona e fim), então qualquer jogador pode causar e receber dano, inclusive de explosões.
- **Durante a partida:** **Tab** mostra o placar, **Esc** (ou o botão ⏸ MENU) abre o menu da partida sem recarregar a página, e a lista de abates aparece no canto.
- **Fim de partida:** mostra o vencedor, o placar e o botão **↻ Voltar à sala**, que devolve todos para a sala de espera — a tela inicial não reaparece e é possível jogar outra partida na hora.

A rede é P2P por WebRTC (PeerJS): o servidor público serve só para o encontro inicial e depois os pacotes vão direto entre os computadores. Sem internet, abra **Servidor de sinalização** na tela do modo LAN e informe o host/porta de um servidor PeerJS na rede local (ex.: `npx peer --port 9000 --path /`). O Three.js está incluído localmente (`three.min.js`), então o jogo abre offline.

## Conteúdo

- `index.html`: jogo completo em Three.js, mapas, HUD, campanhas, regras de ilha e referências a áudio.
- `audio/`: 24 arquivos originais preservados, mais 7 efeitos novos e 4 narrações pt-BR.
- `AUDIO.md`: relação dos eventos de jogo e dos arquivos associados.

O cenário tem uma ilha circular cercada pelo oceano. A água é uma zona letal com ataque de tubarão; uma barreira invisível mais adiante provoca a quebra do avião e morte do piloto. A campanha da FEB inclui falas nos trechos de Monte Castelo, Montese e Fornovo.
