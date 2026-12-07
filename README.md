# CarPlay Lyrics

Spotify で再生中の曲の歌詞を、iPhone と CarPlay の画面に再生位置に合わせて表示するアプリです。

- 歌詞の取得元: [LRCLIB](https://lrclib.net)（無料・API キー不要。同期歌詞(LRC)が見つからなければ、同期なしの歌詞を表示）
- 再生状態の取得: Spotify App Remote SDK（`react-native-spotify-remote`）
- CarPlay 表示: `react-native-carplay` の List テンプレート（今の行に再生中マーク、前1行と後3行を表示）
- Spotify がなくても表示を確認できる **デモモード** 付き

```
Spotify アプリ ──(App Remote)──▶ src/player/spotify.ts ─┐
                                 src/player/demo.ts ────┤
                                                        ▼
                    LRCLIB ◀── src/lyrics/controller.ts ──▶ src/store.ts (zustand)
                  (キャッシュ: AsyncStorage)                │
                                           ┌────────────────┴───────────────┐
                                           ▼                                ▼
                                  App.tsx (iPhone 画面)          src/carplay/carplay.ts (CarPlay)
```

## 必要なもの

- Mac と Xcode（iOS のビルドは Mac でしかできません）
- Node.js 20 以上、CocoaPods
- iPhone 実機と Spotify アプリ（App Remote はシミュレータでは動きません）
- Spotify Developer のアプリ登録（下記）

## セットアップ

```bash
npm install
```

`.npmrc` で `legacy-peer-deps=true` を設定しています。`react-native-carplay` の peerDependencies が React 19 / RN 0.81 にまだ対応していないためです（動作には問題ありません）。

### Spotify Developer の設定

1. <https://developer.spotify.com/dashboard> でアプリを作る
2. **Redirect URIs** に `carplaylyrics://spotify-login-callback` を追加する
3. **APIs used** で **iOS** を選び、Bundle ID に `com.toshiyuki.CarPlayLyrics` を登録する
4. Client ID を `.env` に書く

```bash
cp .env.example .env
```

`.env` の `EXPO_PUBLIC_SPOTIFY_CLIENT_ID=` の後に Client ID を書きます。

### ネイティブプロジェクトの生成

`ios/` フォルダは Git で管理していません。`plugins/withCarPlay.js` から毎回生成します。

```bash
npm run prebuild
```

prebuild で次の設定が自動で入ります。

- CarPlay Audio の entitlement
- Info.plist の Scene 設定（iPhone 画面用 `PhoneSceneDelegate`、CarPlay 用 `CarSceneDelegate`）
- AppDelegate の差し替え（どちらの画面が先に開いても JS が1回だけ起動するようにする）
- Spotify ログインのコールバック URL を処理するコード

ネイティブ側を直すときは、`ios/` ではなく `plugins/ios/` のテンプレートを編集して、`npm run prebuild` をやり直してください。

## 動かし方

### A. シミュレータ + CarPlay 画面（デモモード）

同梱の Spotify SDK (v1.2.1) は Apple Silicon 用シミュレータに対応していません。なので、シミュレータでは Spotify を外してビルドします。

```bash
SPOTIFY_DISABLED=1 npx expo prebuild --platform ios --clean
```

```bash
npm run ios:sim
```

1. シミュレータのメニューで **I/O → External Displays → CarPlay** を選ぶと、CarPlay の画面が開きます
2. iPhone 側でアプリの「デモ」を押すと、両方の画面で歌詞が流れます

### B. iPhone 実機（Spotify）

Spotify 込みのビルドに戻すときは、`SPOTIFY_DISABLED` を付けずに prebuild をやり直します。

```bash
npm run prebuild
```

```bash
npm run ios:device
```

1. アプリで「Spotify に接続」をタップする
2. Spotify アプリでログインを許可すると、アプリに戻って歌詞が表示されます

**署名エラーが出るとき**（`Provisioning profile ... doesn't include the com.apple.developer.carplay-audio entitlement` など）: Apple から CarPlay entitlement の承認を受けていないと、この entitlement 付きでは実機用の署名ができません。承認されるまでは、entitlement なしでビルドして iPhone 画面だけ確認できます（実機の CarPlay にはアプリが出ません）。

```bash
CARPLAY_ENTITLEMENT=0 npm run prebuild
```

```bash
npm run ios:device
```

初めて実機に入れるときの準備:

- iPhone の **設定 → プライバシーとセキュリティ → デベロッパモード** をオンにする（再起動あり）
- 無料の Apple ID で署名した場合は、**設定 → 一般 → VPN とデバイス管理** で開発元を信頼する
- `npm run ios:device` で iPhone が一覧に出ないときは、USB でつないで「このコンピュータを信頼」を許可する

実機と CarPlay の組み合わせは、Xcode の Additional Tools に入っている **CarPlay Simulator**（Mac 用アプリ）に iPhone を USB でつないで試せます。

## 注意: 実際の車で使うには

- **CarPlay entitlement**: 実機（実車や CarPlay Simulator）の CarPlay にアプリを出すには、`com.apple.developer.carplay-audio` を含んだプロビジョニングプロファイルが必要です。これには [Apple への申請](https://developer.apple.com/contact/carplay/) と承認が要ります。シミュレータの CarPlay 画面なら申請なしで動きます。
  - このアプリは自分では音を鳴らさない「歌詞表示アプリ」なので、Audio カテゴリでの承認や App Store 審査は通りにくいと考えておいてください。
- **安全のため**: 表示は前1行・今の行・後3行の最小限に絞っています。運転中は画面を注視しないでください。

## 技術メモ

- **旧アーキテクチャ（`newArchEnabled: false`）でビルドしています**。`react-native-carplay` は New Architecture（ブリッジなし）だと接続イベントが JS に届かない実装です。`react-native-spotify-remote`（2022年が最終更新）も旧アーキテクチャ向けです。
  - Expo SDK 54 は旧アーキテクチャが使える最後の SDK です。SDK 55 以降に上げる場合は、この2つのライブラリを置き換えるか修正する必要があります。
- `@react-native-async-storage/async-storage` v3 は New Architecture 専用なので、v2.2.0 を使っています。
- Spotify は再生・一時停止・シーク時にしかイベントを送らないので、再生位置は「最後に受け取った位置 + 経過時間」で計算しています。さらに5秒ごとに Spotify に問い合わせてずれを直しています。ずれる場合は画面下の「タイミング」で ±0.5秒ずつ調整できます。
- 歌詞は曲ごとに AsyncStorage にキャッシュします（見つからなかった曲は1日後に再検索）。

## 開発コマンド

| コマンド | 内容 |
| --- | --- |
| `npm test` | ユニットテスト（LRC パース、LRCLIB 検索、CarPlay 表示ロジック） |
| `npm run typecheck` | TypeScript の型チェック |
| `npm run prebuild` | `ios/` を作り直す |
| `npm run ios:device` | 実機でビルドして起動 |
| `npm run ios:sim` | Spotify なしでシミュレータ起動 |

## ファイル構成

```
App.tsx                     iPhone 画面
index.js                    エントリ（CarPlay・歌詞の処理を React の外で起動）
app.json                    Expo の設定（Bundle ID、旧アーキテクチャ、プラグイン）
react-native.config.js      SPOTIFY_DISABLED=1 で Spotify を外す
plugins/withCarPlay.js      CarPlay / Scene / AppDelegate を生成する config plugin
plugins/ios/                上のプラグインが使うネイティブのテンプレート
src/bootstrap.ts            起動処理
src/store.ts                アプリの状態（zustand）
src/lyrics/lrc.ts           LRC のパースと、今の行の検索
src/lyrics/lrclib.ts        LRCLIB クライアント
src/lyrics/cache.ts         歌詞キャッシュ
src/lyrics/controller.ts    歌詞の取得と、今の行の追跡
src/player/spotify.ts       Spotify App Remote
src/player/demo.ts          デモ再生
src/carplay/carplay.ts      CarPlay テンプレート
src/carplay/viewModel.ts    CarPlay に出す行を組み立てる（テストあり）
src/ui/                     iPhone 画面のコンポーネント
test/                       ユニットテスト
```
