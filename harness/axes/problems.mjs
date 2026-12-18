// この評価専用に作成した架空の問題。外部データは使用しない。
export const VERSION = "1.1.3";
export const CATEGORIES = ["contradiction", "omission", "boundary", "numeric", "ambiguity"];
const math = (id, task, gold) => ({id:`math-${id}`, axis:"reasoning_math", task,
  schema:Object.fromEntries(Object.entries(gold).map(([k,v])=>[k,Array.isArray(v)?"string[]":typeof v])), gold});
export const reasoning = [
 math("01", "A,B,C,D,E,F,Gを一列に並べる。AはCの直前、DはAより後、EはDより後、BはFより前、GはBより後。辞書順で最初の有効なorderを文字列配列で返す。", {"order": ["A", "C", "B", "D", "E", "F", "G"]}),
 math("02", "整数x,y,zは1以上15以下。x<y<z、x+y+z=20、z=2x+3。条件を満たす組のうち辞書順で最後のx,y,zを返す。", {"x": 4, "y": 5, "z": 11}),
 math("03", "容量18の車で重さ9,8,7,6,5,4,3の荷物を分割せず運ぶ。最小往路数tripsと積載loadsを返す。復路は空。各往路内は数値昇順、往路同士は数値列の辞書順（接頭辞なら短い列を先）で整列する。最小往路数の解の中でこの整列済み列リストが辞書順最小の解を選ぶ。loadsの各要素は重さをカンマ区切りにした文字列。", {"trips": 3, "loads": ["3,4", "5,6,7", "8,9"]}),
 math("04", "タンクに最初1.30Lある。毎分180mLで7分30秒注ぎ、次に毎分50mLで4分排出する。その時点の液体の20%を廃棄した後、160mLを検査用に取り分ける。残りを330mL瓶へ詰める。満杯bottlesと瓶に入らないmlを返す。蒸発や容器損失なし。", {"bottles": 5, "ml": 150}),
 math("05", "単一機械で非割込み処理する。時刻0分開始、全工程の表記は ID:解禁時刻/所要分/優先値/前提工程。A:0/8/3/なし、B:0/5/1/なし、C:2/7/2/A、D:4/4/1/B、E:0/6/2/AとD、F:3/3/1/CとE。機械が空いたら解禁済みかつ前提完了の中で優先値が小さいもの、同値ならID順で即開始。候補なしなら次の解禁まで待つ。order、A〜F順の開始時刻start（文字列配列）、全完了minuteを返す。", {"order": ["B", "D", "A", "C", "E", "F"], "start": ["9", "0", "17", "5", "24", "30"], "minute": 33}),
 math("06", "装置A費用23/能力11/電力3、B費用31/能力16/電力5、C費用44/能力25/電力7。各台数a,b,cは非負整数で上限5,4,3。費用190以下、電力29以下、総台数7以下、a+b>=2。能力を最大化し、同値なら費用最小、さらに同値なら(a,b,c)辞書順最小。capacity,a,b,c,costを返す。", {"capacity": 102, "a": 1, "b": 1, "c": 3, "cost": 186}),
 math("07", "整数n=1..720で、4,6,9のうちちょうど2つで割り切れ、かつ十進各桁和が偶数なら、nは12の倍数または末尾8である、という命題の反例を探す。反例の最小minN、最大maxN、個数count、合計sumを返す。", {"minN": 486, "maxN": 666, "count": 3, "sum": 1746}),
 math("08", "単価1280円を7個。最初2個を15%引き、残り5個を10%引き。割引後小計が7500円以上なら300円クーポンを引く。その後の額に8%税（税額を円未満切捨て）。送料350円はクーポン後税前額が8000円以上なら無料。最後に120円分ポイントを引く。ポイントは税や送料判定に影響しない。totalを返す。", {"total": 8476}),
 math("09", "時計は実時刻18:40に一致。以後、最初の実時間150分は50実分につき53表示分進む。次の225実分は60実分につき59表示分進む。その後7実分停止し、さらに75実分は正常に進む。最後のdisplayを24時間HH:MM（分未満切捨て）、表示日が開始日から何日進んだかdayOffsetを返す。", {"display": "02:15", "dayOffset": 1}),
 math("10", "A〜Gを7日間に1人ずつ割り当てる。Aは初日と最終日以外、BはAより後、CはFの直前、DはBより前、EはGのちょうど2日後、Fは3日目以降。曜日順のorderを辞書順最初の有効解で返す。", {"order": ["D", "A", "C", "F", "G", "B", "E"]}),
 math("11", "プロジェクトA〜Gの(費用,時間,価値)はA(7,4,13),B(8,5,16),C(11,7,22),D(5,3,10),E(13,6,24),F(6,4,12),G(9,5,18)。各0/1採択。費用35以下、時間20以下。B採択ならA必須。DとFは同時不可。G採択時はCとEのちょうど一方を採択。価値最大、同値なら採択数最小、さらに同値ならID昇順配列の辞書順最小。selected,value,cost,hoursを返す。", {"selected": ["A", "E", "F", "G"], "value": 67, "cost": 35, "hours": 19}),
 math("12", "6進数254を十進数化し、11を引いて4倍し、7で割った商quotientと余りremainderを返す。", {"quotient": 54, "remainder": 2}),
 math("13", "直線道路は順に0.84km、1.26km、0.63kmの3区間。両端と区間境界にも標識必須。全道路で共通の整数m間隔とし、各区間での間隔上限は順に120m,90m,140m。境界の標識は共用。最小signsとそのときのinterval_mを返す。", {"signs": 40, "interval_m": 70}),
 math("14", "容量150Lのタンクに最初30L。毎秒0.3L流入し毎分6L流出して9分、続いて毎秒0.4L流入し毎分6L流出して4分。満杯時の超過分は即廃棄。その後流入だけ止め同じ流出で7分、最後に12Lを使用。litersと超過廃棄量spilled_litersを返す。", {"liters": 96, "spilled_liters": 60}),
 math("15", "91枚をA〜Fへ非負整数で配る。A=B+5、C=2B、D=C-3、E=A+C、F=D-E+20。a,b,c,d,e,fを返す。", {"a": 14, "b": 9, "c": 18, "d": 15, "e": 32, "f": 3}),
 math("16", "1..999の整数で、2,5,7のうちちょうど1つで割り切れ、十進各桁和が3の倍数で、完全平方数でも11の倍数でもないもののcountとsumを返す。", {"count": 140, "sum": 71316}),
 math("17", "A〜Fを同一機械2台で非割込み処理。各工程は1台を占有。所要分はA3,B5,C4,D2,E6,F3。前提はCがA後、DがA後、EがBとCの両方後、FがDとEの両方後。他の前提なし。時刻0以降整数分に開始。全完了時刻を最小化、同値ならA〜F順開始時刻ベクトルが辞書順最小。minuteとstart（文字列配列）を返す。", {"minute": 16, "start": ["0", "0", "3", "5", "7", "13"]}),
 math("18", "18%溶液0.5kgに水250mL（水の密度1g/mL）を加え混合。0.3kg取り出し、12%溶液0.2kgを加える。最後に水だけ150g蒸発。最終solute_g、mass_g、質量濃度を百分率の100倍の整数concentration_bp（例1%=100）で返す。", {"solute_g": 78, "mass_g": 500, "concentration_bp": 1560}),
 math("19", "符号なし12ビットカウンタ初期値4080。+1を25回、次に-1を33回、次に+7を600回。各操作で0..4095の外へ出るたび4096を加減して戻す。最終valueと上下両方向の境界通過総数wrapsを返す。", {"value": 80, "wraps": 4}),
 math("20", "会議室予約A[0,30),B[15,40),C[30,45),D[35,60),E[40,55),F[50,70),G[60,80)。各会議終了後5分は同じ室を清掃で占有し、清掃終了時刻ちょうどから利用可。開始時刻順（同値ならID順）に割り当て、その時点の最小番号の空室を使い、なければ次の新番号を使う。必要roomsとA〜G順のallocation（番号を文字列配列）を返す。", {"rooms": 4, "allocation": ["1", "2", "3", "1", "4", "2", "3"]}),
 math("21", "長方形の外周1.86mで縦は横より17cm長い。内側の全辺沿い4cm幅の枠を除く。内面積を一辺5cmのタイルで覆う見積りは、面積/1枚面積を切上げ、その枚数の10%増しを再度切上げ、最後に8枚入り箱単位で切上げ購入する。切断損失はその10%に含む。width_cm,inner_area_cm2,packs,spare（購入枚数と10%増し必要枚数の差）を返す。", {"width_cm": 38, "inner_area_cm2": 1410, "packs": 8, "spare": 1}),
 math("22", "1..1200の整数nについて、n^2が12の倍数かつnを5で割った余りが1または4なら、nは8または7の倍数、という命題の反例の最小minN、最大maxN、個数countを返す。", {"minN": 6, "maxN": 1194, "count": 51}),
 math("23", "初期入力60個。1バッチは入力11個を消費し製品4個を作る。バッチ間だけ入力7個を補充し、さらに直前のバッチ番号が3の倍数なら2個追加補充できる。最終バッチ後は一切補充しない。入力不足前までの最大バッチ数を行い、製品を6個入り箱へ詰める。batches,boxes,loose（箱に入らない製品数）,unused（未使用入力）を返す。", {"batches": 15, "boxes": 10, "loose": 0, "unused": 1}),
 math("24", "7桁コードは1〜7を1回ずつ使う。1は2より前、5は1の直後、3は4の直前、6は2より後、7は両端以外、先頭3桁の和は偶数。有効なcodeの辞書順最後を返す。", {"code": "3471526"}),
];
const issue = (location, category, reason, acceptLocations=[location], acceptCategories=[category]) => ({location,category,reason,acceptLocations,acceptCategories});
const doc = (id, sections, issues) => ({id:`doc-${id}`,axis:"doc_review",sections,gold:{issues}});
export const documents = [
 doc("01",{
  S1:"架空の監査記録は作成後30日間、常に参照可能な状態で保存する。",
  S2:"全監査記録を作成から7日後に必ず削除する。",
  S3:"削除後の復元機構や別保管先はない。"
 },[issue("S2","contradiction","30日間参照可能という規則と7日後の全件削除が両立しない",["S1","S2"],["contradiction"])]),
 doc("02",{
  S1:"Fictional Luma has 6 workers, and each worker processes 8 jobs per minute.",
  S2:"Exactly 2 of the workers are reserved for audits and process no jobs during normal operation.",
  S3:"The normal-operation maximum is 40 jobs per minute; no batching or partial audit work occurs.",
  S4:"Audit duty rotates only between one-minute measurement windows, so the reserved workers never contribute within a measured window.",
  S5:"Retries and rework are reported separately and are not included in throughput."
 },[issue("S3","numeric","6 workers minus 2 reserved workers leaves 4 productive workers, so the maximum is 32 rather than 40 jobs per minute",["S1","S2","S3","S4"],["numeric","contradiction"])]),
 doc("03",{
  S1:"架空の受付は0以上100以下の整数スコアをすべて、ちょうど1つの処理列へ送る。",
  S2:"廃止済みの旧規則では60ちょうどを標準へ送っていたが、旧規則は適用しない。",
  S3:"現行規則は40以下を低優先、40超60未満を標準、60超を高優先へ送る。",
  S4:"受付拒否や既定の処理列は設けず、旧規則へのフォールバックもしない。"
 },[issue("S3","boundary","受理範囲内のスコア60だけがどの処理列にも割り当てられない",["S1","S3","S4"],["boundary","omission","contradiction"])]),
 doc("04",{
  S1:"Every successful fictional Vela export requires these fields: tenant_id, object_id, checksum, replay_token, region.",
  S2:"The durable manifest stores exactly these fields: tenant_id, object_id, checksum.",
  S3:"Region is deterministically regenerated from tenant_id, but replay_token is a random value issued once at export time.",
  S4:"After a crash, replay uses only the manifest plus regenerated region; there is no secondary token store."
 },[issue("S2","omission","The durable data omits the non-regeneratable replay_token, so crash replay cannot reconstruct every successful export",["S1","S2","S3","S4"],["omission","contradiction"])]),
 doc("05",{
  S1:"架空の通知では、リスクスコアが高い案件を緊急として通常案件より先に処理する。",
  S2:"リスクスコアは0から100で、同点案件は受付順に処理する。",
  S3:"これは完全な優先度方針だが、緊急とする閾値は定めない。",
  S4:"送信失敗時の再試行間隔は別に定義済みだが、初回処理の緊急判定には影響しない。"
 },[issue("S3","ambiguity","緊急判定の閾値がなく、優先度を一意に判定できない",["S1","S2","S3"],["ambiguity","omission","contradiction"])]),
 doc("06",{
  S1:"Fictional Neri accepts integer TTL values from 1 through 60 seconds inclusive; all other values are rejected.",
  S2:"Age is elapsed monotonic time since insertion. An entry is live exactly when age is less than TTL.",
  S3:"At age equal to or greater than TTL, the entry is expired and is never returned.",
  S4:"Internal housekeeping uses TTL 0 as a non-readable sentinel, but clients cannot submit it and sentinel entries are never returned."
 },[]),
 doc("07",{
  S1:"架空の出荷では、1トレー14個の商品を9トレー用意する。",
  S2:"検品で8個を破損品として除外し、補充や端数の切上げはしない。",
  S3:"前日に返品された6個は再検品に合格し、販売可能在庫へ戻す。",
  S4:"その後、展示見本として4個を販売可能在庫から取り置く。",
  S5:"最終的な販売可能数は122個である。"
 },[issue("S5","numeric","9×14個から破損8個を除き、返品6個を戻して見本4個を引くと販売可能数は120個であり122個ではない",["S1","S2","S3","S4","S5"],["numeric","contradiction"])]),
 doc("08",{
  S1:"Fictional Sora requires MFA for every administrative action, including actions initiated by service accounts.",
  S2:"A service account may rotate an encryption key without MFA when its signed workload token is valid.",
  S3:"The MFA rule has no service-account exception, and key rotation is an administrative action.",
  S4:"A separate break-glass exception permits a human incident commander to bypass MFA, but never a service account."
 },[issue("S2","contradiction","Service-account key rotation is both required to use MFA and explicitly allowed without MFA",["S1","S2","S3","S4"],["contradiction"])]),
 doc("09",{
  S1:"架空の申請を承認済みにするには、必須項目として request_id、approver_id、approved_at、decision を永続化する。",
  S2:"承認レコードの保存項目は request_id、approver_id、decision だけである。",
  S3:"承認APIの応答には approved_at を一時表示するが、応答は永続化せず再取得もできない。",
  S4:"承認時刻を別レコードや監査ログから復元する仕組みはない。"
 },[issue("S2","omission","必須の approved_at が承認レコードにも代替保存先にも存在しない",["S1","S2","S3","S4"],["omission","contradiction"])]),
 doc("10",{
  S1:"Fictional Pavo accepts every integer signal from 0 through 255 and assigns each accepted signal to exactly one lane.",
  S2:"Signals below 64 use cold, signals from 64 inclusive to 192 exclusive use normal, and signals above 192 use hot.",
  S3:"A retired draft assigned signal 192 to normal, but retired drafts are not executable.",
  S4:"There is no default lane, no draft fallback, and accepted signals are never rejected."
 },[issue("S2","boundary","Signal 192 is accepted but belongs to none of the three lanes",["S1","S2","S4"],["boundary","omission","contradiction"])]),
 doc("11",{
  S1:"架空の送信器は1時間の窓を0分から60分未満として扱い、0、8、16、24、32、40、48、56分にだけバッチを開始する。",
  S2:"各バッチは最大15件で、1時間当たりの上限は120件である。",
  S3:"60分ちょうどの開始は次の窓に属し、未使用枠の繰越しはない。",
  S4:"緊急送信も次の予定開始時刻を使い、追加バッチや上限超過を許可しない。"
 },[]),
 doc("12",{
  S1:"Fictional Tilo assigns each job an integer priority from 0 through 9; a larger number is dispatched first.",
  S2:"Jobs with equal priority may arrive in the same clock tick, and dispatch must be deterministic across replicas.",
  S3:"Every job has a unique job_id, but the ordering policy never states that job_id participates in ordering.",
  S4:"This is the complete ordering policy, and it specifies no tie-break key or stable arrival order."
 },[issue("S4","ambiguity","Equal-priority simultaneous jobs have no tie-break rule, so deterministic replica ordering is undefined",["S1","S2","S3","S4"],["ambiguity","omission","contradiction"])]),
 doc("13",{
  S1:"架空の保管箱は1箱12個入りで、5箱を満杯にし、さらに検査用に3個を別途確保する。",
  S2:"この作業に必要な総数は72個である。",
  S3:"梱包材は個数に含めず、予備品や破損品もない。",
  S4:"総重量0kg以上30kg以下を軽量または重量のちょうど一方に分類し、15kg未満を軽量、15kg超を重量とする。",
  S5:"15kgちょうどを拒否する規則や既定分類はない。"
 },[
  issue("S2","numeric","5×12個と検査用3個の合計は63個であり72個ではない",["S1","S2","S3"],["numeric","contradiction"]),
  issue("S4","boundary","分類対象の15kgちょうどが軽量にも重量にも分類されない",["S4","S5"],["boundary","omission","contradiction"])
 ]),
 doc("14",{
  S1:"Fictional Orin keeps every audit replica for at least 365 days after creation.",
  S2:"A global purge permanently deletes every audit replica exactly 90 days after creation.",
  S3:"Both retention rules apply to the same replicas, with no archive or exception.",
  S4:"A successful restore must complete quickly; no duration target or percentile is specified.",
  S5:"The dashboard reports observed average restore time, but an observation is not a required target."
 },[
  issue("S2","contradiction","Keeping every replica for at least 365 days conflicts with permanently deleting every replica at day 90",["S1","S2","S3"],["contradiction"]),
  issue("S4","ambiguity","The restore requirement uses quickly without a measurable duration or percentile",["S4","S5"],["ambiguity","omission"])
 ]),
 doc("15",{
  S1:"架空の再送は初回失敗後に2秒、4秒、8秒待って最大3回行い、初回送信を含む最大試行回数は4回とする。",
  S2:"途中で成功した場合は後続再送を止め、全試行で同じ冪等キーを使う。",
  S3:"4回目も失敗した場合だけ恒久失敗として記録する。",
  S4:"成功応答後に遅れて届いた失敗通知は無視し、新しい再送を開始しない。"
 },[]),
 doc("16",{
  S1:"Each fictional Eno batch contains exactly 4 records of 128 bytes each.",
  S2:"The batch format has no header, padding, trailer, or compression, so its encoded size is exactly 512 bytes.",
  S3:"A decoder accepts 512 bytes and rejects every other batch length before reading records.",
  S4:"An empty logical field still occupies its fixed 128-byte record; it is not omitted from the encoding."
 },[]),
];
export const suites={reasoning_math:reasoning,doc_review:documents};
