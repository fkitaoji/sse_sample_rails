# SSE サンプル チャットアプリ

Server-Sent Events (SSE) を学習するためのサンプルプロジェクト。  
Rails の `ActionController::Live` と Redis pub/sub を組み合わせたリアルタイム通信を実装している。

## 技術スタック

| 役割 | 技術 |
|------|------|
| バックエンド | Ruby on Rails 7.2（API モード） |
| フロントエンド | React 18 + TypeScript（Vite） |
| データベース | PostgreSQL 16 |
| SSE 通知管理 | Redis 7（pub/sub） |
| 実行環境 | Docker Compose（ホスト OS へのインストール不要） |

## 機能

- ルームの作成・一覧表示
- ルームへの入退室（SSE で全メンバーにリアルタイム通知）
- メッセージのリアルタイム送受信（SSE）
- 入室中メンバーの一覧表示

## 起動方法

```bash
docker compose up
```

- フロントエンド: http://localhost:5173
- バックエンド API: http://localhost:3001

初回起動時は gem と npm パッケージのインストールが走るため数分かかる。

## SSE のアーキテクチャ

```
クライアントがメッセージ投稿
  → POST /api/v1/rooms/:id/messages (Rails)
    → PostgreSQL に保存
      → Redis PUBLISH "room:{id}"
        → 接続中の全クライアントへ SSE 配信
          → ブラウザの UI 更新
```

### SSE イベント種別

| event フィールド | タイミング | data |
|-----------------|-----------|------|
| `members` | 接続時（自分だけに送信） | 現在の入室メンバー一覧 |
| `joined` | 誰かが入室したとき | 入室したユーザー |
| `left` | 誰かが退室したとき | 退室したユーザー |
| `message` | メッセージが投稿されたとき | メッセージ内容 |
| `ping` | ハートビート（3 秒ごと） | 切断検知のみ（UI 更新なし） |

### 退室の検知方法

| 切断パターン | 検知方法 | `left` 配信まで |
|-------------|---------|----------------|
| 退室ボタン押下 | HTTP POST（明示的） | 即時 |
| タブを閉じる | ハートビート（3 秒間隔） | 最大 3 秒 |
| ネットワーク切断 | ハートビート（3 秒間隔） | 最大 3 秒 |

SSE はサーバー→クライアントの一方通行のため、クライアントの切断をサーバーが即座に知る手段がない。  
ハートビートは定期的に `sse.write` を呼び出すことで切断時の `IOError` を能動的に検知する仕組み。

## 重要ファイル

| ファイル | 役割 |
|----------|------|
| `app/controllers/api/v1/events_controller.rb` | SSE ストリーミングのコア |
| `app/services/sse_broadcaster.rb` | Redis pub/sub ラッパー |
| `config/puma.rb` | SSE 用スレッド数設定 |
| `client/src/hooks/useSSE.ts` | ブラウザ EventSource ラッパー |
| `client/src/components/RoomView.tsx` | SSE を使うメイン画面 |

## 開発時の注意事項

### コード変更時の再起動要否

**再起動不要（自動リロード）**

- `app/` 以下（controllers, models, services）
- `config/routes.rb`
- `client/src/` 以下（Vite HMR で即時反映）

**再起動必須**

- `config/initializers/` 以下
- `config/environments/` 以下
- `config/application.rb`
- `Gemfile`（gem 追加後は `docker compose build backend` も必要）

```bash
docker compose restart backend
```

### SSE 接続中のコードリロードについて

Rails のコードリロードは、SSE 接続が Interlock（スレッド間の排他制御）を保持している間はブロックされる。  
そのため、**SSE 接続中のブラウザタブが残っている状態でコードを変更しても、新しいコードはすぐに反映されない。**

**手順：**

1. ブラウザのタブを閉じる（または退室ボタンを押す）
2. 最大 3 秒待つ（ハートビートで切断検知）
3. 次のリクエストで新コードが自動的に読み込まれる

すぐに反映したい場合は `docker compose restart backend` を実行する。

### Puma のスレッド数

SSE は 1 接続につき 1 Puma スレッドを占有し続ける。  
`RAILS_MAX_THREADS=16`（docker-compose.yml で設定）なので、同時に最大 16 接続まで対応できる。

## SSE 実装コードリーディングガイド

このセクションは勉強会でコードを読むときの手引きです。  
「どのファイルをどの順番で読むか」を接続ライフサイクルに沿って示します。

### 登場人物（ファイル）

| ファイル | 役割 |
|----------|------|
| `client/src/hooks/useSSE.ts` | ブラウザ側: EventSource を開いてイベントを受け取る |
| `app/controllers/api/v1/events_controller.rb` | サーバー側: SSE ストリームを管理するコア |
| `app/services/sse_broadcaster.rb` | Redis へ PUBLISH する薄いラッパー |
| `app/controllers/api/v1/messages_controller.rb` | メッセージ保存 → PUBLISH のトリガー |
| `app/controllers/api/v1/rooms_controller.rb` | 退室・ルーム削除 → PUBLISH のトリガー |

---

### ステップ 1: ブラウザが SSE 接続を開く

**`client/src/hooks/useSSE.ts`**

```
useSSE(roomId, userId, handlers)
  └─ new EventSource(`/api/v1/rooms/${roomId}/events?user_id=${userId}`)
```

- `EventSource` はブラウザ組み込み API。GET リクエストを `text/event-stream` として開く。
- 接続は **ページを離れるまで維持**される（HTTP の持続接続）。
- `es.addEventListener("joined", ...)` のように named event ごとにリスナーを登録する（L44–L62）。
- `handlersRef` パターン（L26–L31）: handlers を ref に入れることで、  
  React の再レンダーが起きても `useEffect` を再実行せずにハンドラを最新に保つ。
- コンポーネントアンマウント時に `es.close()`（L71–L73）→ サーバー側の ensure を起動する。

---

### ステップ 2: Rails が SSE ストリームを開始する

**`app/controllers/api/v1/events_controller.rb`**

```ruby
include ActionController::Live   # L2: SSE に必要な Rails モジュール
```

`ActionController::Live` を include すると、レスポンスを少しずつ書き込める **ストリーミングレスポンス**になる。  
コントローラーの `index` アクションが **接続が続く間ずっとブロックし続ける**のがポイント。  
→ Puma スレッドを 1 本占有する（`config/puma.rb` で `RAILS_MAX_THREADS=16` にしている理由）。

```ruby
response.headers["Content-Type"] = "text/event-stream"   # L21
sse = ActionController::Live::SSE.new(response.stream)   # L25
```

`SSE.new` は Rails が提供するヘルパーで、`sse.write(data, event: "joined")` を呼ぶと  
以下のフォーマットでブラウザに書き込んでくれる:

```
event: joined
data: {"user":{"id":1,"name":"Alice"}}

```

---

### ステップ 3: 入室を他のメンバーに通知する

**`app/controllers/api/v1/events_controller.rb` L32–L41**

```ruby
RoomMembership.find_or_create_by!(user: user, room: room)   # 入室記録
SseBroadcaster.publish(room_id: room.id, event_type: "joined", ...)
members = room.members.map { ... }
sse.write(members, event: "members")   # 自分だけに現在メンバー一覧を送る
```

- `joined` は Redis に PUBLISH → ルームの全接続者に broadcast される（ステップ 5 で受け取る）。
- `members` は Redis を通さず **このクライアントだけに直接書き込む**。

**`app/services/sse_broadcaster.rb`**

```ruby
def self.publish(room_id:, event_type:, data:)
  payload = { event: event_type, data: data }.to_json
  REDIS.publish(channel_for(room_id), payload)   # L13
end
```

チャンネル名は `"room:1"` のような形式（`channel_for` L4–L6）。  
`REDIS` は共有接続（`config/initializers/redis.rb`）で **PUBLISH 専用**に使う。

---

### ステップ 4: ハートビートスレッドを起動する

**`app/controllers/api/v1/events_controller.rb` L52–L59**

```ruby
heartbeat_thread = Thread.new do
  loop do
    sleep HEARTBEAT_INTERVAL   # 3 秒
    sse.write({}, event: "ping")
  end
rescue IOError, ActionController::Live::ClientDisconnected
  subscriber&.unsubscribe   # メインスレッドの subscribe ループを終了させる
end
```

**なぜ必要か:**  
次のステップの `subscriber.subscribe` はブロッキング待機のため、  
メッセージが届かない間は `sse.write` が一切呼ばれない。  
クライアントが切断しても `IOError` が発生しないので ensure が実行されず、  
退室処理が行われない。ハートビートで定期的に書き込むことで切断を能動的に検出する。

---

### ステップ 5: Redis チャンネルを subscribe してメッセージを中継する

**`app/controllers/api/v1/events_controller.rb` L63–L71**

```ruby
subscriber = Redis.new(url: ENV.fetch("REDIS_URL", ...))   # 専用 Redis 接続

subscriber.subscribe(SseBroadcaster.channel_for(room.id)) do |on|
  on.message do |_channel, raw_payload|
    parsed = JSON.parse(raw_payload)
    sse.write(parsed["data"], event: parsed["event"])   # ブラウザへ転送
  end
end
```

**重要: なぜ専用接続が必要か**  
`subscribe` はブロッキング命令（メッセージが届くまでスレッドを止め続ける）。  
共有の `REDIS` 定数で subscribe すると他のリクエストが Redis を使えなくなる。  
SSE 接続ごとに `Redis.new` で新しい接続を作る必要がある。

**fan-out の仕組み:**

```
POST /messages → REDIS.publish("room:1", payload)
                   ↓
         Redis チャンネル "room:1"
           ↙          ↓          ↘
  Alice の          Bob の      Carol の
  subscriber      subscriber   subscriber
  (sse.write)    (sse.write)  (sse.write)
```

同じチャンネルを subscribe している接続が全員メッセージを受け取る。

---

### ステップ 6: 切断時のクリーンアップ（ensure）

**`app/controllers/api/v1/events_controller.rb` L78–L104**

```ruby
ensure
  heartbeat_thread&.kill          # ハートビートスレッドを止める
  begin
    subscriber&.unsubscribe       # subscribe ループを終了
  rescue Redis::SubscriptionError
    # ハートビートスレッドが先に unsubscribe した場合は無視
  end
  subscriber&.close               # 専用 Redis 接続を返却

  membership = RoomMembership.find_by(user: user, room: room)
  if membership                   # 冪等チェック
    membership.destroy
    SseBroadcaster.publish(..., event_type: "left", ...)
  end

  sse.close                       # Puma スレッドを解放
end
```

**冪等チェックが必要な理由:**  
退室ボタン押下時は「退室 API（`POST /leave`）→ SSE 切断」の順に処理される。  
`POST /leave` がすでに membership を削除して `left` を publish した後に  
ensure が動くので、`find_by` で membership の存在を確認してから publish する。  
確認せずに publish すると `left` イベントが 2 回送信されてしまう。

---

### 退室の 2 パス設計

| パス | ファイル | タイミング |
|------|----------|-----------|
| **明示的退室** | `rooms_controller.rb` `leave` アクション | 退室ボタン押下で即時 |
| **ハートビート検知** | `events_controller.rb` ensure ブロック | タブを閉じた後、最大 3 秒 |

```
退室ボタン押下
  → POST /rooms/:id/leave  (rooms_controller.rb#leave)
    → membership.destroy
      → REDIS.publish "left"  ← 即時配信
        → SSE 切断
          → ensure (events_controller.rb)
            → find_by → nil なので skip  ← 二重送信を防ぐ

タブを閉じる
  → heartbeat: sse.write → IOError
    → subscriber.unsubscribe
      → ensure (events_controller.rb)
        → find_by → あれば destroy & "left" 配信  ← ここで初めて配信
```

---

### DevTools で SSE を確認する方法

1. Chrome DevTools を開く（F12）
2. **Network** タブ → フィルターを「Fetch/XHR」または「All」に設定
3. ルームに入室する
4. `events?user_id=...` というリクエストを探す
5. **EventStream** タブを開く → リアルタイムで受信したイベントが表示される

```
event: members  data: [{"id":1,"name":"Alice"}]
event: joined   data: {"user":{"id":2,"name":"Bob"}}
event: message  data: {"id":5,"body":"こんにちは","user":{...}}
event: ping     data: {}
```

---

## 操作コマンド

```bash
# 起動
docker compose up

# バックグラウンドで起動
docker compose up -d

# ログ確認
docker compose logs -f backend
docker compose logs -f frontend

# バックエンド再起動
docker compose restart backend

# 停止
docker compose down

# DB・ボリュームも含めて全削除
docker compose down -v
```
