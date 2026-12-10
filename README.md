# A Cobra Vai Fumar

Versão jogável do jogo histórico da FEB em `index.html`. O jogo usa os arquivos de áudio locais da pasta `audio/` (não requer API ou serviço de áudio externo).

## Abrir o jogo

Sirva a pasta em um servidor HTTP estático e abra `index.html`. Por exemplo:

```sh
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000/`. A primeira interação do jogador libera o áudio no navegador.

## Modo Online pela internet

O menu inicial tem o botão **7. Modo Online · jogar pela internet**, para partidas competitivas com amigos em qualquer conexão, sem conta, sem senha e sem servidor privado de jogo.

- **Criar sala:** escolha o nome e clique em *Jogar online · criar sala*. Você vira automaticamente o host, sua conexão carrega a partida para os amigos e o jogo gera um **código de 4 letras** (ex.: `GSKM`). O host escolhe um dos três mapas da campanha (Monte Castelo, Montese ou Fornovo).
- **Entrar:** digite o código de 4 letras enviado pelo host. A sala aceita **até 10 jogadores**; novas tentativas recebem *Sala cheia (10/10)*. Não há senha.
- **Sala de espera:** mostra o código, o mapa e a lista numerada de P1 a P10. Só o host vê o botão **▶ Iniciar partida agora**; ele pode iniciar imediatamente, inclusive sozinho, sem mínimo de jogadores.
- **Partida:** é o modo **Contra BR**: todos saltam do C-47 de paraquedas, a zona verde fecha aos poucos, as caixas e casas dão armas, colete e bazuca. O host é autoritativo (vida, dano, abates, zona e fim), então qualquer jogador pode causar e receber dano, inclusive de explosões.
- **Durante a partida:** **Tab** mostra o placar, **Esc** (ou o botão ⏸ MENU) abre o menu da partida sem recarregar a página, e a lista de abates aparece no canto.
- **Fim de partida:** mostra o vencedor, o placar e o botão **↻ Voltar à sala**, que devolve todos para a sala de espera — a tela inicial não reaparece e é possível jogar outra partida na hora.

A rede é P2P por WebRTC com duas rotas de sinalização em paralelo (PeerJS e um serviço de mensagens público, em `peerFallback.js`); a primeira que abrir atende a sala, então redes que bloqueiam o PeerJS continuam jogando. Depois do encontro inicial, os dados vão direto entre os navegadores. A rede é P2P por WebRTC (PeerJS): o serviço público serve só para o encontro inicial e, depois, os pacotes vão diretamente entre os computadores. Quem cria a sala é o host e sua conexão distribui o estado da partida. O jogo precisa de internet para o modo online; o Three.js continua incluído localmente (`three.min.js`).

## Conteúdo

- `index.html`: jogo completo em Three.js, mapas, HUD, campanhas, regras de ilha e referências a áudio. A tela inicial toca duas aberturas em sequência: a embutida na página e `intro2.mp4`.
- `audio/`: 24 arquivos originais preservados, mais 7 efeitos novos e 4 narrações pt-BR.
- `AUDIO.md`: relação dos eventos de jogo e dos arquivos associados.

O cenário tem uma ilha circular cercada pelo oceano. A água é uma zona letal com ataque de tubarão; uma barreira invisível mais adiante provoca a quebra do avião e morte do piloto. A campanha da FEB inclui falas nos trechos de Monte Castelo, Montese e Fornovo.
