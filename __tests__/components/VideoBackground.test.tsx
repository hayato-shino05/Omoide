import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { VideoBackground } from '@/components/effects/VideoBackground'

// jsdom には requestIdleCallback が無いため、setTimeout フォールバック経由で読み込ませる
afterEach(() => {
  vi.useRealTimers()
})

describe('VideoBackground Component Tests', () => {
  it('装飾動画は初回描画では読み込まず、アイドル後に src を設定すること', async () => {
    const { container, rerender } = render(
      <VideoBackground videoUrl="/videos/theme-spring.mp4" />
    )

    // 初回ペイント時点では <video> を出さない（LCP・帯域の保護）
    expect(container.querySelector('video')).toBeNull()

    await waitFor(
      () => {
        const videoElement = container.querySelector('video')
        expect(videoElement?.getAttribute('src')).toBe('/videos/theme-spring.mp4')
      },
      { timeout: 4000 },
    )

    rerender(<VideoBackground videoUrl="/videos/theme-summer.mp4" />)

    await waitFor(
      () => {
        const updatedVideoElement = container.querySelector('video')
        expect(updatedVideoElement?.getAttribute('src')).toBe('/videos/theme-summer.mp4')
      },
      { timeout: 4000 },
    )
  })

  it('preload を none にして初期ダウンロードを抑えること', async () => {
    const { container } = render(
      <VideoBackground videoUrl="/videos/theme-spring.mp4" />
    )

    await waitFor(() => expect(container.querySelector('video')).not.toBeNull(), { timeout: 4000 })
    expect(container.querySelector('video')?.getAttribute('preload')).toBe('none')
  })
})
