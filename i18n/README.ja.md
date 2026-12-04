<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/banner-dark.svg">
    <img src="../assets/banner.svg" width="880" alt="tabtangoのバナー: インコのリノとルアがタンゴを踊り、3つのカラーカーソルが共有ブラウザタブの上で踊っている">
  </picture>
</p>

<h1 align="center">tabtango: 1つのタブをいっしょに</h1>

<p align="center">
  <a href="https://kwy404.github.io/tabtango/app/"><b>アプリを開く</b></a> &middot;
  <a href="https://kwy404.github.io/tabtango/ja/">ウェブサイト</a> &middot;
  <a href="https://kwy404.github.io/tabtango/ja/#download">拡張機能を入手</a>
</p>

<p align="center">
  <a href="../README.md">English</a> &middot; <a href="README.pt-BR.md">Português</a> &middot; <a href="README.es.md">Español</a> &middot; <b>日本語</b>
</p>

ブラウザの1つのタブを、最大4人の友だちと共有できます。音つきでライブ視聴し、通話やチャットをしながら、それぞれの色のカーソルで指し示せます。すべてWebRTCでブラウザ同士が直接つながるので、アカウントも、インストールも、こちらのサーバーも要りません。

[ウェブサイト](https://kwy404.github.io/tabtango/ja/)には練習フロアがあり、アプリを開く前に3人の仮のゲストとポインター機能を試せます。

## しくみ

<table>
  <tr>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/share-tab-dark.svg"><img src="../assets/illustrations/share-tab.svg" alt="2つのスポットライトの下の共有タブが3人の友だちに配信されている"></picture><br><b>1. タブを共有する</b><br>ルームを作って共有するタブを選びます。音もいっしょに届きます。</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/six-words-dark.svg"><img src="../assets/illustrations/six-words.svg" alt="6つの言葉、QRコード、リンクで、友だちはそのままルームへ"></picture><br><b>2. 友だちは3通りで入れる</b><br>6つの言葉、QRコード、招待リンクのどれでも、同じ言葉を使います。友だちは言葉を貼り付けるか、コードを読み取るか、リンクを開くだけでルームに入れます。確認の手順はありません。</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/pointer-layer-dark.svg"><img src="../assets/illustrations/pointer-layer.svg" alt="配信の上に重なるカラーカーソル、クリックの波紋、レーザー"></picture><br><b>3. 指して、話して、ついていく</b><br>カーソル、クリックの波紋、レーザー、音声、カメラ、チャット。</td>
  </tr>
</table>

## 主な機能

- **音つきのタブ共有**。ウィンドウや画面全体も、最大1080p、毎秒30フレームで共有できます。
- **ポインター機能:** 全員のカーソルを席の色で表示し、届いたときになめらかに動かし、クリックの波紋とレーザーも出ます。
- **6つの言葉、QRコード、リンク:** リンクは言葉を`#`の後ろに入れます。ブラウザはその部分をどのサーバーにも送らず、リンクを開けばそのままルームに入れます。2回目の確認はなく、言葉がそのままチケットなので、招待したい人にだけ共有してください。
- **強力なノイズ抑制つきの音声。** AudioWorkletで標準でオンになり、マイクテストもあります。
- **返信、リアクション、「ここを見て」つきのチャット:** メッセージに共有タブの1点を添えると、全員の画面で点滅します。
- **カメラ、ミュート、カメラオフ、マイク、カメラ、スピーカーの選択**(ブラウザが許す場合)。通話中でも切り替えられます。
- **右クリックメニュー**、長押し、Shift+F10: ここを指す、誰かのポインターをズームで追う、ページのリンクをコピー、自分だけの音量やミュート、誰かを進行役にする、コピー、返信、リアクション。進行役は目立つポインターで案内しますが、ホストのブラウザを操作できる人はいません。
- **ついてきて**機能で今見ているページを送れます。**PWA**は日本語、英語、ポルトガル語、スペイン語に対応し、選択ボックス、スイッチ、スライダーはVoodoo.jsで作られているので、どのブラウザでも同じ見た目です。

## 任意の拡張機能

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="../assets/illustrations/extension-dark.svg"><img src="../assets/illustrations/extension.svg" width="560" alt="拡張機能が共有中の実際のタブにゲストのカーソルを描く"></picture></p>

ウェブページは別のタブを見たり、そこに描いたりできません。拡張機能がないと、友だちのカーソルは配信の上のアプリ内にだけ表示されます。入れると、共有中の実際のタブにも表示されます。

1. [ウェブサイト](https://kwy404.github.io/tabtango/ja/#download)からzipをダウンロードし(SHA-256もそこにあります)、残しておくフォルダに展開します。
2. ブラウザの拡張機能ページを開き、デベロッパーモードをオンにします。
3. **パッケージ化されていない拡張機能を読み込む**を選び、`tabtango-extension`フォルダを指定します。

どのストアにも載っていないため、手動でインストールします。フォルダからパッケージ化されていないManifest V3拡張機能を読み込めるデスクトップブラウザで動きます。署名済みの拡張機能しか受け付けないブラウザは、まだ対象外です。

権限: `activeTab`(ボタンを押したタブだけ)、`scripting`(そのタブにレイヤーを置く)、`storage`(ブラウザを開いている間タブを覚える)、tabtangoアプリのページだけで動く連携用スクリプト、そして任意で「ページをまたいでついてきて」のためのサイトへのアクセス。

**リモート操作は、あえて入れていません。** ゲストは指し示せますが、あなたのブラウザでクリック、入力、スクロールをできる人はいません。

## 正直な制限

- tabtangoは共有タブを映像としてだけ見ます。ページを読んだり変えたりはできません。
- ルームを作るにはデスクトップブラウザが必要です。スマートフォンはゲストとして参加できます。
- タブの音を届けるには、音声も共有するオプションをオンにしてください。
- 映像はホストから各ゲストへ送られます。1つのルームは5人までです。
- 最初の握手は、暗号化されたうえで公開のMQTTリレーを通ります。リレーが見えるのはランダムなトピックと暗号文だけです。
- 厳しいネットワークでは、自分のTURNサーバーが必要になることがあります(設定)。

## 開発

```bash
npm install
npm run serve
npm test
npm run e2e
```

`npm run site:check`で、4言語の文言、ページ、すべてのリンクを確認できます。

## 作者

作者はAlexandre Kohler: [GitHub](https://github.com/kwy404)と[LinkedIn](https://www.linkedin.com/in/alexandre-silva-173687256/)。サイトとアプリは[Monsoon](https://kwy404.github.io/monsoon/)、[Voodoo.js](https://kwy404.github.io/Voodoo.js/)、[glyphfox](https://kwy404.github.io/glyphfox/)で作られています。ライセンスは[MIT](../LICENSE)。
