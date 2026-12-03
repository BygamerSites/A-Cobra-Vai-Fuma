# Áudio do jogo

O jogo carrega os arquivos diretamente da pasta `audio/` por nomes relativos à página. Os 24 arquivos de áudio que já estavam no repositório foram mantidos com os mesmos nomes e letras; nenhuma renomeação ou conversão foi feita. Os arquivos adicionais cobrem tiros de pistola, passos, recarga, coleta, mar, ataque de tubarão, queda de avião e quatro falas da campanha.

## Eventos conectados

- `ally-rifle-burst.mp3`, `smg-burst.mp3`, `shotgun-blast.mp3`, `pistol-shot.mp3`, `bazooka-launch.mp3`: disparos por classe de arma.
- `enemy-rifle-shot-heavy.mp3`, `enemy-hurt.mp3`, `player-hurt.mp3`, `zombie-attack.mp3`, `zombie-hit.mp3`: combate e dano.
- `grenade-frag-explosion.mp3`, `gas-bomb-release.mp3`, `flashbang-burst.mp3`, `smoke-grenade-hiss.mp3`: granadas.
- `jeep-enter-exit.mp3`, `jeep-engine-loop.mp3`, `tank-engine-idle-loop.mp3`, `tank-tracks-loop.mp3`, `vehicle-mounted-machinegun.mp3`, `tank-cannon.mp3`, `aircraft-enter-cockpit.mp3`, `prop-plane-engine-loop.mp3`, `prop-plane-takeoff-flyby.mp3`, `parachute-deploy.mp3`: veículos.
- `ocean-waves.mp3`, `shark-bite.mp3`, `plane-breakup.mp3`, `footsteps-dirt.mp3`, `reload-weapon.mp3`, `item-pickup.mp3`: ambiente e interação.
- `story-intro.wav`, `story-battles.wav`, `story-fornovo.wav`, `story-ending.wav`: narração em português brasileiro nos capítulos e no encerramento.

A reprodução de áudio começa após a primeira interação do jogador, para respeitar a política de autoplay do navegador.
