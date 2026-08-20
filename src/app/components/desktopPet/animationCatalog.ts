/** 桌面宠物动画图集目录，图集均使用固定网格以便在渲染时按帧裁切。 */
import {
  desktopPetActionFrameCounts,
  type DesktopPetAction,
} from '@shared/desktopPet'
import angrySpriteSheet from '../../../assets/images/desktop-pet-aligned/angry.png'
import clapSpriteSheet from '../../../assets/images/desktop-pet-aligned/clap.png'
import drinkWaterSpriteSheet from '../../../assets/images/desktop-pet-aligned/drink-water.png'
import eatFishSpriteSheet from '../../../assets/images/desktop-pet-aligned/eat-fish.png'
import happySpriteSheet from '../../../assets/images/desktop-pet-aligned/happy.png'
import idleSpriteSheet from '../../../assets/images/desktop-pet-aligned/idle.png'
import jumpSpriteSheet from '../../../assets/images/desktop-pet-aligned/jump.png'
import notifySpriteSheet from '../../../assets/images/desktop-pet-aligned/notify.png'
import playYarnSpriteSheet from '../../../assets/images/desktop-pet-aligned/play-yarn.png'
import rollSpriteSheet from '../../../assets/images/desktop-pet-aligned/roll.png'
import runSpriteSheet from '../../../assets/images/desktop-pet-aligned/run.png'
import shySpriteSheet from '../../../assets/images/desktop-pet-aligned/shy.png'
import sleepSpriteSheet from '../../../assets/images/desktop-pet-aligned/sleep.png'
import sleepySpriteSheet from '../../../assets/images/desktop-pet-aligned/sleepy.png'
import stretchSpriteSheet from '../../../assets/images/desktop-pet-aligned/stretch.png'
import thinkSpriteSheet from '../../../assets/images/desktop-pet-aligned/think.png'
import wakeSpriteSheet from '../../../assets/images/desktop-pet-aligned/wake.png'
import walkSpriteSheet from '../../../assets/images/desktop-pet-aligned/walk.png'
import waveSpriteSheet from '../../../assets/images/desktop-pet-aligned/wave.png'
import workSpriteSheet from '../../../assets/images/desktop-pet-aligned/work.png'

export interface DesktopPetAnimation {
  source: string
  frameCount: 6 | 8
  /** 按图集布局保存完整播放顺序。 */
  frameOrder: readonly number[]
  columns: 3 | 4
  rows: 2
  repeatCount: number
}

/** 图集按从左到右、从上到下的顺序播放全部帧。 */
function createFrameOrder(frameCount: 6 | 8): readonly number[] {
  return Array.from({ length: frameCount }, (_, index) => index)
}

function createAnimation(source: string, action: DesktopPetAction): DesktopPetAnimation {
  const frameCount = desktopPetActionFrameCounts[action]
  return {
    source,
    frameCount,
    frameOrder: createFrameOrder(frameCount),
    columns: frameCount === 8 ? 4 : 3,
    rows: 2,
    // 待机持续循环，其他动作完整播放两轮后回到待机。
    repeatCount: action === 'idle' ? Number.POSITIVE_INFINITY : 2,
  }
}

export const desktopPetAnimations: Record<DesktopPetAction, DesktopPetAnimation> = {
  idle: createAnimation(idleSpriteSheet, 'idle'),
  walk: createAnimation(walkSpriteSheet, 'walk'),
  run: createAnimation(runSpriteSheet, 'run'),
  jump: createAnimation(jumpSpriteSheet, 'jump'),
  sleep: createAnimation(sleepSpriteSheet, 'sleep'),
  wake: createAnimation(wakeSpriteSheet, 'wake'),
  happy: createAnimation(happySpriteSheet, 'happy'),
  think: createAnimation(thinkSpriteSheet, 'think'),
  notify: createAnimation(notifySpriteSheet, 'notify'),
  work: createAnimation(workSpriteSheet, 'work'),
  'eat-fish': createAnimation(eatFishSpriteSheet, 'eat-fish'),
  'drink-water': createAnimation(drinkWaterSpriteSheet, 'drink-water'),
  'play-yarn': createAnimation(playYarnSpriteSheet, 'play-yarn'),
  stretch: createAnimation(stretchSpriteSheet, 'stretch'),
  angry: createAnimation(angrySpriteSheet, 'angry'),
  shy: createAnimation(shySpriteSheet, 'shy'),
  wave: createAnimation(waveSpriteSheet, 'wave'),
  roll: createAnimation(rollSpriteSheet, 'roll'),
  clap: createAnimation(clapSpriteSheet, 'clap'),
  sleepy: createAnimation(sleepySpriteSheet, 'sleepy'),
}
