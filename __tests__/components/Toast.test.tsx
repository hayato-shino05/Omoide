import { describe, it, expect } from 'vitest'
import { render, screen, act, waitFor } from '@testing-library/react'
import { ToastProvider, useToast } from '@/components/ui/Toast'

function ToastConsumer({ onValue }: { onValue: (value: unknown) => void }) {
  const toast = useToast()
  onValue(toast)
  return null
}

describe('ToastProvider', () => {
  it('コンテキスト値の参照は toasts が変わらない限り安定していること（effect ループ防止）', () => {
    const values: unknown[] = []
    const { rerender } = render(
      <ToastProvider>
        <ToastConsumer onValue={(v) => values.push(v)} />
      </ToastProvider>
    )
    rerender(
      <ToastProvider>
        <ToastConsumer onValue={(v) => values.push(v)} />
      </ToastProvider>
    )
    expect(values.length).toBeGreaterThan(1)
    for (const value of values) {
      expect(value).toBe(values[0])
    }
  })

  it('error トーストが表示され、閉じるボタンで消えること', async () => {
    function Grabber() {
      const toast = useToast()
      return (
        <button type="button" onClick={() => toast.error('再生に失敗しました')}>
          show
        </button>
      )
    }
    render(
      <ToastProvider>
        <Grabber />
      </ToastProvider>
    )

    act(() => {
      screen.getByText('show').click()
    })
    expect(screen.getByText('再生に失敗しました')).toBeTruthy()

    // ToastItem の閉じるボタン（LanguageProvider 外なのでラベルはキーのまま）
    act(() => {
      screen.getByLabelText('closeNotification').click()
    })
    // 退場アニメーション（150ms）後に削除される
    await waitFor(() => {
      expect(screen.queryByText('再生に失敗しました')).toBeNull()
    }, { timeout: 1000 })
  })
})
