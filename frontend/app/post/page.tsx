import { Suspense } from "react"
import PostDetailPage from "./post-detail"

export default function PostPage() {
  return (
    <Suspense fallback={<main className="container mx-auto px-4 pt-24">貼文載入中…</main>}>
      <PostDetailPage />
    </Suspense>
  )
}
