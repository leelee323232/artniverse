"use client"

import { useState, type FormEvent } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

const fields = [
  { name: "currentPassword", label: "輸入舊密碼", autoComplete: "current-password" },
  { name: "newPassword", label: "輸入新密碼", autoComplete: "new-password" },
  { name: "confirmPassword", label: "再次輸入新密碼", autoComplete: "new-password" },
] as const

export function PasswordResetDialog() {
  const [open, setOpen] = useState(false)
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" })
  const [visible, setVisible] = useState<Record<string, boolean>>({})
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen)
    setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" })
    setVisible({})
    setError("")
    setMessage("")
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setMessage("")
    if (passwords.newPassword !== passwords.confirmPassword) {
      setError("兩次輸入的新密碼不一致")
      return
    }
    // 僅提供表單介面；待後端接入密碼變更 API。
    setMessage("密碼變更功能尚未開放，目前未送出或變更密碼。")
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="bg-transparent">重設密碼</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border-border/50 bg-card/95 p-6 text-foreground backdrop-blur-md sm:max-w-sm">
        <DialogTitle className="text-xl font-semibold">變更密碼</DialogTitle>
        <DialogDescription className="sr-only">輸入舊密碼及新密碼，並再次確認新密碼。</DialogDescription>
        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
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
                  value={passwords[name]}
                  onChange={(event) => {
                    setPasswords({ ...passwords, [name]: event.target.value })
                    setError("")
                    setMessage("")
                  }}
                  placeholder="請輸入密碼"
                  aria-invalid={name === "confirmPassword" && !!error}
                  aria-describedby={name === "confirmPassword" && error ? "reset-password-error" : undefined}
                  className="h-10 bg-white/5 pr-10"
                />
                <button
                  type="button"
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
          {error && <p id="reset-password-error" role="alert" className="text-sm text-destructive">{error}</p>}
          {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
          <Button type="submit" className="h-10 w-full bg-gradient-to-r from-primary to-secondary text-primary-foreground">送出</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
