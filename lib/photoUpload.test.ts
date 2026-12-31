// 姿勢の撮影（docs/designs/posture-capture.md）のうち、写真のアップロードの確認のテストケース。
// テスト名の先頭は「設計書の名前 ID」。
import { describe, expect, test } from 'vitest';
import { checkUploadedPose } from './photoUpload';

// MediaPipe Pose の33点。visibility の既定は1（見えている）
const landmarks = (visibility: Record<number, number> = {}, x = .5) =>
  Array.from({ length: 33 }, (_, i) => ({ x, y: .5, visibility: visibility[i] ?? 1 }));

describe('写真のアップロード：必要な部位の確認', () => {
  test('posture-capture T7: 正面・上半身で鼻・両肩・両股関節が0.5以上なら受け付ける', () => {
    expect(checkUploadedPose(landmarks({ 0: .5, 11: .5, 12: .5, 23: .5, 24: .5 }), 'front', 'upper')).toBeNull();
  });

  test('posture-capture T8: 片方の肩が0.5未満なら理由と撮り直しの案内を返す', () => {
    expect(checkUploadedPose(landmarks({ 11: .49 }), 'front', 'upper')).toEqual(expect.stringContaining('写真を選んでください'));
  });

  test('posture-capture T9: 側面・上半身は手前側だけ見えていればよい', () => {
    // 左側（7耳・11肩・23股関節）は見えている。右側（8・12・24）は見えていない
    expect(checkUploadedPose(landmarks({ 8: .1, 12: .1, 24: .1 }), 'side', 'upper')).toBeNull();
  });

  test('posture-capture T10: 人が写っていないときは理由と撮り直しの案内を返す', () => {
    expect(checkUploadedPose(null, 'front', 'upper')).toEqual(expect.stringContaining('人物を検出できませんでした'));
    expect(checkUploadedPose([], 'side', 'lower')).toEqual(expect.stringContaining('人物を検出できませんでした'));
  });

  test('posture-capture T14: アップロードでは位置の判定をしない', () => {
    // 人物が画面の端にいても、必要な部位が見えていれば受け付ける
    expect(checkUploadedPose(landmarks({}, .03), 'front', 'upper')).toBeNull();
  });
});
