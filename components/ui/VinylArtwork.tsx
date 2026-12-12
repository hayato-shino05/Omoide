'use client'

import { Music } from 'lucide-react'

interface VinylArtworkProps {
  artworkUrl?: string | null
  isPlaying: boolean
  artworkFailed: boolean
  onArtworkError: () => void
  className?: string
}

// レコード盤＋トーンアーム。再生中のみ盤が回る（溝のずれで回転が読める）
export function VinylArtwork({ artworkUrl, isPlaying, artworkFailed, onArtworkError, className = '' }: VinylArtworkProps) {
  const showImage = !!artworkUrl && !artworkFailed

  return (
    <div className={`relative flex-shrink-0 ${className}`} aria-hidden="true">
      {/* レコード盤（アートワークの右に半分だけ覗く。回転マーカー付き） */}
      <span
        className={`absolute -right-[42%] top-1/2 z-0 block h-[92%] w-[92%] -translate-y-1/2 rounded-full border border-black/30 shadow-2xs ${
          isPlaying ? 'animate-vinyl-spin' : ''
        }`}
        style={{
          background:
            'repeating-radial-gradient(circle at 50% 50%, #1f1f1f 0 1px, #333 1px 2.5px)',
        }}
      >
        <span className="absolute inset-[34%] rounded-full bg-[#D95D39] border border-black/40 flex items-center justify-center">
          <span className="h-[28%] w-[28%] rounded-full bg-white/90 border border-black/20" />
        </span>
        {/* 回転が見えるマーカー（中心からずらした小さな点） */}
        <span className="absolute left-[18%] top-[30%] h-[8%] w-[8%] rounded-full bg-white/80" />
      </span>
      {/* ジャケット（盤の左側に重ねる） */}
      <div className="relative h-full w-full overflow-hidden rounded-xl border border-amber-950/10 bg-amber-50/50 flex items-center justify-center text-[#D95D39] shadow-inner">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={artworkUrl} alt="" className="h-full w-full object-cover" onError={onArtworkError} />
        ) : (
          <Music className="h-1/2 w-1/2 opacity-80" />
        )}
      </div>
    </div>
  )
}
