// ==================================================
// tarkov.dev API からタスクの一覧を取ってくる
// ==================================================

// APIの住所（エンドポイント）。ここに「注文書」を送るとデータが返ってくる
const API_URL = "https://api.tarkov.dev/graphql";

// --------------------------------------------------
// GraphQLのクエリ ＝ 「何が欲しいか」を書いた注文書
// --------------------------------------------------
// ・tasks(...)  … タスクの一覧をください
//     lang: ja  … 日本語で
//     limit: 5  … まずは5件だけ（確認用。慣れたら消す）
// ・{ } の中に、欲しい項目の名前を書く
// ・trader や map は、中にさらに項目を持っている「入れ子」なので { } でもう一段書く
//
// バッククォート（`）で囲むと、複数行の文字列をそのまま書ける
const query = `
{
  tasks(lang: ja, limit: 5) {
    name
    trader {
      name
    }
    map {
      name
    }
  }
}
`;

// --------------------------------------------------
// APIにクエリを送って、結果を受け取る関数
// --------------------------------------------------
// async … 「この関数の中では await を使います」という印
async function fetchTasks() {
    // fetch(住所, 設定) でインターネット越しにリクエストを送る
    // await … 返事が来るまでここで待つ（付け忘れると Promise という「予約票」が返ってくる）
    let response;
    try {
        response = await fetch(API_URL, {
            method: "POST", // データを「送る」タイプのリクエスト
            headers: {
                "Content-Type": "application/json", // 「中身はJSONです」という宣言
            },
            // JSON.stringify() … JSのオブジェクト → JSONの文字列 に変換（送るとき）
            body: JSON.stringify({ query: query }),
        });
    } catch (error) {
        console.error("APIへのリクエストでエラーが発生しました:", error);
        return [];
    }

    try {
        // response.json() … 届いたJSONの文字列 → JSのオブジェクト に変換（受け取るとき）
        // これも時間がかかる処理なので await で待つ
        const json = await response.json();

        // GraphQLは、注文書（クエリ）が間違っていると errors というキーで理由を返してくる
        if (json.errors) {
            console.error("APIからエラーが返ってきました:", json.errors);
            return [];
        }

        // 欲しいデータは data の中に入っている
        // 返ってくる形 → { data: { tasks: [ {...}, {...}, ... ] } }
        return json.data.tasks;
    }
    catch (error) {
        console.error("APIからのレスポンスの処理でエラーが発生しました:", error);
        return [];
    }
}

// --------------------------------------------------
// 実行してConsoleに表示する
// --------------------------------------------------
async function main() {
    const tasks = await fetchTasks();

    // ① まずは丸ごと表示。開発者ツールで ▶ を押して中を探検してみる
    console.log("受け取ったデータ:", tasks);

    // ② 配列(tasks)を1件ずつ取り出して表示する
    //    forEach … 配列の中身を1つずつ task に入れて { } の中を実行する
    tasks.forEach(function (task) {
        // task.name        → タスク名
        // task.trader.name → 入れ子をたどってトレーダー名
        // task.map は「どのマップでもOK」なタスクだと null（空っぽ）になるので確認してから使う
        const mapName = task.map ? task.map.name : "マップ指定なし";

        console.log(task.name + " / " + task.trader.name + " / " + mapName);
    });
}

main();