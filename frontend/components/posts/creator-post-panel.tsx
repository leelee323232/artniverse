"use client";

import axios from "axios";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Image, Plus, Trash2 } from "lucide-react";
import { getToken } from "@/apis/client";
import { api } from "@/lib/api";
import { postCsrf, postError, type NewPost } from "@/lib/posts/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CreatorPostList } from "./creator-post-list";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const POST_IMAGE_ACCEPT = IMAGE_TYPES.join(",");

export function CreatorPostPanel({ authorName }: { authorName: string }) {
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [newPostContent, setNewPostContent] = useState("");
  const [newPostImages, setNewPostImages] = useState<File[]>([]);
  const [postImagePreviews, setPostImagePreviews] = useState<string[]>([]);
  const [postUploadError, setPostUploadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<NewPost | null>(null);
  const request = useRef<AbortController | null>(null);
  const uploaded = useRef(new Map<File, string>());
  const locked = saving || !!pending;

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    const urls = newPostImages.map(file => URL.createObjectURL(file));
    setPostImagePreviews(urls);
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [newPostImages]);

  function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (locked) return;
    if (newPostImages.length + files.length > 10) {
      setPostUploadError("每篇貼文最多 10 張圖片。");
      return;
    }
    if (files.some(file => !IMAGE_TYPES.includes(file.type) || !file.size || file.size > 5 * 1024 * 1024)) {
      setPostUploadError("請選擇 JPG、PNG、WebP 或 GIF，每張須大於 0 且最多 5 MB。");
      return;
    }
    setPostUploadError("");
    setNewPostImages(current => [...current, ...files]);
  }

  function removeImage(index: number) {
    uploaded.current.delete(newPostImages[index]);
    setNewPostImages(current => current.filter((_, i) => i !== index));
    setPostUploadError("");
  }

  async function handleCreatePost() {
    if (request.current || !newPostContent.trim()) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setSaving(true);
    setPostUploadError("");
    let submitted = false;
    try {
      if (!getToken()) await postCsrf(signal);
      let payload = pending;
      if (!payload) {
        const imagePaths: string[] = [];
        for (const file of newPostImages) {
          let path = uploaded.current.get(file);
          if (!path) {
            const form = new FormData();
            form.append("image", file);
            const { data } = await api.post<{ data: { path: string } }>("/api/v1/me/posts/images", form, { signal, timeout: 60000 });
            path = data.data.path;
            uploaded.current.set(file, path);
          }
          imagePaths.push(path);
        }
        payload = { requestKey: crypto.randomUUID(), content: newPostContent.trim(), imagePaths };
        setPending(payload);
      }
      submitted = true;
      await api.post("/api/v1/me/posts", payload, { signal, timeout: 30000 });
      if (signal.aborted) return;
      uploaded.current.clear();
      setPending(null);
      setNewPostContent("");
      setNewPostImages([]);
      setIsPostModalOpen(false);
      setRevision(value => value + 1);
    } catch (err) {
      if (signal.aborted) return;
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      // An auth or CSRF error on a retry doesn't resolve a previous timeout.
      const rejectedPayload = submitted && (status === 409 || status === 422);
      const uncertain = !rejectedPayload && (!!pending || (submitted && (!status || status >= 500 || status === 408)));
      if (!uncertain) setPending(null);
      if (submitted && status === 422) uploaded.current.clear();
      setPostUploadError(postError(err) + (uncertain ? " 請按「重試發佈」確認同一篇貼文的結果。" : ""));
    } finally {
      request.current = null;
      if (!signal.aborted) setSaving(false);
    }
  }

  return (
    <Card className="border-border/50 bg-card/30 p-6 backdrop-blur-sm">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">貼文牆</h2>
          <p className="text-sm text-muted-foreground">
            發佈創作動態與新品花絮到你的創作者個人頁。
          </p>
        </div>

        {/* 彈出式新貼文發佈視窗 */}
        <Dialog
          open={isPostModalOpen}
          onOpenChange={open => { if (!request.current) setIsPostModalOpen(open); }}
        >
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-primary to-secondary gap-1.5 shadow-lg shadow-primary/20">
              <Plus className="h-4 w-4" />
              發佈新貼文
            </Button>
          </DialogTrigger>

          <DialogContent className="overflow-hidden rounded-2xl border border-white/10 bg-[#101010] p-0 text-white shadow-2xl sm:max-w-xl">
            {/* Threads Header */}
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-5">
              <Button
                variant="ghost"
                disabled={saving}
                onClick={() => setIsPostModalOpen(false)}
                className="h-auto p-0 text-sm font-medium text-white/70 hover:bg-transparent hover:text-white"
              >
                取消
              </Button>

              <DialogTitle className="text-base font-semibold tracking-tight">新貼文</DialogTitle>
            </div>

            <div className="space-y-1 max-h-[60vh] overflow-y-auto px-0 py-2">
              {/* 創作者資訊 + 發文輸入 */}
              <div className="flex gap-4 px-5 pt-2">
                {/* 頭像 */}
                <div className="flex-shrink-0">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-base font-bold text-white shadow-md">
                    {authorName.slice(0, 1)}
                  </div>
                </div>

                {/* 右側內容 */}
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">
                      {authorName}
                    </span>

                  </div>

                  <Textarea
                    id="post-content"
                    aria-label="貼文內文"
                    placeholder="分享創作近況、作品故事或新品資訊…"
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    disabled={locked}
                    maxLength={500}
                    className="mt-3 min-h-[80px] resize-none border-0 bg-transparent p-0 text-lg leading-7 text-white shadow-none placeholder:text-white/35 focus-visible:ring-0 focus-visible:ring-offset-0"
                  />

                  <div className="mt-3 flex items-center gap-3">
                    <span className="text-xs text-white/35">
                      已選擇 {newPostImages.length} 張圖片
                    </span>

                    <span
                      className={`text-xs ${
                        newPostContent.length > 450
                          ? "text-yellow-400"
                          : "text-white/30"
                      }`}
                    >
                      {newPostContent.length}/500
                    </span>
                  </div>
                </div>
              </div>

              {/* 圖片上傳 */}
              <div className="space-y-1 px-5">
                <Input
                  id="creator-post-images"
                  type="file"
                  accept={POST_IMAGE_ACCEPT}
                  aria-label="上傳貼文圖片"
                  multiple
                  disabled={locked}
                  onChange={handleImageUpload}
                  className="peer sr-only"
                />

                <label
                  htmlFor="creator-post-images"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white peer-focus-visible:ring-2 peer-disabled:opacity-50"
                >
                  <Image className="h-5 w-5" />
                </label>

                <p className="py-2 text-xs text-white/50">圖片（選填）：最多 10 張，支援 JPG、PNG、WebP、GIF，每張上限 5 MB。</p>
                {postUploadError && <p role="alert" className="py-2 text-sm text-red-400">{postUploadError}</p>}
                {/* 圖片預覽 */}
                {newPostImages.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 overflow-hidden">
                    {newPostImages.map((_, index) => (
                      <div
                        key={index}
                        className="relative aspect-square overflow-hidden"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={postImagePreviews[index]}
                          alt={`預覽 ${index + 1}`}
                          className="h-full w-full object-cover"
                        />

                        <Button
                          disabled={locked}
                          type="button"
                          size="icon"
                          variant="destructive"
                          className="absolute right-2 top-2 h-7 w-7 rounded-full"
                          aria-label={`移除第 ${index + 1} 張圖片`}
                          onClick={() => removeImage(index)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <DialogFooter className="justify-end px-5 pb-2">
              <Button
                onClick={handleCreatePost}
                disabled={saving || !newPostContent.trim()}
                className="rounded-full bg-white px-6 text-black hover:bg-white/90"
              >
                {saving ? "發佈中…" : pending ? "重試發佈" : "發佈"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      {revision > 0 && <p role="status" className="mb-4 text-sm text-muted-foreground">貼文已發佈。</p>}
      <CreatorPostList key={revision} />
    </Card>
  );
}
