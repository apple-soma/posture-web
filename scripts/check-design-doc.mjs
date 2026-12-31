#!/usr/bin/env node
// 設計書の形式を機械的にチェックする（docs/decisions/014・015）。
//   機能の設計書（docs/designs/<機能名>.md）：node scripts/check-design-doc.mjs <ファイル> [<ファイル>...]
//   変更の説明（設計書PRの説明文）　　　　　：node scripts/check-design-doc.mjs --change <ファイル> [<ファイル>...]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// 機能の設計書：その機能の今の仕様
const REQUIRED_SPEC = ['概要', '仕様', 'テストケース', '未決事項'];
// 変更の説明：設計書PRの説明文。今回の変更だけを書く
const REQUIRED_CHANGE = ['要約', '変更した設計書', '未決事項'];

const USAGE = '使い方: node scripts/check-design-doc.mjs [--change] <ファイル> [<ファイル>...]';

function splitSections(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const sections = new Map();
  let current = null;
  for (const line of lines) {
    const m = /^## (.+)$/.exec(line);
    if (m) {
      current = m[1].trim();
      if (!sections.has(current)) sections.set(current, []);
    } else if (current !== null) {
      sections.get(current).push(line);
    }
  }
  return sections;
}

const nonBlank = (lines) => lines.filter((l) => l.trim() !== '');

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((c) => c.trim());
}

export function checkDesignDoc(text, { kind = 'spec' } = {}) {
  const errors = [];
  const warnings = [];
  const sections = splitSections(text);
  const required = kind === 'change' ? REQUIRED_CHANGE : REQUIRED_SPEC;

  for (const name of required) {
    if (!sections.has(name)) errors.push(`見出し「## ${name}」がありません`);
  }

  if (kind === 'change' && sections.has('要約')) {
    const n = nonBlank(sections.get('要約')).length;
    if (n >= 4) errors.push(`「要約」が${n}行あります（3行以内にしてください）`);
  }

  if (kind === 'change' && sections.has('変更した設計書')) {
    const listed = sections.get('変更した設計書').some((l) => /docs\/designs\/[^\s`)<>]+\.md/.test(l));
    if (!listed) errors.push('「変更した設計書」に、docs/designs/<機能名>.md が1つもありません');
  }

  if (kind === 'spec' && sections.has('テストケース')) {
    const valid = sections.get('テストケース').some((line) => {
      const cells = splitRow(line);
      return /^T\d+$/.test(cells[0]) && cells.slice(1, 4).some((c) => c !== '');
    });
    if (!valid) {
      errors.push('「テストケース」に、IDがT1, T2…で内容のある行がありません');
    }
  }

  if (sections.has('未決事項')) {
    const remaining = nonBlank(sections.get('未決事項')).filter(
      (l) => !/^\s*(?:[-*]\s+)?なし\s*。?\s*$/.test(l),
    );
    if (remaining.length > 0) {
      warnings.push('「未決事項」が残っています');
    }
  }

  return { errors, warnings };
}

export function main(args) {
  const kind = args[0] === '--change' ? 'change' : 'spec';
  const argv = kind === 'change' ? args.slice(1) : args;
  if (argv.length === 0) {
    console.error(USAGE);
    return 2;
  }
  const texts = [];
  let unreadable = false;
  for (const p of argv) {
    try {
      texts.push([p, readFileSync(p, 'utf8')]);
    } catch {
      console.error(`${p}: 読み込めません`);
      unreadable = true;
    }
  }
  if (unreadable) {
    console.error(USAGE);
    return 2;
  }

  let failed = false;
  let errorCount = 0;
  let warningCount = 0;
  for (const [p, text] of texts) {
    const { errors, warnings } = checkDesignDoc(text, { kind });
    for (const e of errors) console.error(`${p}: エラー: ${e}`);
    for (const w of warnings) console.error(`${p}: 警告: ${w}`);
    errorCount += errors.length;
    warningCount += warnings.length;
    if (errors.length > 0) failed = true;
    else if (warnings.length === 0) console.log(`${p}: OK`);
  }
  console.log(`合計: ${texts.length}ファイル、エラー ${errorCount}件、警告 ${warningCount}件`);
  return failed ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = main(process.argv.slice(2));
}
