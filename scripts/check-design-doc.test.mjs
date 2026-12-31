import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDesignDoc } from './check-design-doc.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, 'check-design-doc.mjs');
const root = join(here, '..');

// 機能の設計書（今の仕様）
function doc({
  overview = '目的',
  spec = '- 振る舞い',
  tests = '| ID | 確認すること | 入力・前提 | 期待する結果 | 種類 |\n|---|---|---|---|---|\n| T1 | 確認 | 入力 | 結果 | 単体 |',
  open = 'なし',
} = {}) {
  return `# 機能：x

## 概要

${overview}

## 仕様

${spec}

## テストケース

${tests}

## 未決事項

${open}
`;
}

// 変更の説明（設計書PRの説明文）
function change({ summary = 'a\nb\nc', files = '- `docs/designs/x.md`', open = 'なし' } = {}) {
  return `## 要約

${summary}

## 変更した設計書

${files}

## 未決事項

${open}
`;
}
const checkChange = (text) => checkDesignDoc(text, { kind: 'change' });

const hasWord = (list, w) => list.filter((e) => e.includes(w));

test('T1: 正常系', () => {
  const r = checkDesignDoc(doc());
  assert.deepEqual(r, { errors: [], warnings: [] });
});

test('T2: 見出し欠落（1つ）', () => {
  const r = checkDesignDoc(doc().replace('## 仕様\n\n- 振る舞い\n\n', ''));
  assert.equal(r.errors.length, 1);
  assert.ok(r.errors[0].includes('仕様'));
});

test('T3: 見出し欠落（旧形式）', () => {
  const r = checkDesignDoc(doc().replace('## テストケース', '## テスト方針'));
  assert.ok(hasWord(r.errors, 'テストケース').length >= 1);
});

test('T4: 変更の説明：要約3行はエラーなし', () => {
  const r = checkChange(change({ summary: 'a\nb\nc' }));
  assert.equal(hasWord(r.errors, '要約').length, 0);
});

test('T5: 変更の説明：要約4行はエラー', () => {
  const r = checkChange(change({ summary: 'a\nb\nc\nd' }));
  assert.equal(hasWord(r.errors, '要約').length, 1);
});

test('T6: 変更の説明：要約の空行は数えない', () => {
  const r = checkChange(change({ summary: 'a\n\n  \nb\n\nc' }));
  assert.equal(hasWord(r.errors, '要約').length, 0);
});

test('T7: テストケースの行が複数', () => {
  const tests = '| ID | a | b | c | d |\n|---|---|---|---|---|\n| T1 | 確認 | 入力 | 結果 | 単体 |\n| T2 | 確認 | 入力 | 結果 | 単体 |';
  assert.deepEqual(checkDesignDoc(doc({ tests })).errors, []);
});

test('T8: 雛形のままの空の行', () => {
  const tests = '| ID | a | b | c | d |\n|---|---|---|---|---|\n| T1 | | | | 単体 / 結合 / 目視 |';
  const r = checkDesignDoc(doc({ tests }));
  assert.equal(hasWord(r.errors, 'テストケース').length, 1);
});

test('T9: IDがT形式でない行', () => {
  const tests = '| A1 | 確認 | 入力 | 結果 | 単体 |';
  const r = checkDesignDoc(doc({ tests }));
  assert.equal(hasWord(r.errors, 'テストケース').length, 1);
});

test('T10: 表の行が1つもない', () => {
  const r = checkDesignDoc(doc({ tests: '説明文のみ' }));
  assert.equal(hasWord(r.errors, 'テストケース').length, 1);
});

test('T11: 未決事項が「なし」', () => {
  for (const open of ['なし', '- なし', 'なし。']) {
    assert.deepEqual(checkDesignDoc(doc({ open })).warnings, [], open);
  }
});

test('T12: 未決事項に本文あり', () => {
  const r = checkDesignDoc(doc({ open: '- 保存先を決める必要がある' }));
  assert.equal(r.warnings.length, 1);
  assert.deepEqual(r.errors, []);
});

test('T13: 見出し自体がない場合は警告を重ねない', () => {
  const r = checkDesignDoc(doc().replace('## 未決事項\n', ''));
  assert.equal(r.errors.length, 1);
  assert.deepEqual(r.warnings, []);
});

test('T14: CRLF', () => {
  const r = checkDesignDoc(doc().replace(/\n/g, '\r\n'));
  assert.deepEqual(r, { errors: [], warnings: [] });
});

test('T15: 変更の説明：CRLFで要約4行', () => {
  const r = checkChange(change({ summary: 'a\nb\nc\nd' }).replace(/\n/g, '\r\n'));
  assert.equal(hasWord(r.errors, '要約').length, 1);
});

test('T16: 見出し末尾の空白', () => {
  const r = checkDesignDoc(doc().replace(/^(## .+)$/gm, '$1 \t'));
  assert.deepEqual(r, { errors: [], warnings: [] });
});

// 結合テスト用
const dir = mkdtempSync(join(tmpdir(), 'check-design-doc-'));
function file(name, text) {
  const p = join(dir, name);
  writeFileSync(p, text);
  return p;
}
function run(args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
}

test('T17: 終了コード0', () => {
  const r = run([file('ok.md', doc())]);
  assert.equal(r.status, 0);
});

test('T18: 終了コード0（警告のみ）', () => {
  const r = run([file('warn.md', doc({ open: '- 決める' }))]);
  assert.equal(r.status, 0);
  assert.ok(r.stderr.includes('警告'));
});

test('T19: 終了コード1', () => {
  const p = file('noreq.md', doc().replace('## 仕様\n\n- 振る舞い\n\n', ''));
  const r = run([p]);
  assert.equal(r.status, 1);
  assert.ok(r.stderr.includes(p));
  assert.ok(r.stderr.includes('仕様'));
});

test('T20: 複数ファイル：全部チェック', () => {
  const a = file('a.md', doc().replace('## 仕様\n\n- 振る舞い\n\n', ''));
  const b = file('b.md', doc());
  const c = file('c.md', doc({ tests: '説明文のみ' }));
  const r = run([a, b, c]);
  assert.equal(r.status, 1);
  const out = r.stdout + r.stderr;
  for (const p of [a, b, c]) assert.ok(out.includes(p), p);
});

test('T21: 引数なし', () => {
  const r = run([]);
  assert.equal(r.status, 2);
  assert.ok(/使い方|Usage/.test(r.stderr));
});

test('T22: 存在しないファイル', () => {
  const r = run([join(dir, 'missing.md')]);
  assert.equal(r.status, 2);
  assert.ok(/使い方|Usage/.test(r.stderr));
});

test('T23: 存在するファイルと存在しないファイル', () => {
  const r = run([file('ok2.md', doc()), join(dir, 'missing.md')]);
  assert.equal(r.status, 2);
});

test('T24: importに副作用がない', () => {
  const code = `import(${JSON.stringify(new URL('./check-design-doc.mjs', import.meta.url).href)}).then(()=>console.log('done'))`;
  const r = spawnSync(process.execPath, ['-e', code], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), 'done');
  assert.equal(r.stderr, '');
});

test('T25: 旧形式（Issueごとの設計書）', () => {
  // ADR 015 より前の形式：要約・背景と目的・要件・テスト方針（テストケースの表がない）
  const old = `# 設計書：READMEに使い方の例を追加する

- Issue：#4

## 要約

READMEに使い方の例を追加する。

## 背景と目的

使い始める人が流れをつかめるようにする。

## 要件

- [ ] 例を追加する

## テスト方針

目視で確認する。

## 未決事項

なし
`;
  const r = run([file('t25-old.md', old)]);
  assert.equal(r.status, 1);
});

test('T26: 雛形そのもの', () => {
  const r = run([join(root, 'templates/design-doc.md')]);
  assert.equal(r.status, 1);
  assert.ok(r.stderr.includes('警告'));
});

const lastLine = (s) => s.replace(/\n+$/, '').split('\n').pop();

test('T27: 合計の表示', () => {
  const a = file('t27a.md', doc().replace('## 仕様\n\n- 振る舞い\n\n', ''));
  const b = file('t27b.md', doc());
  const c = file('t27c.md', doc({ tests: '説明文のみ' }));
  const r = run([a, b, c]);
  assert.equal(lastLine(r.stdout), '合計: 3ファイル、エラー 2件、警告 0件');
});

test('T28: 合計の表示（警告のみ）', () => {
  const r = run([file('t28.md', doc({ open: '- 決める' }))]);
  assert.equal(r.status, 0);
  assert.equal(lastLine(r.stdout), '合計: 1ファイル、エラー 0件、警告 1件');
});

test('T29: 終了コード2では合計を出さない', () => {
  const r = run([]);
  assert.equal(r.status, 2);
  assert.ok(!r.stdout.includes('合計'));
});

// ここから：変更の説明（--change）と、機能の設計書との違い（ADR 015）

test('T30: 変更の説明：正常系', () => {
  assert.deepEqual(checkChange(change()), { errors: [], warnings: [] });
});

test('T31: 変更の説明：見出し欠落', () => {
  const r = checkChange(change().replace('## 変更した設計書', '## 変更'));
  assert.ok(hasWord(r.errors, '変更した設計書').length >= 1);
});

test('T32: 変更の説明：変更した設計書にパスがない', () => {
  const r = checkChange(change({ files: '- 測定の設計書' }));
  assert.equal(hasWord(r.errors, 'docs/designs').length, 1);
});

test('T33: 変更の説明：未決事項は警告', () => {
  const r = checkChange(change({ open: '- 決める' }));
  assert.deepEqual(r.errors, []);
  assert.equal(r.warnings.length, 1);
});

test('T34: 機能の設計書では要約の行数を見ない', () => {
  const r = checkDesignDoc(doc({ overview: 'a\nb\nc\nd\ne' }));
  assert.deepEqual(r, { errors: [], warnings: [] });
});

test('T35: 変更の説明ではテストケースの表を求めない', () => {
  assert.deepEqual(checkChange(change()).errors, []);
});

test('T36: --change で終了コード0と1', () => {
  assert.equal(run(['--change', file('c-ok.md', change())]).status, 0);
  const bad = run(['--change', file('c-bad.md', change({ summary: 'a\nb\nc\nd' }))]);
  assert.equal(bad.status, 1);
  assert.ok(bad.stderr.includes('要約'));
});

test('T37: --change だけで引数なし', () => {
  const r = run(['--change']);
  assert.equal(r.status, 2);
  assert.ok(!r.stdout.includes('合計'));
});

test('T38: 変更の説明の雛形そのもの', () => {
  const r = run(['--change', join(root, 'templates/design-change.md')]);
  assert.equal(r.status, 1);
});
