'use client'

import { useEffect, useCallback, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import { useLanguage } from '@/lib/i18n/LanguageContext'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: React.ReactNode
  description?: React.ReactNode
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full' | 'widescreen'
  showCloseButton?: boolean
  closeOnBackdrop?: boolean
  closeOnEscape?: boolean
  footer?: React.ReactNode
  centered?: boolean
  scrollBehavior?: 'inside' | 'outside'
  variant?: 'default' | 'music'
  titleClassName?: string
  descriptionClassName?: string
  initialFocusRef?: RefObject<HTMLElement | null>
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  full: 'max-w-7xl',
  widescreen: 'max-w-6xl',
}

// 開いているモーダルのスタック。Escape は一番上（最後に開いた）だけを閉じる。
// これによりピッカー等の子モーダル表示中に Escape を押しても親フォームの下書きが失われない。
const modalStack: symbol[] = []

export default function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = 'md',
  showCloseButton = true,
  closeOnBackdrop = true,
  closeOnEscape = true,
  footer,
  centered = true,
  scrollBehavior = 'inside',
  variant = 'default',
  titleClassName,
  descriptionClassName,
  initialFocusRef,
}: ModalProps) {
  const { t } = useLanguage()
  const [isAnimating, setIsAnimating] = useState(false)
  const [shouldRender, setShouldRender] = useState(isOpen)
  const modalRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<symbol>(Symbol('modal'))
  const previousActiveElement = useRef<HTMLElement | null>(null)
  const wasOpenRef = useRef(false)
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const focusTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  // Escape キー押下時のクローズ処理（スタック最上位のモーダルのみ閉じる）
  const handleEscape = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && closeOnEscape && modalStack[modalStack.length - 1] === instanceRef.current) {
        e.stopPropagation()
        onClose()
      }
    },
    [onClose, closeOnEscape]
  )

  // Tab キーによるフォーカストラップの処理
  const handleTab = useCallback((e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !modalRef.current) return

    const focusableElements = modalRef.current.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
    const firstElement = focusableElements[0] as HTMLElement
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement

    if (e.shiftKey && document.activeElement === firstElement) {
      e.preventDefault()
      lastElement?.focus()
    } else if (!e.shiftKey && document.activeElement === lastElement) {
      e.preventDefault()
      firstElement?.focus()
    }
  }, [])

  // アニメーションとライフサイクル管理
  useEffect(() => {
    // cleanup 内で instanceRef.current が変わる問題を避けるため値を退避する
    const instance = instanceRef.current
    if (isOpen) {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current)
        closeTimeoutRef.current = null
      }
      if (!wasOpenRef.current) {
        previousActiveElement.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        wasOpenRef.current = true
        modalStack.push(instance)
      }
      requestAnimationFrame(() => {
        setShouldRender(true)
        setIsAnimating(true)
      })

      // スクロールバー幅を計算してレイアウトシフト（ガタつき）を防止
      const scrollBarWidth = window.innerWidth - document.documentElement.clientWidth
      document.body.style.paddingRight = `${scrollBarWidth}px`
      document.body.style.overflow = 'hidden'
      document.addEventListener('keydown', handleEscape)
      document.addEventListener('keydown', handleTab)

      // 最初のフォーカス可能要素へフォーカス
      focusTimeoutRef.current = setTimeout(() => {
        const firstFocusable = initialFocusRef?.current ?? modalRef.current?.querySelector(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        ) as HTMLElement | null
        firstFocusable?.focus()
      }, 100)
    } else {
      if (focusTimeoutRef.current) {
        clearTimeout(focusTimeoutRef.current)
        focusTimeoutRef.current = null
      }
      requestAnimationFrame(() => {
        setIsAnimating(false)
      })
      wasOpenRef.current = false
      const stackIndex = modalStack.indexOf(instance)
      if (stackIndex !== -1) modalStack.splice(stackIndex, 1)
      closeTimeoutRef.current = setTimeout(() => {
        setShouldRender(false)
        document.body.style.overflow = ''
        document.body.style.paddingRight = ''
        if (previousActiveElement.current?.isConnected) previousActiveElement.current.focus()
        previousActiveElement.current = null
      }, 150)
    }

    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current)
        closeTimeoutRef.current = null
      }
      if (focusTimeoutRef.current) {
        clearTimeout(focusTimeoutRef.current)
        focusTimeoutRef.current = null
      }
      const stackIndex = modalStack.indexOf(instance)
      if (stackIndex !== -1) modalStack.splice(stackIndex, 1)
      document.removeEventListener('keydown', handleEscape)
      document.removeEventListener('keydown', handleTab)
      document.body.style.overflow = ''
      document.body.style.paddingRight = ''
    }
  }, [isOpen, handleEscape, handleTab, initialFocusRef])

  if (!mounted) return null
  if (!shouldRender && !isOpen) return null

  const modalContent = (
    <div
      className={`fixed inset-0 ${centered ? 'flex items-center justify-center' : ''} ${
        scrollBehavior === 'outside' ? 'overflow-y-auto' : ''
      }`}
      style={{ zIndex: 99999 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-title' : undefined}
      aria-describedby={description ? 'modal-description' : undefined}
    >
      {/* 背景のオーバーレイ */}
      <div
        className={`fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-200 ${
          isAnimating ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-hidden="true"
      />

      {/* モーダル全体のコンテナ */}
      <div
        className={`${scrollBehavior === 'outside' ? 'min-h-full py-4 md:py-8' : ''} ${
          centered ? '' : 'pt-8 md:pt-16'
        } px-2 md:px-4 w-full flex items-start md:items-center justify-center pointer-events-none pt-4 md:pt-0 overflow-y-auto overscroll-contain`}
        style={{ maxHeight: '100vh' }}
      >
        {/* ビンテージスタイルのモーダルコンテンツ */}
        <div
          ref={modalRef}
          style={{
            background: variant === 'music' ? '#FFFFFF' : '#FFF9F3',
            border: variant === 'music' ? '2px solid var(--music-border)/70' : '3px solid #D4B08C',
            borderRadius: '16px',
            boxShadow: variant === 'music' ? '0 12px 30px rgba(133, 77, 39, 0.18)' : '8px 8px 0 #D4B08C',
            maxHeight: '92dvh',
            overflow: 'hidden',
            display: size === 'widescreen' ? 'flex' : undefined,
            flexDirection: size === 'widescreen' ? 'column' : undefined,
            marginTop: '8px',
            marginBottom: '8px',
          }}
          className={`
            relative w-full ${sizeClasses[size]} ${variant === 'music' ? 'rounded-xl' : ''}
            ${size === 'widescreen' ? 'md:min-h-[580px]' : ''}
            pointer-events-auto
            motion-safe:transition motion-safe:duration-300 motion-safe:ease-out motion-reduce:transition-opacity motion-reduce:duration-150
            ${isAnimating ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-[0.98] translate-y-3'}
          `}
          onClick={(e) => e.stopPropagation()}
        >
          {/* ヘッダー */}
          {(title || showCloseButton) && (
            <div 
              className={`p-3.5 sm:p-5 flex justify-between items-center border-b-2 ${variant === 'music' ? 'border-[var(--music-border)]/50' : 'border-[#D4B08C]'}`}
            >
              <div className="min-w-0">
                {title && (
                  <h2
                    id="modal-title"
                    className={`m-0 text-[1.35rem] font-bold text-wrap-balance ${variant === 'music' ? 'font-body text-[var(--music-text)]' : 'font-heading text-[#854D27]'} ${titleClassName ?? ''}`}
                  >
                    {title}
                  </h2>
                )}
                {description && (
                  <p
                    id="modal-description"
                    className={`mt-1 text-[0.85rem] ${variant === 'music' ? 'text-[var(--music-text-muted)] font-body' : 'text-[#854D27]/70'} ${descriptionClassName ?? ''}`}
                  >
                    {description}
                  </p>
                )}
              </div>
              {showCloseButton && (
                <button
                  onClick={onClose}
                  className={`p-1.5 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer active:scale-[0.96] transition rounded-lg focus-visible:ring-2 motion-reduce:active:scale-100 ${
                    variant === 'music'
                      ? 'text-[var(--music-text-muted)] hover:bg-[var(--music-surface)] hover:text-[var(--music-text)] focus-visible:ring-[var(--music-accent)]'
                      : 'text-[#854D27] hover:bg-[#F3E5D8] focus-visible:ring-[#854D27]'
                  }`}
                  aria-label={t('close')}
                >
                  <Icon name="X" size={22} className={variant === 'music' ? 'text-[var(--music-text-muted)]' : 'text-[#854D27]'} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* 本文 */}
          <div
            style={{ 
              flex: (size === 'widescreen' || size === 'full') ? 1 : undefined,
              minHeight: (size === 'widescreen' || size === 'full') ? 0 : undefined,
            }}
            className={`p-3 sm:p-5 ${scrollBehavior === 'inside' && size !== 'widescreen' && size !== 'full' ? 'max-h-[60vh] overflow-y-auto overscroll-contain' : 'max-h-[82vh] overflow-y-auto overscroll-contain'}`}
          >
            {children}
          </div>

          {/* フッター */}
          {footer && (
            <div 
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '12px',
                padding: '20px',
                borderTop: '2px solid #D4B08C',
                background: 'rgba(212, 176, 140, 0.1)',
              }}
            >
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  )

  // モーダルを document.body にポータルとして描画
  return createPortal(modalContent, document.body)
}

// 確認用モーダルコンポーネント
interface ConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: 'danger' | 'warning' | 'info'
  isLoading?: boolean
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  variant = 'danger',
  isLoading = false,
}: ConfirmModalProps) {
  const { t } = useLanguage()
  const resolvedConfirmText = confirmText ?? t('confirm')
  const resolvedCancelText = cancelText ?? t('cancel')
  // 和風パレットに統一（コントラストは別途測定済み）
  const variantStyles = {
    danger: {
      icon: <Icon name="AlertTriangle" size={24} className="text-[#B42318]" aria-hidden="true" />,
      iconBg: 'bg-[#FDECEA] border-2 border-[#B42318]',
      confirmClass: 'bg-[#B42318] hover:bg-[#9A1D14] focus-visible:ring-[#B42318]',
    },
    warning: {
      icon: <Icon name="AlertTriangle" size={24} className="text-[#B54708]" aria-hidden="true" />,
      iconBg: 'bg-[#FFF4E5] border-2 border-[#B54708]',
      confirmClass: 'bg-[#B54708] hover:bg-[#9A3C06] focus-visible:ring-[#B54708]',
    },
    info: {
      icon: <Icon name="Info" size={24} className="text-[#854D27]" aria-hidden="true" />,
      iconBg: 'bg-[#F3E5D8] border-2 border-[#854D27]',
      confirmClass: 'bg-[#854D27] hover:bg-[#6D3D1E] focus-visible:ring-[#854D27]',
    },
  }

  const style = variantStyles[variant]

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm" showCloseButton={false}>
      <div className="text-center">
        <div className={`w-14 h-14 rounded-full ${style.iconBg} flex items-center justify-center mx-auto mb-4`}>
          {style.icon}
        </div>
        <h3 className="text-lg font-bold text-[#854D27] mb-2 font-heading text-wrap-balance">{title}</h3>
        <p className="text-[#5C4633] text-sm mb-6 leading-relaxed font-body">{message}</p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="flex-1 px-4 py-2.5 min-h-[44px] bg-[#FFF9F3] hover:bg-[#FAF0E6] text-[#854D27] border-2 border-[#D4B08C] rounded-xl font-semibold transition active:scale-[0.96] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#854D27] motion-reduce:active:scale-100"
          >
            {resolvedCancelText}
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className={`flex-1 px-4 py-2.5 min-h-[44px] ${style.confirmClass} text-[#FFF9F3] rounded-xl font-semibold transition active:scale-[0.96] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 motion-reduce:active:scale-100`}
          >
            {isLoading && (
              <Icon name="LoaderCircle" size={16} className="animate-spin" aria-hidden="true" />
            )}
            {resolvedConfirmText}
          </button>
        </div>
      </div>
    </Modal>
  )
}
