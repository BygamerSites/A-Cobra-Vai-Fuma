# Áudio do jogo

O jogo carrega os arquivos diretamente de `audio/`, por nomes relativos ao `index.html`. Essa pasta contém 44 MP3s mono ou estéreo: 29 efeitos a 48 kb/s, oito arquivos de armas a 64 kb/s, uma música de menu estéreo a aproximadamente 192 kb/s, o ambiente de batalha em estéreo a 112 kb/s, um tiro distante mono a 64 kb/s e quatro trechos curtos de rádio a 48 kb/s. Os dez arquivos `story-*.wav` da História permanecem separados e inalterados.

## Eventos conectados

- **Menu inicial:** `main-menu-war-theme.mp3`, tema instrumental original em loop; inicia ao mostrar o menu e para ao começar uma partida.
- **Ambiente de gameplay:** `dennish18-military-battle-ww2-128556.mp3` toca em loop suave durante as partidas de todos os modos. `dragon-studio-gunshot-504030.mp3` entra como disparo distante e espaçado, em volume reduzido.
- **Comunicações de rádio:** quatro recortes (`u_wxn5lzrjy3-military-radio-communication-222904-clip-01.mp3` a `-clip-04.mp3`) são escolhidos aleatoriamente em intervalos longos durante a partida. A gravação original está em inglês; os trechos foram filtrados para timbre de rádio e não tocam no menu ou nas cenas da História.
- **Armas do jogador:** `pistol-shot.mp3` (pistola/revólver), `ally-rifle-burst.mp3` (rifles), `shotgun-blast.mp3`, `smg-burst.mp3` (tiro isolado para armas automáticas, repetido a cada disparo) e `bazooka-launch.mp3`.
- **Combate e dano:** `enemy-rifle-shot-heavy.mp3`, `player-hurt.mp3`, `enemy-hurt.mp3`, `zombie-hit.mp3`, `zombie-attack.mp3` e `zombie-groan-loop.mp3`.
- **Granadas e explosivos:** `grenade-throw.mp3` (arremesso), `grenade-frag-explosion.mp3` (impacto/explosão de fragmentação), `flashbang-burst.mp3`, `gas-bomb-release.mp3` seguido por `smoke-grenade-hiss.mp3` na granada de fumaça, `bomb-whistle.mp3` (queda da bomba), `bomb-explosion.mp3` e `rocket-impact.mp3`.
- **Tanque, jipe e avião:** `tank-cannon.mp3`, `vehicle-mounted-machinegun.mp3` (um tiro isolado por disparo), `tank-engine-idle-loop.mp3`, `tank-tracks-loop.mp3`, `jeep-enter-exit.mp3`, `jeep-engine-loop.mp3`, `aircraft-enter-cockpit.mp3`, `prop-plane-engine-loop.mp3`, `prop-plane-takeoff-flyby.mp3`, `parachute-deploy.mp3` e `plane-breakup.mp3`.
- **Impactos e ambiente:** `vehicle-hit.mp3`, `vehicle-explosion.mp3`, `shark-bite.mp3`, `ocean-waves.mp3`, `footsteps-dirt.mp3`, `reload-weapon.mp3` e `item-pickup.mp3`.

Motores, esteiras, mar, gemido distante, música do menu e ambiente de batalha usam instâncias de loop reutilizadas. O ambiente de batalha inicia na entrada comum da partida (BR, zumbi, História e demais modos) e para ao encerrar ou entrar em uma cena; os tiros distantes acontecem aproximadamente a cada 13–26 segundos e as chamadas de rádio em intervalos aleatórios mais longos. Os loops de tanque param ao estacionar, sair ou destruir o veículo; os de jipe e avião também param ao sair ou terminar o estado do veículo. As armas automáticas usam uma amostra curta de tiro único por evento: ao manter o disparo pressionado, o jogo inicia outro tiro na cadência da arma sem truncar o anterior nem tocar uma rajada pré-gravada. Arremesso, assovio/queda e impacto/explosão são eventos separados, sem os tons sintetizados antigos do HTML.

## Dublagens preservadas

`story-intro.wav`, `story-intro-02.wav`, `story-intro-03.wav`, `story-battles.wav`, `story-battles-02.wav`, `story-fornovo.wav`, `story-fornovo-02.wav`, `story-ending.wav`, `story-ending-02.wav` e `story-ending-03.wav` são as dez falas em português brasileiro das cenas da História. Ao avançar de parágrafo, a fala anterior para e começa a dublagem correspondente.

A reprodução de áudio começa após a interação do jogador, respeitando a política de autoplay do navegador. Efeitos, música e dublagens permanecem em arquivos separados.
