"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { changeProfilePassword, passwordChangeError } from "@/lib/profile-api"

const fields = [
  { name: "currentPassword", label: "輸入舊密碼", autoComplete: "current-password" },
  { name: "newPassword", label: "輸入新密碼", autoComplete: "new-password" },
  { name: "confirmPassword", label: "再次輸入新密碼", autoComplete: "new-password" },
] as const

const emptyPasswords = { currentPassword: "", newPassword: "", confirmPassword: "" }

export function PasswordResetDialog() {
  const [open, setOpen] = useState(false)
  const [passwords, setPasswords] = useState(emptyPasswords)
  const [visible, setVisible] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<ReturnType<typeof passwordChangeError> | null>(null)
  const [saving, setSaving] = useState(false)
  const [changed, setChanged] = useState(false)
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  function changeOpen(nextOpen: boolean) {
    if (request.current) return
    setOpen(nextOpen)
    setPasswords(emptyPasswords)
    setVisible({})
    setError(null)
    setChanged(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current || changed) return
    setError(null)
    if ([...passwords.newPassword].length < 8) {
      setError({ field: "newPassword", message: "新密碼至少需要 8 個字元。" })
      return
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      setError({ field: "confirmPassword", message: "兩次輸入的新密碼不一致。" })
      return
    }

    const controller = new AbortController()
    request.current = controller
    setSaving(true)
    setVisible({})
    try {
      await changeProfilePassword(passwords, controller.signal)
      if (controller.signal.aborted) return
      setPasswords(emptyPasswords)
      setChanged(true)
    } catch (error) {
      if (!controller.signal.aborted) setError(passwordChangeError(error))
    } finally {
      request.current = null
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="bg-transparent">重設密碼</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border-border/50 bg-card/95 p-6 text-foreground backdrop-blur-md sm:max-w-sm">
        <DialogTitle className="text-xl font-semibold">變更密碼</DialogTitle>
        <DialogDescription className="sr-only">輸入舊密碼及新密碼，並再次確認新密碼。</DialogDescription>
        {changed ? (
          <div className="mt-2 space-y-4">
            <p role="status" className="text-sm text-foreground">密碼已變更成功。</p>
            <Button type="button" className="w-full" onClick={() => changeOpen(false)}>關閉</Button>
          </div>
        ) : <form onSubmit={handleSubmit} className="mt-2 space-y-4" aria-busy={saving}>
          {fields.map(({ name, label, autoComplete }) => (
            <div key={name} className="space-y-2">
              <Label htmlFor={`reset-${name}`} className="text-sm text-foreground">{label}</Label>
              <div className="relative">
                <Input
                  id={`reset-${name}`}
                  name={name}
                  type={visible[name] ? "text" : "password"}
                  autoComplete={autoComplete}
                  required
                  disabled={saving}
                  value={passwords[name]}
                  onChange={(event) => {
                    setPasswords({ ...passwords, [name]: event.target.value })
                    setError(null)
                  }}
                  placeholder="請輸入密碼"
                  aria-invalid={error?.field === name}
                  aria-describedby={error?.field === name ? "reset-password-error" : undefined}
                  className="h-10 bg-white/5 pr-10"
                />
                <button
                  type="button"
                  disabled={saving}
                  aria-label={`${visible[name] ? "隱藏" : "顯示"}${label.replace("輸入", "")}`}
                  aria-pressed={!!visible[name]}
                  onClick={() => setVisible({ ...visible, [name]: !visible[name] })}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {visible[name] ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
                </button>
              </div>
            </div>
          ))}
          {error && <p id="reset-password-error" role="alert" className="text-sm text-destructive">{error.message}</p>}
          <Button type="submit" disabled={saving} className="h-10 w-full bg-gradient-to-r from-primary to-secondary text-primary-foreground">
            {saving ? "送出中…" : "送出"}
          </Button>
        </form>}
      </DialogContent>
    </Dialog>
  )
}
