"use client"

import { useEffect, useState } from "react"
import Cropper, { type Area } from "react-easy-crop"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"

export function AvatarCropDialog({ file, busy, uploadError, onClose, onConfirm }: {
  file: File
  busy: boolean
  uploadError: string
  onClose: () => void
  onConfirm: (file: File) => Promise<void>
}) {
  const [source, setSource] = useState("")
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [cropArea, setCropArea] = useState<Area | null>(null)
  const [zoom, setZoom] = useState(1)
  const [error, setError] = useState("")
  const [exporting, setExporting] = useState(false)
  const locked = busy || exporting

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSource(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function confirm() {
    if (!cropArea || !source || locked) return
    setExporting(true)
    setError("")
    try {
      const image = new Image()
      image.src = source
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 512
      const context = canvas.getContext("2d")
      if (!context) throw new Error("canvas unavailable")
      context.drawImage(image, cropArea.x, cropArea.y, cropArea.width, cropArea.height, 0, 0, 512, 512)
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        (result) => result ? resolve(result) : reject(new Error("export failed")), "image/png",
      ))
      await onConfirm(new File([blob], "avatar.png", { type: "image/png" }))
    } catch {
      setError("無法處理圖片，請重新選擇圖片再試。")
    } finally {
      setExporting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !locked) onClose() }}>
      <DialogContent showCloseButton={!locked} className="max-h-[90dvh] overflow-y-auto rounded-2xl border-border/50 bg-card/95 backdrop-blur-md sm:max-w-sm data-[state=open]:animate-none data-[state=closed]:animate-none">
        <DialogTitle>調整大頭貼</DialogTitle>
        <DialogDescription>拖曳圖片調整中心，使用縮放選擇範圍。圓框內為頭像顯示區域。</DialogDescription>
        <div className="relative h-64 overflow-hidden rounded-lg bg-black/80" aria-label="大頭貼裁切區域">
          {source && <Cropper
            image={source}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            zoomWithScroll={false}
            onCropChange={(value) => { if (!locked) setCrop(value) }}
            onZoomChange={(value) => { if (!locked) setZoom(value) }}
            onCropAreaChange={(_, pixels) => setCropArea(pixels)}
            mediaProps={{ onError: () => setError("無法讀取這張圖片，請選擇其他圖片。") }}
          />}
          {locked && <div className="absolute inset-0 z-10" />}
        </div>
        <label className="space-y-2 text-sm">
          <span>縮放</span>
          <input type="range" min="1" max="3" step="0.01" value={zoom} disabled={locked || !cropArea}
            onChange={(event) => setZoom(Number(event.target.value))} className="block w-full accent-primary" />
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {uploadError && <p role="alert" className="text-sm text-destructive">{uploadError}</p>}
        <div className="flex justify-end gap-3">
          <Button variant="outline" disabled={locked} onClick={onClose}>取消</Button>
          <Button disabled={locked || !cropArea || !!error} onClick={confirm} className="bg-gradient-to-r from-primary to-secondary">
            {locked ? "處理中…" : "確認並上傳"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
