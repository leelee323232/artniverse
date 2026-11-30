"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { postError, type PostPage } from "@/lib/posts/api";
import { PostCard } from "@/components/posts/PostCard";
import { Button } from "@/components/ui/button";

export function CreatorPostList({ creatorId }: { creatorId?: string }) {
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<PostPage | null>(null);
  const [error, setError] = useState("");
  const endpoint = creatorId === undefined
    ? "/api/v1/me/posts"
    : `/api/v1/creators/${encodeURIComponent(creatorId)}/posts`;

  useEffect(() => {
    const controller = new AbortController();
    void api.get<PostPage>(endpoint, {
      params: { page, per_page: 20 }, signal: controller.signal, timeout: 15000,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (page > data.meta.last_page) {
        setPage(Math.max(1, data.meta.last_page));
        return;
      }
      setResult(data);
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(postError(err));
    });
    return () => controller.abort();
  }, [endpoint, page, reload]);

  const changePage = (next: number) => {
    setResult(null);
    setPage(next);
  };
  if (error) return <div role="alert" className="space-y-2">
    <p className="text-destructive">{error}</p>
    <Button variant="outline" onClick={() => { setError(""); setReload(n => n + 1); }}>重新載入貼文</Button>
  </div>;
  if (!result) return <p role="status" className="py-6 text-muted-foreground">載入貼文中…</p>;
  if (result.data.length === 0) return (
    <p className="rounded-lg border border-dashed border-border/50 py-12 text-center text-muted-foreground">
      目前尚無貼文。
    </p>
  );
  return <div className="mx-auto max-w-2xl space-y-4">
    {result.data.map(post => <PostCard key={post.id} post={post} />)}
    {result.meta.last_page > 1 && <div className="flex items-center justify-center gap-4">
      <Button variant="outline" disabled={page <= 1} onClick={() => changePage(page - 1)}>上一頁</Button>
      <span>第 {page} / {result.meta.last_page} 頁</span>
      <Button variant="outline" disabled={page >= result.meta.last_page} onClick={() => changePage(page + 1)}>下一頁</Button>
    </div>}
  </div>;
}
