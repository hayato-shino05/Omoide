'use client'

import { useState, useEffect, createContext, useContext, useCallback, useMemo, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import { useOptionalLanguage } from '@/lib/i18n/LanguageContext'

type ToastType = 'success' | 'error' | 'warning' | 'info' | 'loading'
type ToastPosition = 'top-right' | 'top-left' | 'top-center' | 'bottom-right' | 'bottom-left' | 'bottom-center'

interface Toast {
  id: string
  message: string
  title?: string
  type: ToastType
  duration?: number
  action?: {
    label: string
    onClick: () => void
  }
  onClose?: () => void
}

interface ToastContextType {
  toasts: Toast[]
  addToast: (toast: Omit<Toast, 'id'>) => string
  removeToast: (id: string) => void
  updateToast: (id: string, toast: Partial<Toast>) => void
  success: (message: string, options?: Partial<Toast>) => string
  error: (message: string, options?: Partial<Toast>) => string
  warning: (message: string, options?: Partial<Toast>) => string
  info: (message: string, options?: Partial<Toast>) => string
  loading: (message: string, options?: Partial<Toast>) => string
  promise: <T>(
    promise: Promise<T>,
    messages: { loading: string; success: string; error: string }
  ) => Promise<T>
}

const ToastContext = createContext<ToastContextType | null>(null)

const fallbackToastContext: ToastContextType = {
  toasts: [],
  addToast: () => '',
  removeToast: () => {},
  updateToast: () => {},
  success: () => '',
  error: () => '',
  warning: () => '',
  info: () => '',
  loading: () => '',
  promise: async <T,>(promiseToResolve: Promise<T>): Promise<T> => promiseToResolve,
}

export function useOptionalToast(): ToastContextType | null {
  return useContext(ToastContext)
}

export function useToast(): ToastContextType {
  const context = useContext(ToastContext)
  return context ?? fallbackToastContext
}

interface ToastProviderProps {
  children: React.ReactNode
  position?: ToastPosition
  maxToasts?: number
}

const subscribeNoop = () => () => {}

export function ToastProvider({ children, position = 'top-right', maxToasts = 5 }: ToastProviderProps) {
  const lang = useOptionalLanguage()
  const t = lang?.t ?? ((k: string) => k)
  const [toasts, setToasts] = useState<Toast[]>([])
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  )

  const addToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).slice(2, 11)
    setToasts((prev) => {
      const newToasts = [...prev, { ...toast, id }]
      return newToasts.slice(-maxToasts)
    })
    return id
  }, [maxToasts])

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const updateToast = useCallback((id: string, updates: Partial<Toast>) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    )
  }, [])

  const success = useCallback(
    (message: string, options?: Partial<Toast>) =>
      addToast({ message, type: 'success', duration: 4000, ...options }),
    [addToast]
  )

  const error = useCallback(
    (message: string, options?: Partial<Toast>) =>
      addToast({ message, type: 'error', duration: 5000, ...options }),
    [addToast]
  )

  const warning = useCallback(
    (message: string, options?: Partial<Toast>) =>
      addToast({ message, type: 'warning', duration: 4000, ...options }),
    [addToast]
  )

  const info = useCallback(
    (message: string, options?: Partial<Toast>) =>
      addToast({ message, type: 'info', duration: 4000, ...options }),
    [addToast]
  )

  const loading = useCallback(
    (message: string, options?: Partial<Toast>) =>
      addToast({ message, type: 'loading', duration: 0, ...options }),
    [addToast]
  )

  const promise = useCallback(
    async <T,>(
      promiseToResolve: Promise<T>,
      messages: { loading: string; success: string; error: string }
    ): Promise<T> => {
      const id = loading(messages.loading)
      try {
        const result = await promiseToResolve
        updateToast(id, { message: messages.success, type: 'success', duration: 4000 })
        return result
      } catch (err) {
        updateToast(id, { message: messages.error, type: 'error', duration: 5000 })
        throw err
      }
    },
    [loading, updateToast]
  )

  const positionClasses: Record<ToastPosition, string> = {
    'top-right': 'top-4 right-4 items-end',
    'top-left': 'top-4 left-4 items-start',
    'top-center': 'top-4 left-1/2 -translate-x-1/2 items-center',
    'bottom-right': 'bottom-4 right-4 items-end',
    'bottom-left': 'bottom-4 left-4 items-start',
    'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2 items-center',
  }

  // 参照が安定したコンテキスト値。consumer の effect 依存で無限ループしないようにする
  const contextValue = useMemo<ToastContextType>(
    () => ({ toasts, addToast, removeToast, updateToast, success, error, warning, info, loading, promise }),
    [toasts, addToast, removeToast, updateToast, success, error, warning, info, loading, promise],
  )

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {mounted &&
        createPortal(
          <div
            // モーダル（z-99999）より上に出すため 100000 にする。エラーが背後に隠れないようにする
            className={`fixed z-[100000] flex flex-col gap-2.5 pointer-events-none ${positionClasses[position]}`}
            aria-live="polite"
            aria-label={t('notifications')}
          >
            {toasts.map((toast) => (
              <ToastItem
                key={toast.id}
                toast={toast}
                onClose={() => {
                  toast.onClose?.()
                  removeToast(toast.id)
                }}
                position={position}
              />
            ))}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  )
}

// 和風ヴィンテージのトースト。種別ごとにアクセント色を変える
const typeStyles: Record<ToastType, { accent: string; iconBg: string; iconColor: string; iconName: 'CheckCircle2' | 'CircleX' | 'AlertTriangle' | 'Info' | 'LoaderCircle'; progress: string }> = {
  success: {
    accent: '#2E7D6F',
    iconBg: '#E3F2EE',
    iconColor: '#2E7D6F',
    iconName: 'CheckCircle2',
    progress: '#2E7D6F',
  },
  error: {
    accent: '#B42318',
    iconBg: '#FDECEA',
    iconColor: '#B42318',
    iconName: 'CircleX',
    progress: '#B42318',
  },
  warning: {
    accent: '#B54708',
    iconBg: '#FFF4E5',
    iconColor: '#B54708',
    iconName: 'AlertTriangle',
    progress: '#B54708',
  },
  info: {
    accent: '#854D27',
    iconBg: '#F3E5D8',
    iconColor: '#854D27',
    iconName: 'Info',
    progress: '#854D27',
  },
  loading: {
    accent: '#854D27',
    iconBg: '#F3E5D8',
    iconColor: '#854D27',
    iconName: 'LoaderCircle',
    progress: '#854D27',
  },
}

interface ToastItemProps {
  toast: Toast
  onClose: () => void
  position: ToastPosition
}

// 入場はバネで軽く、退場は enter より短く小さく（better-motion の原則）
const ENTER_DURATION = 250
const EXIT_DURATION = 150

function ToastItem({ toast, onClose, position }: ToastItemProps) {
  const lang = useOptionalLanguage()
  const t = lang?.t ?? ((k: string) => k)
  const [isExiting, setIsExiting] = useState(false)
  const [isEntered, setIsEntered] = useState(false)
  const [progress, setProgress] = useState(100)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const handleClose = useCallback(() => {
    setIsExiting(true)
    timerRef.current = setTimeout(onClose, EXIT_DURATION)
  }, [onClose])

  // マウント直後の次フレームで入場状態へ遷移する
  useEffect(() => {
    const raf = requestAnimationFrame(() => setIsEntered(true))
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    if (toast.duration && toast.duration > 0) {
      const startTime = Date.now()
      const duration = toast.duration

      progressRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime
        const remaining = Math.max(0, 100 - (elapsed / duration) * 100)
        setProgress(remaining)
      }, 50)

      timerRef.current = setTimeout(handleClose, duration)
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      if (progressRef.current) clearInterval(progressRef.current)
    }
  }, [toast.duration, handleClose])

  const style = typeStyles[toast.type]

  const fromRight = position.includes('right')
  const fromLeft = position.includes('left')
  const fromTop = position.startsWith('top')

  // 出現方向。トリガー側（position）から滑り込む
  const hiddenTransform = fromRight
    ? 'translateX(24px)'
    : fromLeft
      ? 'translateX(-24px)'
      : fromTop
        ? 'translateY(-12px)'
        : 'translateY(12px)'
  const visibleTransform = 'translateX(0) translateY(0) scale(1)'

  return (
    <div
      className="pointer-events-auto w-[min(340px,calc(100vw-2rem))] rounded-2xl border-2 bg-[#FFF9F3] overflow-hidden"
      style={{
        borderColor: style.accent,
        boxShadow: '4px 4px 0 #D4B08C',
        transform: isExiting ? hiddenTransform : isEntered ? visibleTransform : `${hiddenTransform} scale(0.96)`,
        opacity: isExiting || !isEntered ? 0 : 1,
        transition: `transform ${isExiting ? EXIT_DURATION : ENTER_DURATION}ms cubic-bezier(0.2, 0, 0, 1), opacity ${isExiting ? EXIT_DURATION : ENTER_DURATION}ms ease-out`,
      }}
      role={toast.type === 'error' || toast.type === 'warning' ? 'alert' : 'status'}
      aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
    >
      <div className="flex items-start gap-3 p-3.5">
        {/* 種別アイコン（丸いアクセント台） */}
        <div
          className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center border-2"
          style={{ background: style.iconBg, borderColor: style.accent }}
        >
          <Icon
            name={style.iconName}
            size={18}
            className={toast.type === 'loading' ? 'animate-spin' : undefined}
            style={{ color: style.iconColor }}
            aria-hidden="true"
          />
        </div>

        {/* 本文 */}
        <div className="flex-1 min-w-0">
          {toast.title && (
            <p className="font-bold text-[#3D2314] mb-0.5 text-sm font-heading">{toast.title}</p>
          )}
          <p className="text-[#5C4633] text-xs sm:text-sm font-body leading-relaxed break-words">{toast.message}</p>

          {/* アクションボタン */}
          {toast.action && (
            <button
              onClick={() => {
                toast.action?.onClick()
                handleClose()
              }}
              className="mt-2 inline-flex items-center text-xs sm:text-sm font-bold underline underline-offset-4 min-h-[44px] px-1 -mx-1 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2"
              style={{ color: style.accent }}
            >
              {toast.action.label}
            </button>
          )}
        </div>

        {/* 閉じるボタン（44px タッチターゲット、押下で 0.96 に縮む） */}
        {toast.type !== 'loading' && (
          <button
            onClick={handleClose}
            className="flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-[#854D27]/70 hover:text-[#854D27] hover:bg-[#F3E5D8] active:scale-[0.96] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#854D27] motion-reduce:active:scale-100"
            aria-label={t('closeNotification')}
          >
            <Icon name="Close" size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 残り時間プログレスバー */}
      {toast.duration && toast.duration > 0 && (
        <div className="h-1 bg-[#3D2314]/10">
          <div
            className="h-full transition-[width] duration-100 ease-linear motion-reduce:transition-none"
            style={{ width: `${progress}%`, background: style.progress }}
          />
        </div>
      )}
    </div>
  )
}

export default ToastItem
