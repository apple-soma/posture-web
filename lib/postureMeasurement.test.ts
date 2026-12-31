// 姿勢の測定（docs/designs/posture-measurement.md）のテストケース。
// テスト名の先頭は「設計書の名前 ID」。
import { describe, expect, test } from 'vitest';
import type { PosePoint, PoseSkeleton } from '../components/posture/PoseOverlay';
import { createMeasurementOverlay } from './postureMeasurement';

const p = (name: string, x: number, y: number, visibility = 1): PosePoint => ({ name, x, y, visibility });
const pose = (points: PosePoint[], imageWidth = 1000, imageHeight = 1000): PoseSkeleton => ({ points, imageWidth, imageHeight });

// 正面：肩と股関節の座標を渡す
const front = (ls: [number, number], rs: [number, number], lh: [number, number], rh: [number, number], w = 1000, h = 1000) =>
  createMeasurementOverlay(pose([p('leftShoulder', ...ls), p('rightShoulder', ...rs), p('leftHip', ...lh), p('rightHip', ...rh)], w, h), 'front', undefined, 'upper')!.measurement;

// 側面：見えている側（左）の点だけを渡す
const side = (pts: { nose: [number, number]; ear: [number, number]; shoulder: [number, number]; hip: [number, number] }, c7?: { x: number; y: number }) =>
  createMeasurementOverlay(pose([p('nose', ...pts.nose), p('leftEar', ...pts.ear), p('leftShoulder', ...pts.shoulder), p('leftHip', ...pts.hip)]), 'side', c7, 'upper')!.measurement;

describe('肩・骨盤の傾き', () => {
  test('posture-measurement T1: 肩の傾き：水平なら0°', () => {
    expect(front([.4, .3], [.6, .3], [.42, .6], [.58, .6]).shoulderTilt).toBeCloseTo(0);
  });

  test('posture-measurement T2: 画像の右側の肩が高いと＋', () => {
    expect(front([.4, .31], [.6, .29], [.42, .6], [.58, .6]).shoulderTilt).toBeGreaterThan(0);
  });

  test('posture-measurement T3: 画像の右側の股関節が高いと＋', () => {
    expect(front([.4, .3], [.6, .3], [.42, .61], [.58, .59]).pelvisTilt).toBeGreaterThan(0);
  });

  test('posture-measurement T4: 画素座標で計算する（縦横比で角度が変わる）', () => {
    const square = front([.4, .31], [.6, .29], [.42, .6], [.58, .6], 1000, 1000).shoulderTilt!;
    const wide = front([.4, .31], [.6, .29], [.42, .6], [.58, .6], 2000, 1000).shoulderTilt!;
    expect(square).toBeCloseTo(Math.atan2(20, 200) * 180 / Math.PI);
    expect(wide).toBeCloseTo(Math.atan2(20, 400) * 180 / Math.PI);
    expect(wide).not.toBeCloseTo(square);
  });
});

describe('CVA', () => {
  const pts = { nose: [.7, .35] as [number, number], ear: [.6, .4] as [number, number], shoulder: [.5, .5] as [number, number], hip: [.5, .8] as [number, number] };

  test('posture-measurement T5: C7と耳を結ぶ線と水平線のなす角', () => {
    // C7(0.5, 0.5) → 耳(0.6, 0.4)：横100px・縦100px で 45°
    expect(side(pts, { x: .5, y: .5 }).cva).toBeCloseTo(45);
  });

  test('posture-measurement T6: C7を指定しないとCVAを計算しない', () => {
    expect(side(pts).cva).toBeNull();
  });
});

describe('表示・記録のみの指標', () => {
  test('posture-measurement T7: 両肩の中点が両股関節の中点より画像の右にあると＋', () => {
    expect(front([.42, .3], [.62, .3], [.4, .6], [.6, .6]).trunkLateralTilt).toBeGreaterThan(0);
  });

  test('posture-measurement T8: 両肩の中点が両股関節の中点の真上なら0°', () => {
    expect(front([.4, .3], [.6, .3], [.4, .6], [.6, .6]).trunkLateralTilt).toBeCloseTo(0);
  });

  test('posture-measurement T9: 耳が肩より顔の向いている側にあると首の傾きは＋', () => {
    // 鼻が耳より右＝右向き。耳が肩より右＝前
    const m = side({ nose: [.7, .35], ear: [.6, .4], shoulder: [.55, .5], hip: [.55, .8] });
    expect(m.neckTilt).toBeGreaterThan(0);
  });

  test('posture-measurement T10: 肩が股関節より顔の向いている側にあると体幹の前傾は＋', () => {
    const m = side({ nose: [.7, .35], ear: [.6, .4], shoulder: [.57, .5], hip: [.55, .8] });
    expect(m.trunkLean).toBeGreaterThan(0);
  });

  test('posture-measurement T11: 左向きでも右向きでも、前への傾きが＋', () => {
    const right = side({ nose: [.7, .35], ear: [.6, .4], shoulder: [.55, .5], hip: [.53, .8] });
    // 左右を反転した写真（左向き）
    const left = side({ nose: [.3, .35], ear: [.4, .4], shoulder: [.45, .5], hip: [.47, .8] });
    expect(right.neckTilt).toBeGreaterThan(0);
    expect(left.neckTilt).toBeGreaterThan(0);
    expect(left.neckTilt).toBeCloseTo(right.neckTilt!);
    expect(left.trunkLean).toBeCloseTo(right.trunkLean!);
  });
});
