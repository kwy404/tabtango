<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/banner-dark.svg">
    <img src="../assets/banner.svg" width="880" alt="Banner do tabtango: Lino e Lua, dois periquitos, dançam tango enquanto três cursores coloridos dançam numa aba compartilhada">
  </picture>
</p>

<h1 align="center">tabtango: naveguem juntos numa aba</h1>

<p align="center">
  <a href="https://kwy404.github.io/tabtango/app/"><b>Abrir o app</b></a> &middot;
  <a href="https://kwy404.github.io/tabtango/pt/">Site</a> &middot;
  <a href="https://kwy404.github.io/tabtango/pt/#download">Baixar a extensão</a>
</p>

<p align="center">
  <a href="../README.md">English</a> &middot; <b>Português</b> &middot; <a href="README.es.md">Español</a> &middot; <a href="README.ja.md">日本語</a>
</p>

Compartilhe uma aba do navegador com até quatro amigos. Eles assistem ao vivo com o som, conversam com você, usam o chat e apontam com cursores coloridos. Tudo vai direto entre os navegadores por WebRTC: sem conta, sem instalar nada, sem servidor nosso.

O [site](https://kwy404.github.io/tabtango/pt/) tem uma pista de treino para testar a camada de ponteiros com três convidados de mentira antes de abrir o app.

## Como funciona

<table>
  <tr>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/share-tab-dark.svg"><img src="../assets/illustrations/share-tab.svg" alt="Uma aba compartilhada sob dois holofotes, transmitida para três amigos"></picture><br><b>1. Compartilhe uma aba</b><br>Crie uma sala e escolha a aba. O som vai junto.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/six-words-dark.svg"><img src="../assets/illustrations/six-words.svg" alt="Seis palavras, um QR code ou um link, e o amigo já está na sala"></picture><br><b>2. Os amigos entram de três jeitos</b><br>Seis palavras, um QR code ou um link de convite, todos com as mesmas palavras. Seu amigo cola as palavras, lê o código ou abre o link e já está na sala, sem nada para confirmar.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/pointer-layer-dark.svg"><img src="../assets/illustrations/pointer-layer.svg" alt="Cursores coloridos, ondas de clique e um laser sobre a transmissão"></picture><br><b>3. Apontem, conversem e sigam</b><br>Cursores, ondas de clique e laser, voz, câmeras e chat.</td>
  </tr>
</table>

## O que vem junto

- **Aba com som**, ou uma janela ou a tela inteira, até 1080p a 30 quadros por segundo.
- **Camada de ponteiros:** o cursor de cada um na cor do seu lugar, suavizado na chegada, com ondas de clique e laser.
- **Seis palavras, QR code ou link:** o link leva as palavras depois do `#`, parte que o navegador nunca envia a nenhum servidor, e abrir o link leva direto para a sala. Não há segunda conferência: as palavras são o ingresso, então compartilhe só com quem você quer.
- **Voz com supressão de ruído Forte**, ligada por padrão num AudioWorklet, com teste de microfone.
- **Chat com respostas, reações e "aponte aqui":** uma mensagem pode levar um ponto da aba que pisca em todas as telas.
- **Câmeras, mudo, câmera desligada e escolha de microfone, câmera e alto-falante** (onde o navegador deixa), que valem no meio da chamada.
- **Menu do botão direito**, toque longo ou Shift+F10: apontar aqui, seguir o ponteiro de alguém com zoom, copiar o link da página, volume e silenciar só para você, tornar alguém condutor, copiar, responder e reagir. O condutor guia com o ponteiro em destaque; ninguém controla o navegador do anfitrião.
- **Siga-me** para enviar a página em que você está, e um **PWA** em português, inglês, espanhol e japonês, com seletores, chaves e controles deslizantes feitos com Voodoo.js, iguais em qualquer navegador.

## A extensão opcional

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/extension-dark.svg"><img src="../assets/illustrations/extension.svg" width="560" alt="A extensão desenha os cursores dos convidados na própria aba compartilhada"></picture></p>

Uma página da web não consegue ver nem desenhar em outra aba. Sem a extensão, os cursores aparecem no app sobre a transmissão. Com ela, aparecem também na própria aba compartilhada.

1. Baixe o zip no [site](https://kwy404.github.io/tabtango/pt/#download) (o SHA-256 está lá) e descompacte numa pasta que você vai manter.
2. Abra a página de extensões do navegador e ligue o modo de desenvolvedor.
3. Escolha **Carregar sem compactação** e selecione a pasta `tabtango-extension`.

Ela é instalada à mão porque não está em nenhuma loja. Funciona em navegadores de computador que carregam uma extensão Manifest V3 sem compactação; navegadores que só aceitam extensões assinadas ainda não são suportados.

Permissões: `activeTab` (só a aba onde você clicou no botão), `scripting` (a camada nessa aba), `storage` (lembrar a aba enquanto o navegador está aberto), um script de ponte só nas páginas do app tabtango e, opcional, acesso aos sites para "Siga-me entre páginas".

**Sem controle remoto, de propósito.** Os convidados apontam, mas ninguém clica, digita ou rola no seu navegador.

## Limites honestos

- O tabtango vê a aba só como vídeo. Ele não lê nem altera a página.
- Criar a sala exige um navegador de computador; celulares entram como convidados.
- O som da aba exige a opção de compartilhar o áudio ligada.
- O vídeo sai do anfitrião para cada convidado; cinco pessoas por sala.
- O primeiro aperto de mão passa, criptografado, por relays MQTT públicos, que só veem um tópico aleatório e dados cifrados.
- Redes rígidas podem precisar de um servidor TURN seu (Configurações).

## Desenvolver

```bash
npm install
npm run serve
npm test
npm run e2e
```

`npm run site:check` confere os textos nos quatro idiomas, as páginas e todos os links.

## Autor

Feito por Alexandre Kohler: [GitHub](https://github.com/kwy404) e [LinkedIn](https://www.linkedin.com/in/alexandre-silva-173687256/). O site e o app usam [Monsoon](https://kwy404.github.io/monsoon/), [Voodoo.js](https://kwy404.github.io/Voodoo.js/) e [glyphfox](https://kwy404.github.io/glyphfox/). Licença [MIT](../LICENSE).
