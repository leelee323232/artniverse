"use client"

import Link from "next/link"
import axios from "axios"
import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Navigation } from "@/components/navigation"
import { UniverseBackground } from "@/components/universe-background"
import { PostCard } from "@/components/posts/PostCard"
import { Button } from "@/components/ui/button"
import { fetchPost, postError, type PublicPost } from "@/lib/posts/api"

export default function PostDetailPage() {
  const id = useSearchParams().get("id") ?? ""
  const [post, setPost] = useState<PublicPost | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState("")
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setPost(null); setNotFound(false); setError("")
    if (!/^\d+$/.test(id)) { setNotFound(true); setLoading(false); return () => controller.abort() }
    fetchPost(id, controller.signal)
      .then(data => { if (!controller.signal.aborted) setPost(data) })
      .catch(e => {
        if (controller.signal.aborted) return
        if (axios.isAxiosError(e) && e.response?.status === 404) setNotFound(true)
        else setError(postError(e))
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [id, reload])

  return (
    <div className="relative min-h-screen">
      <UniverseBackground />
      <Navigation />
      <main className="container mx-auto max-w-2xl space-y-4 px-4 pb-20 pt-24">
        {loading && <p role="status">貼文載入中…</p>}
        {!loading && post && <PostCard post={post} />}
        {!loading && notFound && <p role="alert">找不到這篇貼文，可能已被刪除。</p>}
        {!loading && error && (
          <div role="alert" className="space-y-2">
            <p>{error}</p>
            <Button variant="outline" onClick={() => setReload(n => n + 1)}>重新載入</Button>
          </div>
        )}
        <Link href="/" className="block underline">返回首頁</Link>
      </main>
    </div>
  )
}
