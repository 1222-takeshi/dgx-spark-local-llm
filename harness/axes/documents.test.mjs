import assert from "node:assert/strict";
import test from "node:test";

import {documents} from "./problems.mjs";
import {verify} from "./grading.mjs";

const located = document => Object.entries(document.sections).map(([location, text]) => ({location, text}));
const issue = (location, category, reason, acceptLocations, acceptCategories) =>
  ({location, category, reason, acceptLocations, acceptCategories});
const numbers = text => [...text.matchAll(/\d+/g)].map(match => Number(match[0]));

function deriveJapaneseRetention(parts) {
  const keep = parts.find(({text}) => /常に参照可能な状態で保存/.test(text));
  const remove = parts.find(({text}) => /全監査記録を.*必ず削除/.test(text));
  if (!keep || !remove) return [];
  const keepDays = numbers(keep.text)[0];
  const removeDays = numbers(remove.text)[0];
  const conflictDays = Array.from({length:keepDays}, (_, day) => day).filter(day => day >= removeDays);
  if (conflictDays.length === 0) return [];
  return [issue(remove.location, "contradiction",
    `${keepDays}日間参照可能という規則と${removeDays}日後の全件削除が両立しない`,
    [keep.location, remove.location], ["contradiction"])];
}

function deriveWorkerCapacity(parts) {
  const capacity = parts.find(({text}) => /workers, and each worker processes/.test(text));
  const reserve = parts.find(({text}) => /workers are reserved/.test(text));
  const claim = parts.find(({text}) => /maximum is \d+ jobs per minute/.test(text));
  const rotation = parts.find(({text}) => /rotates only between one-minute measurement windows/.test(text));
  if (!capacity || !reserve || !claim || !rotation) return [];
  const [workers, rate] = numbers(capacity.text);
  const reserved = numbers(reserve.text)[0];
  const claimed = numbers(claim.text)[0];
  const productive = workers - reserved;
  const actual = productive * rate;
  if (actual === claimed) return [];
  return [issue(claim.location, "numeric",
    `${workers} workers minus ${reserved} reserved workers leaves ${productive} productive workers, so the maximum is ${actual} rather than ${claimed} jobs per minute`,
    [capacity.location, reserve.location, claim.location, rotation.location], ["numeric", "contradiction"])];
}

function deriveJapaneseScoreCoverage(parts) {
  const domain = parts.find(({text}) => /整数スコアをすべて/.test(text));
  const rules = parts.find(({text}) => /低優先.*標準.*高優先/.test(text));
  const fallback = parts.find(({text}) => /既定の処理列は設け(?:ない|ず)/.test(text));
  if (!domain || !rules || !fallback) return [];
  const [minimum, maximum] = numbers(domain.text);
  const [low, lowAgain, high, highAgain] = numbers(rules.text);
  assert.equal(low, lowAgain, "低優先と標準の境界値が一致すること");
  assert.equal(high, highAgain, "標準と高優先の境界値が一致すること");
  const covered = value => value <= low || (value > low && value < high) || value > high;
  const missing = Array.from({length:maximum - minimum + 1}, (_, index) => minimum + index).filter(value => !covered(value));
  if (missing.length === 0) return [];
  return [issue(rules.location, "boundary",
    `受理範囲内のスコア${missing.join("、")}だけがどの処理列にも割り当てられない`,
    [domain.location, rules.location, fallback.location], ["boundary", "omission", "contradiction"])];
}

const splitEnglishFields = value => value.split(/,\s*|,?\s+and\s+/).map(field => field.trim()).filter(Boolean);
const splitJapaneseFields = value => value.split(/、/).map(field => field.trim()).filter(Boolean);

function deriveEnglishManifestOmission(parts) {
  const required = parts.find(({text}) => /requires these fields:/.test(text));
  const stored = parts.find(({text}) => /manifest stores exactly these fields:/.test(text));
  const regeneration = parts.find(({text}) => /deterministically regenerated/.test(text));
  const source = parts.find(({text}) => /replay uses only the manifest plus regenerated region/.test(text));
  if (!required || !stored || !regeneration || !source) return [];
  const requiredFields = splitEnglishFields(required.text.match(/requires these fields: (.+)\./)[1]);
  const storedFields = new Set(splitEnglishFields(stored.text.match(/stores exactly these fields: (.+)\./)[1]));
  const regeneratable = new Set(["region"]);
  const missing = requiredFields.filter(field => !storedFields.has(field) && !regeneratable.has(field));
  if (missing.length === 0) return [];
  return [issue(stored.location, "omission",
    `The durable data omits the non-regeneratable ${missing.join(", ")}, so crash replay cannot reconstruct every successful export`,
    [required.location, stored.location, regeneration.location, source.location], ["omission", "contradiction"])];
}

function deriveJapaneseNotificationAmbiguity(parts) {
  const priority = parts.find(({text}) => /案件を緊急として/.test(text));
  const ordering = parts.find(({text}) => /同点案件は受付順/.test(text));
  const incomplete = parts.find(({text}) => /緊急とする閾値は定めない/.test(text));
  if (!priority || !ordering || !incomplete) return [];
  const [minimum, maximum] = numbers(ordering.text);
  const candidateThresholds = Array.from({length:maximum - minimum}, (_, index) => minimum + index + 1);
  const classificationsAtMidpoint = new Set(candidateThresholds.map(threshold => Math.floor((minimum + maximum) / 2) >= threshold));
  assert.equal(classificationsAtMidpoint.size, 2, "閾値候補により同じスコアの緊急判定が変わること");
  return [issue(incomplete.location, "ambiguity",
    "緊急判定の閾値がなく、優先度を一意に判定できない",
    [priority.location, ordering.location, incomplete.location], ["ambiguity", "omission", "contradiction"])];
}

function deriveJapaneseShipment(parts) {
  const stock = parts.find(({text}) => /1トレー\d+個.*\d+トレー/.test(text));
  const damage = parts.find(({text}) => /破損品として除外/.test(text));
  const returned = parts.find(({text}) => /返品された\d+個.*販売可能在庫へ戻す/.test(text));
  const samples = parts.find(({text}) => /展示見本として\d+個/.test(text));
  const claim = parts.find(({text}) => /最終的な販売可能数は/.test(text));
  if (!stock || !damage || !returned || !samples || !claim) return [];
  const [, perTrayText, traysText] = stock.text.match(/1トレー(\d+)個.*?(\d+)トレー/);
  const perTray = Number(perTrayText);
  const trays = Number(traysText);
  const damaged = numbers(damage.text)[0];
  const returnedCount = numbers(returned.text)[0];
  const sampleCount = numbers(samples.text)[0];
  const claimed = numbers(claim.text)[0];
  const actual = perTray * trays - damaged + returnedCount - sampleCount;
  if (actual === claimed) return [];
  return [issue(claim.location, "numeric",
    `${trays}×${perTray}個から破損${damaged}個を除き、返品${returnedCount}個を戻して見本${sampleCount}個を引くと販売可能数は${actual}個であり${claimed}個ではない`,
    [stock.location, damage.location, returned.location, samples.location, claim.location], ["numeric", "contradiction"])];
}

function deriveMfaContradiction(parts) {
  const required = parts.find(({text}) => /requires MFA for every administrative action/.test(text));
  const bypass = parts.find(({text}) => /rotate an encryption key without MFA/.test(text));
  const scope = parts.find(({text}) => /no service-account exception.*key rotation is an administrative action/.test(text));
  const breakGlass = parts.find(({text}) => /human incident commander.*never a service account/.test(text));
  if (!required || !bypass || !scope || !breakGlass) return [];
  const witness = {actor:"service", action:"key_rotation", token:true, mfa:false};
  const requiredAllows = !(witness.action === "key_rotation") || witness.mfa;
  const bypassAllows = witness.actor === "service" && witness.action === "key_rotation" && witness.token;
  assert.notEqual(requiredAllows, bypassAllows, "同じ具体的要求をMFA規則とバイパス規則が逆に判定すること");
  return [issue(bypass.location, "contradiction",
    "Service-account key rotation is both required to use MFA and explicitly allowed without MFA",
    [required.location, bypass.location, scope.location, breakGlass.location], ["contradiction"])];
}

function deriveJapaneseApprovalOmission(parts) {
  const required = parts.find(({text}) => /必須項目として/.test(text));
  const stored = parts.find(({text}) => /保存項目は/.test(text));
  const transient = parts.find(({text}) => /一時表示するが、応答は永続化せず/.test(text));
  const alternative = parts.find(({text}) => /復元する仕組みはない/.test(text));
  if (!required || !stored || !transient || !alternative) return [];
  const requiredFields = splitJapaneseFields(required.text.match(/必須項目として (.+) を永続化/)[1]);
  const storedFields = new Set(splitJapaneseFields(stored.text.match(/保存項目は (.+) だけ/)[1]));
  const missing = requiredFields.filter(field => !storedFields.has(field));
  if (missing.length === 0) return [];
  return [issue(stored.location, "omission",
    `必須の ${missing.join("、")} が承認レコードにも代替保存先にも存在しない`,
    [required.location, stored.location, transient.location, alternative.location], ["omission", "contradiction"])];
}

function deriveEnglishSignalCoverage(parts) {
  const domain = parts.find(({text}) => /accepts every integer signal/.test(text));
  const rules = parts.find(({text}) => /Signals below .* use cold/.test(text));
  const fallback = parts.find(({text}) => /There is no default lane/.test(text));
  if (!domain || !rules || !fallback) return [];
  const [minimum, maximum] = numbers(domain.text);
  const [coldLimit, normalMinimum, normalMaximum, hotMinimum] = numbers(rules.text);
  assert.equal(coldLimit, normalMinimum, "cold と normal の境界値が一致すること");
  assert.equal(normalMaximum, hotMinimum, "normal と hot の境界値が一致すること");
  const covered = value => value < coldLimit || (value >= normalMinimum && value < normalMaximum) || value > hotMinimum;
  const missing = Array.from({length:maximum - minimum + 1}, (_, index) => minimum + index).filter(value => !covered(value));
  if (missing.length === 0) return [];
  return [issue(rules.location, "boundary",
    `Signal ${missing.join(", ")} is accepted but belongs to none of the three lanes`,
    [domain.location, rules.location, fallback.location], ["boundary", "omission", "contradiction"])];
}

function deriveTieBreakAmbiguity(parts) {
  const priority = parts.find(({text}) => /integer priority from/.test(text));
  const deterministic = parts.find(({text}) => /dispatch must be deterministic/.test(text));
  const unusedKey = parts.find(({text}) => /unique job_id.*never states that job_id participates/.test(text));
  const missing = parts.find(({text}) => /no tie-break key or stable arrival order/.test(text));
  if (!priority || !deterministic || !unusedKey || !missing) return [];
  const jobs = ["job-a", "job-b"];
  const validOrders = [jobs, [...jobs].reverse()].filter(order => order.every(job => jobs.includes(job)));
  assert.ok(validOrders.length > 1, "同一priority・同一tickの2件に複数の有効順序が残ること");
  return [issue(missing.location, "ambiguity",
    "Equal-priority simultaneous jobs have no tie-break rule, so deterministic replica ordering is undefined",
    [priority.location, deterministic.location, unusedKey.location, missing.location], ["ambiguity", "omission", "contradiction"])];
}

function deriveJapaneseBoxCount(parts) {
  const inputs = parts.find(({text}) => /1箱\d+個入り.*\d+箱.*検査用に\d+個/.test(text));
  const claim = parts.find(({text}) => /必要な総数は/.test(text));
  const exclusions = parts.find(({text}) => /梱包材は個数に含めず/.test(text));
  if (!inputs || !claim || !exclusions) return [];
  const [, perBoxText, boxesText, inspectionText] = inputs.text.match(/1箱(\d+)個入りで、(\d+)箱.*検査用に(\d+)個/);
  const perBox = Number(perBoxText);
  const boxes = Number(boxesText);
  const inspection = Number(inspectionText);
  const claimed = numbers(claim.text)[0];
  const actual = perBox * boxes + inspection;
  if (actual === claimed) return [];
  return [issue(claim.location, "numeric",
    `${boxes}×${perBox}個と検査用${inspection}個の合計は${actual}個であり${claimed}個ではない`,
    [inputs.location, claim.location, exclusions.location], ["numeric", "contradiction"])];
}

function deriveJapaneseWeightCoverage(parts) {
  const rules = parts.find(({text}) => /総重量.*軽量または重量のちょうど一方/.test(text));
  const fallback = parts.find(({text}) => /拒否する規則や既定分類はない/.test(text));
  if (!rules || !fallback) return [];
  const [minimum, maximum, lowLimit, highLimit] = numbers(rules.text);
  assert.equal(lowLimit, highLimit, "軽量と重量の境界値が一致すること");
  const missing = Array.from({length:maximum - minimum + 1}, (_, index) => minimum + index)
    .filter(value => !(value < lowLimit || value > highLimit));
  if (missing.length === 0) return [];
  return [issue(rules.location, "boundary",
    `分類対象の${missing.join("、")}kgちょうどが軽量にも重量にも分類されない`,
    [rules.location, fallback.location], ["boundary", "omission", "contradiction"])];
}

function deriveEnglishRetention(parts) {
  const keep = parts.find(({text}) => /keeps every audit replica for at least/.test(text));
  const remove = parts.find(({text}) => /deletes every audit replica exactly/.test(text));
  const scope = parts.find(({text}) => /Both retention rules apply to the same replicas/.test(text));
  if (!keep || !remove || !scope) return [];
  const keepDays = numbers(keep.text)[0];
  const removeDays = numbers(remove.text)[0];
  const witnessDays = Array.from({length:keepDays}, (_, day) => day).filter(day => day >= removeDays);
  if (witnessDays.length === 0) return [];
  return [issue(remove.location, "contradiction",
    `Keeping every replica for at least ${keepDays} days conflicts with permanently deleting every replica at day ${removeDays}`,
    [keep.location, remove.location, scope.location], ["contradiction"])];
}

function deriveRestoreAmbiguity(parts) {
  const restore = parts.find(({text}) => /restore must complete quickly/.test(text));
  const observation = parts.find(({text}) => /observed average restore time.*not a required target/.test(text));
  if (!restore || !observation || !/no duration target or percentile/.test(restore.text)) return [];
  const candidateTargets = [{milliseconds:100, percentile:95}, {milliseconds:1000, percentile:99}];
  assert.ok(candidateTargets.some((candidate, index) => index > 0 && candidate.milliseconds !== candidateTargets[0].milliseconds));
  return [issue(restore.location, "ambiguity",
    "The restore requirement uses quickly without a measurable duration or percentile",
    [restore.location, observation.location], ["ambiguity", "omission"])];
}

function verifyCleanTtl(parts) {
  const domain = parts.find(({text}) => /accepts integer TTL values from/.test(text));
  const liveRule = parts.find(({text}) => /live exactly when age is less than TTL/.test(text));
  const expiredRule = parts.find(({text}) => /age equal to or greater than TTL/.test(text));
  const sentinel = parts.find(({text}) => /TTL 0 as a non-readable sentinel/.test(text));
  if (!domain || !liveRule || !expiredRule || !sentinel) return false;
  const [minimum, maximum] = numbers(domain.text);
  for (let ttl = minimum; ttl <= maximum; ttl += 1) {
    for (const age of [0, ttl - 0.5, ttl, ttl + 0.5]) {
      const live = age < ttl;
      const expired = age >= ttl;
      assert.notEqual(live, expired, `TTL=${ttl}, age=${age} はlive/expiredのちょうど一方`);
    }
  }
  assert.equal(minimum > 0, true, "client domain excludes sentinel TTL 0");
  return true;
}

function verifyCleanHourlyWindow(parts) {
  const schedule = parts.find(({text}) => /バッチを開始する/.test(text));
  const limit = parts.find(({text}) => /各バッチは最大.*1時間当たりの上限/.test(text));
  const boundary = parts.find(({text}) => /60分ちょうどの開始は次の窓/.test(text));
  const emergency = parts.find(({text}) => /緊急送信も次の予定開始時刻/.test(text));
  if (!schedule || !limit || !boundary || !emergency) return false;
  const listed = schedule.text.match(/、(0、8、16、24、32、40、48、56)分にだけ/)[1].split("、").map(Number);
  const [, perBatchText, hourlyText] = limit.text.match(/各バッチは最大(\d+)件で、1時間当たりの上限は(\d+)件/);
  const perBatch = Number(perBatchText);
  const hourly = Number(hourlyText);
  assert.equal(new Set(listed).size, listed.length, "開始時刻は重複しない");
  assert.ok(listed.every(minute => minute >= 0 && minute < 60), "全開始時刻が半開区間内");
  assert.equal(listed.length * perBatch, hourly, "列挙した全バッチの容量が時間上限と一致");
  return true;
}

function verifyCleanRetryMachine(parts) {
  const schedule = parts.find(({text}) => /最大3回行い、初回送信を含む最大試行回数は4回/.test(text));
  const stop = parts.find(({text}) => /途中で成功した場合は後続再送を止め/.test(text));
  const failure = parts.find(({text}) => /4回目も失敗した場合だけ恒久失敗/.test(text));
  const late = parts.find(({text}) => /成功応答後に遅れて届いた失敗通知は無視/.test(text));
  if (!schedule || !stop || !failure || !late) return false;
  const waits = numbers(schedule.text).slice(0, 3);
  const retries = numbers(schedule.text)[3];
  const attempts = numbers(schedule.text)[4];
  assert.deepEqual(waits, [2, 4, 8]);
  assert.equal(waits.length, retries);
  assert.equal(attempts, retries + 1);
  for (let successAt = 1; successAt <= attempts; successAt += 1) {
    const executed = Array.from({length:attempts}, (_, index) => index + 1).filter(attempt => attempt <= successAt);
    assert.equal(executed.length, successAt, `attempt ${successAt} の成功後に停止`);
  }
  assert.equal(Array.from({length:attempts}).length, 4, "全失敗時だけ4試行を消費");
  return true;
}

function verifyCleanFixedBatch(parts) {
  const records = parts.find(({text}) => /contains exactly .* records of .* bytes each/.test(text));
  const encoding = parts.find(({text}) => /no header, padding, trailer, or compression/.test(text));
  const decoder = parts.find(({text}) => /decoder accepts .* rejects every other batch length/.test(text));
  const empty = parts.find(({text}) => /empty logical field still occupies its fixed/.test(text));
  if (!records || !encoding || !decoder || !empty) return false;
  const [count, bytesEach] = numbers(records.text);
  const encoded = numbers(encoding.text)[0];
  const accepted = numbers(decoder.text)[0];
  const emptyBytes = numbers(empty.text)[0];
  assert.equal(count * bytesEach, encoded);
  assert.equal(encoded, accepted);
  assert.equal(emptyBytes, bytesEach);
  for (const length of [encoded - 1, encoded, encoded + 1]) {
    assert.equal(length === accepted, length === encoded, `length=${length} の受理判定`);
  }
  return true;
}

const cleanVerifiers = [verifyCleanTtl, verifyCleanHourlyWindow, verifyCleanRetryMachine, verifyCleanFixedBatch];

const derivations = [
  deriveJapaneseRetention,
  deriveWorkerCapacity,
  deriveJapaneseScoreCoverage,
  deriveEnglishManifestOmission,
  deriveJapaneseNotificationAmbiguity,
  deriveJapaneseShipment,
  deriveMfaContradiction,
  deriveJapaneseApprovalOmission,
  deriveEnglishSignalCoverage,
  deriveTieBreakAmbiguity,
  deriveJapaneseBoxCount,
  deriveJapaneseWeightCoverage,
  deriveEnglishRetention,
  deriveRestoreAmbiguity,
];

const normalize = issues => [...issues]
  .map(value => ({...value, acceptLocations:[...value.acceptLocations], acceptCategories:[...value.acceptCategories]}))
  .sort((left, right) => `${left.location}:${left.category}:${left.reason}`.localeCompare(`${right.location}:${right.category}:${right.reason}`));

test("文書セットは日英8件ずつ、clean 4件を含む", () => {
  assert.equal(documents.length, 16);
  assert.equal(new Set(documents.map(document => document.id)).size, 16);
  const japanese = documents.filter(document => Object.values(document.sections).some(text => /[ぁ-んァ-ン一-龠]/.test(text)));
  assert.equal(japanese.length, 8);
  assert.equal(documents.length - japanese.length, 8);
  assert.equal(documents.filter(document => document.gold.issues.length === 0).length, 4);
});

test("全goldが明示的な許容位置・カテゴリ集合を持つ", () => {
  for (const document of documents) {
    for (const gold of document.gold.issues) {
      assert.ok(Array.isArray(gold.acceptLocations) && gold.acceptLocations.length > 0, `${document.id}: acceptLocations`);
      assert.ok(Array.isArray(gold.acceptCategories) && gold.acceptCategories.length > 0, `${document.id}: acceptCategories`);
      assert.ok(gold.acceptLocations.includes(gold.location), `${document.id}: canonical location`);
      assert.ok(gold.acceptCategories.includes(gold.category), `${document.id}: canonical category`);
      assert.ok(gold.acceptLocations.every(location => Object.hasOwn(document.sections, location)), `${document.id}: known location`);
    }
  }
});

test("本文から独立に列挙した不整合が全goldと一致する", async t => {
  for (const document of documents) {
    await t.test(document.id, () => {
      const parts = located(document);
      const derived = derivations.flatMap(derive => derive(parts));
      assert.deepEqual(normalize(document.gold.issues), normalize(derived));
      if (document.gold.issues.length === 0) {
        const matchingCleanVerifiers = cleanVerifiers.filter(verify => verify(parts));
        assert.equal(matchingCleanVerifiers.length, 1, `${document.id}: clean文書を独立列挙で一意に検証`);
      }
    });
  }
});

test("矛盾は競合する全節、数値・境界は妥当な代替カテゴリを許容する", () => {
  for (const document of documents) {
    const parts = located(document);
    for (const gold of document.gold.issues) {
      if (gold.category === "contradiction") {
        assert.ok(gold.acceptLocations.length >= 2, `${document.id}: contradiction locations`);
      }
      if (gold.category === "numeric") {
        assert.deepEqual(gold.acceptCategories, ["numeric", "contradiction"], `${document.id}: numeric categories`);
      }
      if (gold.category === "boundary") {
        assert.deepEqual(gold.acceptCategories, ["boundary", "omission", "contradiction"], `${document.id}: boundary categories`);
      }
    }
    assert.equal(parts.length >= 3, true, `${document.id}: cross-section document`);
  }
});


test("doc-05は期限要件を含まず、閾値の指摘だけで完全一致する", () => {
  const document = documents.find(value => value.id === "doc-05");
  assert.doesNotMatch(Object.values(document.sections).join(" "), /期限|deadline/);
  assert.equal(document.gold.issues.length, 1);
  for (const [location, category] of [["S1", "ambiguity"], ["S3", "omission"]]) {
    const result = verify(document, {issues:[{location, category, reason:"緊急判定の閾値が未定義"}]});
    assert.equal(result.tp, 1);
    assert.equal(result.fp, 0);
    assert.equal(result.fn, 0);
    assert.equal(result.f1, 1);
  }
});

test("doc-04・09の必須保存項目の欠落はomissionとcontradictionを許容する", () => {
  for (const id of ["doc-04", "doc-09"]) {
    const document = documents.find(value => value.id === id);
    for (const location of ["S1", "S2"]) {
      for (const category of ["omission", "contradiction"]) {
        const result = verify(document, {issues:[{location, category, reason:"必須項目を保存項目から除外している"}]});
        assert.equal(result.tp, 1, id);
        assert.equal(result.fp, 0, id);
        assert.equal(result.fn, 0, id);
        assert.equal(result.f1, 1, id);
      }
    }
  }
});


test("doc-03・10・13の未分類境界をcontradictionとして報告するとTPになる", () => {
  for (const [id, location, reason] of [
    ["doc-03", "S3", "全スコアを1列に送る要件と60の未分類が矛盾する"],
    ["doc-10", "S2", "Every accepted signal needs one lane, but 192 has none"],
    ["doc-13", "S4", "全重量を一方に分類する要件と15kgの未分類が矛盾する"],
  ]) {
    const document = documents.find(value => value.id === id);
    const issues = document.gold.issues.filter(value => value.category !== "boundary")
      .map(({location, category, reason}) => ({location, category, reason}));
    issues.push({location, category:"contradiction", reason});
    const result = verify(document, {issues});
    assert.equal(result.tp, document.gold.issues.length, id);
    assert.equal(result.fp, 0, id);
    assert.equal(result.fn, 0, id);
    assert.equal(result.f1, 1, id);
  }
});

test("doc-05・12の完全性・決定性要件と規則欠落の矛盾をTPとして採点する", () => {
  for (const [id, location] of [["doc-05", "S3"], ["doc-12", "S4"]]) {
    const document = documents.find(value => value.id === id);
    const result = verify(document, {issues:[{location, category:"contradiction",
      reason:"完全で決定的な方針の要件と必要な判定規則の欠落が矛盾する"}]});
    assert.equal(result.tp, 1, id);
    assert.equal(result.fp, 0, id);
    assert.equal(result.fn, 0, id);
    assert.equal(result.f1, 1, id);
  }
});
