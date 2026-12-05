# Vinil AR

Toca-discos interativo em **WebAR**, direto no navegador (sem instalar nada).
Tema: música — discos do The Weeknd e do ZAYN, mesa e toca-discos em tamanho real.

Tecnologias: HTML, CSS, JavaScript, **Three.js** e **WebXR** (hit-test + DOM overlay).

## O que a aplicação faz

| Requisito | Onde aparece |
|---|---|
| Modelos 3D otimizados (.glb) | `assets/models/` — mesa, toca-discos, expositor, capa, vinil e seta (≈ 600 KB no total) |
| Sobreposição a objetos reais | Modo RA: a cena é ancorada no chão (mesa virtual) ou sobre uma mesa real (botão **Mesa** desligado), com sombras |
| Setas direcionais | Indicam o disco a escolher, o prato de destino, o botão START e cada peça da montagem |
| Animações de montagem | O disco sai da capa e encaixa no prato; o botão **Montagem** monta o toca-discos em 5 passos |
| Alertas visuais | Ícone 3D pulsante + faixa na tela + vibração (ex.: START sem disco, trocar o disco girando, agulha em contato) |

## Como rodar

```bash
npm start          # abre em http://localhost:8080
```

(ou `python -m http.server 8080`). Não funciona abrindo o `index.html` direto do disco.

### No celular (RA de verdade)

A RA exige **HTTPS** e **Chrome no Android** com ARCore. Opções:

- Publicar a pasta no **GitHub Pages** (ou Netlify/Vercel) e abrir o link no celular;
- No VS Code: painel **Portas → Encaminhar uma porta (8080)** com visibilidade pública.

Em iPhone ou aparelhos sem ARCore, use o **Modo câmera** (cena sobre a imagem da câmera, sem rastreamento) ou **Visualizar em 3D**.

## Como usar

1. **Iniciar RA** → aponte para o chão → toque para posicionar a mesa.
2. Toque em um disco: ele sai da capa e vai para o prato.
3. Toque em **START** (no toca-discos ou no ▶): o prato gira, o braço desce e a música começa.
4. **Montagem** mostra as peças do toca-discos e como se encaixam.
5. Botões laterais: girar, redimensionar, reposicionar e ligar/desligar a mesa virtual.

## Personalização

- **Capas oficiais:** salve a imagem em `assets/covers/<id>.jpg` (`after-hours`, `kiss-land`, `my-dear-melancholy`, `mind-of-mine`, `icarus-falls`, `konnakol`). Sem o arquivo, é usada uma arte original gerada pelo app.
- **Músicas:** salve um áudio em `assets/audio/<id>.mp3`. Sem o arquivo, toca um loop instrumental sintetizado com chiado de vinil.
- **Discos e pôsteres:** edite `js/albums.js` (os pôsteres do painel ao fundo também aceitam imagem em `assets/covers/<id>.jpg`).
- **Modelos:** edite `tools/build-models.mjs` e rode `npm install && npm run build:models`.

## Estrutura

```
index.html            página e interface
css/style.css         estilos
js/main.js            cena, RA, interações e animações
js/textures.js        texturas procedurais (madeira, sulcos, capas)
js/audio.js           áudio (mp3 ou sintetizador)
js/albums.js          catálogo de discos
assets/models/*.glb   modelos 3D
lib/three/            Three.js r170 (cópia local)
tools/                gerador dos .glb
```
