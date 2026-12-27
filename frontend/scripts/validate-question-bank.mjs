#!/usr/bin/env node
/**
 * 題庫匯總校正驗證（Task C：detailedSteps 去重、conceptId 對齊、抽題互斥）
 *
 * 用法（frontend/ 下）：node scripts/validate-question-bank.mjs
 * 以 esbuild（vite 的相依，npm install 後存在）打包 curriculum-data 與
 * useQuizSession 的純函式後在 Node 執行檢查；任一斷言失敗 exit 1。
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const frontendDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const esbuildBin = join(frontendDir, 'node_modules', '.bin', 'esbuild');
if (!existsSync(esbuildBin)) {
  console.error('找不到 esbuild，請先在 frontend/ 執行 npm install');
  process.exit(1);
}

const workDir = mkdtempSync(join(tmpdir(), 'physics-pk-validate-'));
try {
  const entry = join(workDir, 'entry.mjs');
  const bundle = join(workDir, 'bundle.mjs');
  writeFileSync(
    entry,
    [
      `export * from ${JSON.stringify(join(frontendDir, 'src/data/curriculum-data.ts'))};`,
      `export { selectQuestionsWithConceptDedupe, conceptGroupKey } from ${JSON.stringify(
        join(frontendDir, 'src/hooks/useQuizSession.ts')
      )};`,
    ].join('\n')
  );
  execFileSync(
    esbuildBin,
    [entry, '--bundle', '--format=esm', `--outfile=${bundle}`, '--log-level=error'],
    { stdio: 'inherit' }
  );

  const {
    QUESTION_BANK,
    CONCEPT_LESSONS,
    CHAPTER_LIST,
    CHAPTER_DEFAULT_CONCEPT_ID,
    getGsatQuestions,
    selectQuestionsWithConceptDedupe,
    conceptGroupKey,
  } = await import(pathToFileURL(bundle).href);

  const failures = [];
  const check = (label, condition, detail = '') => {
    if (!condition) failures.push(`${label}${detail ? ` (${detail})` : ''}`);
    return condition;
  };
  const norm = (s) => (s ?? '').trim().replace(/\s+/g, ' ');
  const lessonById = new Map(CONCEPT_LESSONS.map((c) => [c.id, c]));

  // ---- 1. detailedSteps 去重 ----
  const identical = QUESTION_BANK.filter(
    (q) => norm(q.detailedSteps) === norm(q.shortExplanation)
  );
  const generated = QUESTION_BANK.filter((q) => q.detailedStepsGenerated);
  const authored = QUESTION_BANK.filter((q) => !q.detailedStepsGenerated);
  check('detailedSteps 與 shortExplanation 相同者為 0', identical.length === 0,
    identical.map((q) => q.id).join(','));
  check('detailedSteps 非空', QUESTION_BANK.every((q) => q.detailedSteps.trim()));
  check(
    '生成步驟含核心公式且為編號步驟',
    generated.every(
      (q) =>
        q.detailedSteps.startsWith('步驟 1｜核心公式：') &&
        norm(q.detailedSteps).includes(norm(q.keyFormula)) &&
        q.detailedSteps.includes('\n步驟 2｜')
    )
  );

  // ---- 2. conceptId 對齊 ----
  const missingConcept = QUESTION_BANK.filter(
    (q) => !q.conceptId || !lessonById.has(q.conceptId)
  );
  const chapterMismatch = QUESTION_BANK.filter(
    (q) => lessonById.get(q.conceptId)?.chapterId !== q.chapterId
  );
  const prerequisite = QUESTION_BANK.filter((q) => q.prerequisiteConceptId);
  const related = QUESTION_BANK.filter((q) => q.relatedConceptId);
  check('conceptId 全部存在', missingConcept.length === 0,
    missingConcept.map((q) => q.id).join(','));
  check('conceptId 章節全部相符', chapterMismatch.length === 0,
    chapterMismatch.map((q) => `${q.id}:${q.chapterId}->${q.conceptId}`).join(','));
  check(
    'prerequisite/related 指向存在的課堂且不同時出現',
    QUESTION_BANK.every(
      (q) =>
        !(q.prerequisiteConceptId && q.relatedConceptId) &&
        (!q.prerequisiteConceptId || lessonById.has(q.prerequisiteConceptId)) &&
        (!q.relatedConceptId || lessonById.has(q.relatedConceptId))
    )
  );
  check(
    'conceptGroupId 全部存在且指向存在的課堂',
    QUESTION_BANK.every((q) => q.conceptGroupId && lessonById.has(q.conceptGroupId))
  );
  // builder fallback 校正表：每章預設觀念必須在本章
  const badDefaults = Object.entries(CHAPTER_DEFAULT_CONCEPT_ID).filter(
    ([chapterId, conceptId]) => lessonById.get(conceptId)?.chapterId !== chapterId
  );
  check('CHAPTER_DEFAULT_CONCEPT_ID 全部同章', badDefaults.length === 0,
    JSON.stringify(badDefaults));
  check(
    'CHAPTER_DEFAULT_CONCEPT_ID 涵蓋全部章節',
    CHAPTER_LIST.every((ch) => CHAPTER_DEFAULT_CONCEPT_ID[ch.id])
  );

  // ---- 3. 抽題概念群組互斥 ----
  const seededRng = (seed) => {
    let s = Math.abs(seed) % 2147483647 || 1234567;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  };
  const shuffled = (list, rng) => {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  const deckStats = (deck) => {
    const groups = new Map();
    for (const q of deck) {
      const key = conceptGroupKey(q);
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    return {
      size: deck.length,
      uniqueIds: new Set(deck.map((q) => q.id)).size,
      distinctGroups: groups.size,
      maxPerGroup: Math.max(0, ...groups.values()),
    };
  };

  // 仿學測綜合池：概念群組 ≥10，選出 10 題應全 distinct
  const gsatPool = getGsatQuestions('all');
  const gsatPoolGroups = new Set(gsatPool.map(conceptGroupKey)).size;
  let gsatWorstDistinct = 10;
  for (let seed = 1; seed <= 200; seed += 1) {
    const deck = selectQuestionsWithConceptDedupe(
      [shuffled(gsatPool, seededRng(seed))],
      10
    );
    const stats = deckStats(deck);
    gsatWorstDistinct = Math.min(gsatWorstDistinct, stats.distinctGroups);
    check(`gsat deck seed=${seed} 10 題不重複`, stats.size === 10 && stats.uniqueIds === 10);
  }
  check('gsat deck 概念群組全 distinct', gsatWorstDistinct === 10,
    `worst=${gsatWorstDistinct}, poolGroups=${gsatPoolGroups}`);

  // 章節測驗分層：同章同難度 → 同章其他難度 → 同章觀念 → 同年段其他章
  // 斷言：10 題、不重複 id、且不為概念多樣灌入其他章節（同章池足夠時全同章）
  let chapterMaxPerGroup = 0;
  let chapterDecks = 0;
  for (const chapter of CHAPTER_LIST) {
    for (const difficulty of [1, 2, 3]) {
      const nearby = [1, 2, 3]
        .filter((d) => d !== difficulty)
        .sort((a, b) => Math.abs(a - difficulty) - Math.abs(b - difficulty));
      for (let seed = 1; seed <= 30; seed += 1) {
        const rng = seededRng(seed * 100 + difficulty);
        const tiers = [
          shuffled(QUESTION_BANK.filter((q) => q.chapterId === chapter.id && q.difficulty === difficulty && !q.isConceptual), rng),
          ...nearby.map((lvl) =>
            shuffled(QUESTION_BANK.filter((q) => q.chapterId === chapter.id && q.difficulty === lvl && !q.isConceptual), rng)
          ),
          shuffled(QUESTION_BANK.filter((q) => q.chapterId === chapter.id && q.isConceptual), rng),
          shuffled(QUESTION_BANK.filter((q) => q.grade === chapter.grade && q.chapterId !== chapter.id && !q.isConceptual), rng),
        ];
        const deck = selectQuestionsWithConceptDedupe(tiers, 10);
        const stats = deckStats(deck);
        chapterDecks += 1;
        chapterMaxPerGroup = Math.max(chapterMaxPerGroup, stats.maxPerGroup);
        check(`${chapter.id} d${difficulty} seed=${seed} 10 題不重複`,
          stats.size === 10 && stats.uniqueIds === 10);
        check(`${chapter.id} d${difficulty} seed=${seed} 全同章`,
          deck.every((q) => q.chapterId === chapter.id));
        // 同章概念群組通常 2~3 個；分層優先序（同難度先）嚴格保留時，
        // 最壞為 g11-ch4 d3 的 7/3（同難度池本身 5/1 且全數入選）。
        // 此為目前題庫的迴歸上限，非演算法保證。
        check(`${chapter.id} d${difficulty} seed=${seed} 單群組 ≤7`,
          stats.maxPerGroup <= 7, `max=${stats.maxPerGroup}`);
      }
    }
  }

  // 自訂池小於 10 題（如錯題本）：fallback 全數補齊、不重複
  const smallPool = QUESTION_BANK.slice(0, 4);
  const smallDeck = selectQuestionsWithConceptDedupe([smallPool], 10);
  check('小池 fallback 全數選入', smallDeck.length === 4 &&
    new Set(smallDeck.map((q) => q.id)).size === 4);

  console.log(JSON.stringify({
    totalQuestions: QUESTION_BANK.length,
    detailedSteps: {
      identicalToShort: identical.length,
      generatedSteps: generated.length,
      authoredSteps: authored.length,
    },
    conceptAlignment: {
      missingConceptId: missingConcept.length,
      chapterMismatch: chapterMismatch.length,
      prerequisiteConceptId: prerequisite.length,
      relatedConceptId: related.length,
      prerequisiteIds: prerequisite.map((q) => q.id),
    },
    sessionDedupe: {
      gsatPool: gsatPool.length,
      gsatPoolConceptGroups: gsatPoolGroups,
      gsatDecksChecked: 200,
      gsatWorstDistinctGroups: gsatWorstDistinct,
      chapterDecksChecked: chapterDecks,
      chapterMaxPerConceptGroup: chapterMaxPerGroup,
    },
  }, null, 2));

  if (failures.length > 0) {
    console.error(`\nFAIL (${failures.length}):`);
    for (const f of failures.slice(0, 30)) console.error(` - ${f}`);
    process.exit(1);
  }
  console.log('\nAll checks passed.');
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
