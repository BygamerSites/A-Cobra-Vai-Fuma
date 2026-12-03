# A Cobra Vai Fumar

Versão jogável do jogo histórico da FEB em `index.html`. O jogo usa os arquivos de áudio locais da pasta `audio/` (não requer API ou serviço de áudio externo).

## Abrir o jogo

Sirva a pasta em um servidor HTTP estático e abra `index.html`. Por exemplo:

```sh
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000/`. A primeira interação do jogador libera o áudio no navegador.

## Conteúdo

- `index.html`: jogo completo em Three.js, mapas, HUD, campanhas, regras de ilha e referências a áudio.
- `audio/`: 24 arquivos originais preservados, mais 7 efeitos novos e 4 narrações pt-BR.
- `AUDIO.md`: relação dos eventos de jogo e dos arquivos associados.

O cenário tem uma ilha circular cercada pelo oceano. A água é uma zona letal com ataque de tubarão; uma barreira invisível mais adiante provoca a quebra do avião e morte do piloto. A campanha da FEB inclui falas nos trechos de Monte Castelo, Montese e Fornovo.
