// ==================================================
// tarkov.dev の JSON API からタスクの一覧を取ってくる
// （GraphQL版のAPIが止まっているので、tarkov.dev本体も使っているJSON版に切り替え）
// ==================================================

// 通常版（PvPの通常モード）のデータの住所。PvE版なら "regular" を "pve" にする
const BASE_URL = "https://json.tarkov.dev/regular";

let selectedTrader = "Prapor"; // 選択中のトレーダー名（初期値はPrapor）
let selectedMap = "customs"; // 選択中のマップキー（初期値はCustoms）
let allTasks = []; // 取得したタスクの一覧を入れておく配列（初期値は空）

// --------------------------------------------------
// JSON版APIの特徴（GraphQL版との違い）
// --------------------------------------------------
// ・fetch(URL) だけでOK。POST も headers も body もいらない
// ・項目は選べない。決まった形のデータが丸ごと返ってくる
// ・タスク名やトレーダー名は、本物の名前ではなく「辞書の見出し」が入っている
//     例）task.name → "657315ddab5a49b71f098853 name"
//   本物の名前は、別の「辞書ファイル」（tasks_ja など）でこの見出しを引くと分かる
// ・トレーダーやマップは名前ではなく ID で入っている
//     例）task.trader → "54cb50c76803fa8b248b4571"
//   ID からトレーダーを探すには traders のデータを引く

// --------------------------------------------------
// URLからJSONを取ってきて、JSのオブジェクトにして返す関数
// （同じ処理を6回やるので、関数にまとめておく）
// --------------------------------------------------
async function fetchJson(url) {
    const response = await fetch(url);

    // response.ok … 通信は成功したが、サーバーが「エラーです」と返してきた場合は false
    if (!response.ok) {
        // throw … ここでわざとエラーを起こす。呼び出し元の catch に飛ぶ
        throw new Error(url + " の取得に失敗しました（ステータス " + response.status + "）");
    }

    return await response.json();
}

// --------------------------------------------------
// 辞書で見出しを引いて、本物の名前を返す関数
// --------------------------------------------------
// 辞書は { "見出し": "本物の名前", ... } という形のオブジェクト
// dictionary[key] … 変数に入っているキーで取り出すときは [ ] を使う
function translate(dictionary, key) {
    // 辞書に載っていなければ、見出しをそのまま返す（undefined で表示が壊れないように）
    return dictionary[key] || key;
}

// --------------------------------------------------
// 必要なデータをまとめて取ってきて、扱いやすい形にして返す関数
// --------------------------------------------------
async function fetchTasks() {
    // let … try の外で先に宣言しておくと、try の { } の外からも使える
    let tasksJson, tasksDict, tradersJson, tradersDict, mapsJson, mapsDict;

    try {
        // Promise.all([...]) … 中の fetchJson を「同時に」始めて、全部終わるまで待つ
        // 1つずつ await するより速い。結果は書いた順番の配列で返ってくるので、
        // [a, b, c] = ... の形で、順番どおりに変数へ入れる
        [tasksJson, tasksDict, tradersJson, tradersDict, mapsJson, mapsDict] = await Promise.all([
            fetchJson(BASE_URL + "/tasks"),      // タスク本体
            fetchJson(BASE_URL + "/tasks_ja"),   // タスクの辞書（日本語）
            fetchJson(BASE_URL + "/traders"),    // トレーダー本体
            fetchJson(BASE_URL + "/traders_ja"), // トレーダーの辞書
            fetchJson(BASE_URL + "/maps"),       // マップ本体（脱出地点・スポーンもここ）
            fetchJson(BASE_URL + "/maps_ja"),    // マップの辞書
        ]);
    } catch (error) {
        console.error("APIからデータを取得できませんでした:", error);
        return [];
    }

    // 返ってくるJSONの形（どれも data の中に本体が入っている）
    //   tasks   → { data: { tasks: { "タスクID": {...}, ... } } }
    //   traders → { data: { "トレーダーID": {...}, ... } }
    //   maps    → { data: { maps: { "マップID": {...}, ... } } }
    //   〇〇_ja → { data: { "見出し": "本物の名前", ... } }
    const tasks = tasksJson.data.tasks;
    const traders = tradersJson.data;
    const maps = mapsJson.data.maps;

    // tasks は配列ではなく「IDをキーにしたオブジェクト」なので、
    // Object.values() で中身だけを取り出して配列にする（配列にすると forEach や map が使える）
    const taskList = Object.values(tasks);

    // map … 配列の1つ1つを作り変えて、新しい配列を作る
    // ここで「見出し」や「ID」を、本物の名前に置き換えた自分用の形に変換する
    return taskList.map(function (task) {
        const trader = traders[task.trader]; // ID でトレーダーを探す
        const map = task.map ? maps[task.map] : null; // マップ指定がないタスクは null

        return {
            taskName: translate(tasksDict.data, task.name),
            trader: translate(tradersDict.data, trader.name),
            map: map ? translate(mapsDict.data, map.name) : null,
            mapKey: map ? map.normalizedName : null, // SVGファイルを選ぶとき用（例: "customs"）
            traderKey: trader.normalizedName, // SVGファイルを選ぶとき用（例: "prapor"）
        };
    });
}
// --------------------------------------------------
// タスク一覧を表示する関数
// --------------------------------------------------
function renderTaskList() {
    const taskListContainer = document.getElementById("task-list");
    taskListContainer.innerHTML = ""; // 既存のタスクをクリア

    console.log("Selected Trader:", selectedTrader);
    console.log("Selected Map:", selectedMap);
    const filteredTasks = allTasks.filter(function (task) {
        return task.traderKey === selectedTrader && task.mapKey === selectedMap;
    });

    filteredTasks.forEach(function (task) {
        const taskItem = document.createElement("div");
        taskItem.className = "task-item";
        taskItem.textContent = task.taskName;
        taskListContainer.appendChild(taskItem);
    });
}
// --------------------------------------------------
//各種selectで選んだトレーダーやマップを反映するためのイベントリスナーを設定する関数
//--------------------------------------------------
function setupEvents() {
    const traderTabs = document.getElementById("trader-select");
    const mapTabs = document.getElementById("map-select");
    traderTabs.value = selectedTrader;
    mapTabs.value = selectedMap;
    traderTabs.addEventListener("change", function () {
        selectedTrader = traderTabs.value;
        renderTaskList();
    });
    mapTabs.addEventListener("change", function () {
        selectedMap = mapTabs.value;
        renderTaskList();
    });
}

// --------------------------------------------------
// 実行してConsoleに表示する
// --------------------------------------------------
async function main() {
    allTasks = await fetchTasks();
    setupEvents(); // イベントリスナーを設定する関数を呼び出す
    renderTaskList(); // タスク一覧を表示する関数を呼び出す
}

main();
