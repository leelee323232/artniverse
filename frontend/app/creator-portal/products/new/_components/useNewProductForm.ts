"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import {
  productSubmissionError,
  productSubmissionMayHaveSucceeded,
  submitProductSubmission,
  type ProductSubmission,
} from "@/lib/creator/product-submissions-api";
import { fetchCreatorTemplates, templateError, type StoredProductTemplate } from "@/lib/product-templates-api";
import { ProductMockups } from "./data/product-mockups";
import {
  type DesignImage,
  getEffectivePrintSize,
  getEffectiveScalePercent,
} from "./lib/print-size";

type ResizeHandle = "top-left" | "top-right" | "bottom-left" | "bottom-right";

interface ResizeState {
  imageId: string;
  handle: ResizeHandle;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
}

export function useNewProductForm() {
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const templateFileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  // Step management
  const [currentStep, setCurrentStep] = useState(1);

  // Scroll back to the top whenever the step changes so the user doesn't need
  // to manually scroll up after clicking "下一步" / "上一步".
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentStep]);

  // Product selection
  const [selectedProduct, setSelectedProduct] =
    useState<StoredProductTemplate | null>(null);
  const [customProductRequest, setCustomProductRequest] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [productTemplates, setProductTemplates] = useState<StoredProductTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templatesError, setTemplatesError] = useState("");
  const [templatesReload, setTemplatesReload] = useState(0);

  useEffect(() => {
    if (currentStep !== 1) return;
    const controller = new AbortController();
    setTemplatesLoading(true);
    setTemplatesError("");
    void fetchCreatorTemplates(controller.signal).then(templates => {
      if (controller.signal.aborted) return;
      setProductTemplates(templates);
      setSelectedProduct(current => current ? templates.find(template => template.id === current.id) ?? null : null);
    }).catch(error => {
      if (controller.signal.aborted) return;
      setProductTemplates([]);
      setSelectedProduct(null);
      setTemplatesError(templateError(error, "目前無法載入商品模板。"));
    }).finally(() => {
      if (!controller.signal.aborted) setTemplatesLoading(false);
    });
    return () => controller.abort();
  }, [currentStep, templatesReload]);

  // Zone selection
  const [activeZoneId, setActiveZoneId] = useState<string>("");

  // Multiple design uploads - organized by zone
  const [designImages, setDesignImages] = useState<DesignImage[]>([]);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [creatorTemplateFile, setCreatorTemplateFile] = useState<{
    name: string;
    size: number;
    url: string;
    file: File;
  } | null>(null);
  const [templateFileUploadError, setTemplateFileUploadError] = useState("");

  useEffect(() => {
    const url = creatorTemplateFile?.url;
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [creatorTemplateFile]);

  // Editor state
  const [editorZoom, setEditorZoom] = useState(100);
  const [editorTool, setEditorTool] = useState<"select" | "pan">("select");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [resizeState, setResizeState] = useState<ResizeState | null>(null);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  const [productName, setProductName] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [productNote, setProductNote] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submission, setSubmission] = useState<ProductSubmission | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [pendingBody, setPendingBody] = useState<FormData | null>(null);
  const submissionRequest = useRef<AbortController | null>(null);
  useEffect(() => () => submissionRequest.current?.abort(), []);

  // Set default zone when product is selected
  useEffect(() => {
    if (selectedProduct && selectedProduct.printZones.length > 0) {
      setActiveZoneId(selectedProduct.printZones[0].id);
    }
  }, [selectedProduct]);

  // Filter products by search query (matches Chinese or English name); empty query shows all
  const normalizedProductSearch = productSearch.trim().toLowerCase();
  const filteredProducts = normalizedProductSearch
    ? productTemplates.filter(
        (product) =>
          product.nameZh.toLowerCase().includes(normalizedProductSearch) ||
          product.name.toLowerCase().includes(normalizedProductSearch),
      )
    : productTemplates;

  // Get active zone
  const activeZone = selectedProduct?.printZones.find(
    (z) => z.id === activeZoneId,
  );

  // Get images for active zone
  const activeZoneImages = designImages.filter(
    (img) => img.zoneId === activeZoneId,
  );

  // Get selected image
  const selectedImage = designImages.find((img) => img.id === selectedImageId);

  // Calculate current print size (user-defined size takes priority over auto size)
  const currentPrintSize =
    selectedImage && activeZone
      ? getEffectivePrintSize(selectedImage, activeZone)
      : null;

  // Effective uniform scale (%) for the selected image, reflecting any manual size input
  const effectiveScalePercent =
    selectedImage && activeZone
      ? Math.round(getEffectiveScalePercent(selectedImage, activeZone))
      : (selectedImage?.scale ?? 100);

  // Local input state for the editable print size fields (kept as strings for smooth typing)
  const [printWidthInput, setPrintWidthInput] = useState("");
  const [printHeightInput, setPrintHeightInput] = useState("");
  const [rotationInput, setRotationInput] = useState("");

  // Sync the size inputs when the selection, zone, or auto scale changes.
  // (Editing the inputs updates customWidth/customHeight, which are NOT in the deps,
  //  so typing stays smooth; the scale slider clears custom sizes and re-syncs here.)
  useEffect(() => {
    if (selectedImage && activeZone) {
      const size = getEffectivePrintSize(selectedImage, activeZone);
      setPrintWidthInput(String(size.width));
      setPrintHeightInput(String(size.height));
    } else {
      setPrintWidthInput("");
      setPrintHeightInput("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedImageId, activeZoneId, selectedImage?.scale]);

  useEffect(() => {
    setRotationInput(selectedImage ? String(selectedImage.rotation) : "");
  }, [selectedImageId, selectedImage?.rotation]);

  // Update image properties
  const updateImage = (id: string, updates: Partial<DesignImage>) => {
    setDesignImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, ...updates } : img)),
    );
  };

  // Commit a manually-entered print size (in cm) onto the selected image
  const commitPrintSize = (widthStr: string, heightStr: string) => {
    if (!selectedImage || !activeZone) return;
    const w = parseFloat(widthStr);
    const h = parseFloat(heightStr);
    if (Number.isNaN(w) || Number.isNaN(h) || w <= 0 || h <= 0) return;
    updateImage(selectedImage.id, {
      customWidth: Math.round(w * 10) / 10,
      customHeight: Math.round(h * 10) / 10,
    });
  };

  const commitRotation = (rotationStr: string) => {
    if (!selectedImage) return;
    const rotation = Number(rotationStr);
    if (!Number.isFinite(rotation)) return;
    updateImage(selectedImage.id, { rotation });
  };

  // Check if print size exceeds max
  const isPrintSizeExceeded =
    currentPrintSize &&
    activeZone &&
    (currentPrintSize.width > activeZone.width ||
      currentPrintSize.height > activeZone.height);

  // Calculate total print area for cost calculation
  const getTotalPrintArea = useCallback(() => {
    if (!selectedProduct) return { width: 0, height: 0 };

    let maxWidth = 0;
    let maxHeight = 0;

    designImages.forEach((img) => {
      const zone = selectedProduct.printZones.find((z) => z.id === img.zoneId);
      if (zone) {
        const size = getEffectivePrintSize(img, zone);
        maxWidth = Math.max(maxWidth, size.width);
        maxHeight = Math.max(maxHeight, size.height);
      }
    });

    return { width: maxWidth, height: maxHeight };
  }, [designImages, selectedProduct]);

  // Calculate costs with new formula
  const calculateCosts = useCallback(() => {
    if (!selectedProduct) return null;

    const totalPrint = getTotalPrintArea();
    const baseCost = selectedProduct.baseCost; // 1. 產品基本成本
    const printingCost =
      totalPrint.width > 0 && totalPrint.height > 0
        ? Math.round(totalPrint.width * totalPrint.height * 0.5)
        : 0; // 2. 印刷費用

    const productionCost = baseCost + printingCost; // 生產成本 = 1 + 2
    const price = sellingPrice ? parseFloat(sellingPrice) : 0;
    // 4. 無備貨的自然流量訂單分潤 = (售價 - 生產成本) * 20%
    const passiveIncome =
      price > productionCost ? Math.round((price - productionCost) * 0.2) : 0;

    return {
      baseCost,
      printingCost,
      productionCost,
      passiveIncome,
      totalPrintWidth: totalPrint.width,
      totalPrintHeight: totalPrint.height,
    };
  }, [selectedProduct, getTotalPrintArea, sellingPrice]);

  const costs = calculateCosts();

  // Handle file upload - support multiple files
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !activeZoneId) return;

    const remainingSlots = Math.max(0, 10 - designImages.length);
    if (remainingSlots === 0) {
      alert("設計圖片最多可上傳 10 張");
      return;
    }
    const filesToUpload = Array.from(files).slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      alert(`設計圖片最多可上傳 10 張，這次僅加入前 ${remainingSlots} 張`);
    }

    filesToUpload.forEach((file) => {
      if (!file.type.includes("png")) {
        alert("請上傳PNG透明去背圖片");
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const newImage: DesignImage = {
          id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          url: event.target?.result as string,
          file,
          position: { x: 50, y: 50 },
          scale: 100,
          rotation: 0,
          zoneId: activeZoneId,
        };
        setDesignImages((prev) => [...prev, newImage]);
        setSelectedImageId(newImage.id);
      };
      reader.readAsDataURL(file);
    });

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleTemplateFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!extension || !["png", "ai", "psd", "stl"].includes(extension)) {
      setCreatorTemplateFile(null);
      setTemplateFileUploadError("請上傳 PNG、AI、PSD 或 STL 格式的刀模檔");
      return;
    }
    if (file.size === 0 || file.size > 20 * 1024 * 1024) {
      setCreatorTemplateFile(null);
      setTemplateFileUploadError("刀模檔案不可為空或超過 20MB");
      return;
    }

    setCreatorTemplateFile({
      name: file.name,
      size: file.size,
      url: URL.createObjectURL(file),
      file,
    });
    setTemplateFileUploadError("");
    if (templateFileInputRef.current) templateFileInputRef.current.value = "";
  };

  // Delete image
  const deleteImage = (id: string) => {
    setDesignImages((prev) => prev.filter((img) => img.id !== id));
    if (selectedImageId === id) {
      const remaining = designImages.filter((img) => img.id !== id);
      setSelectedImageId(remaining.length > 0 ? remaining[0].id : null);
    }
  };

  // Handle mouse down on image for dragging
  const handleImageMouseDown = (e: React.MouseEvent, imageId: string) => {
    if (editorTool !== "select") return;
    e.stopPropagation();
    e.preventDefault();

    setSelectedImageId(imageId);
    setIsDragging(true);

    const rect = editorRef.current?.getBoundingClientRect();
    if (!rect) return;

    const image = designImages.find((img) => img.id === imageId);
    if (!image) return;

    setDragStart({
      x: e.clientX - (image.position.x * rect.width) / 100,
      y: e.clientY - (image.position.y * rect.height) / 100,
    });
  };

  const handleResizeStart = (
    e: React.MouseEvent,
    imageId: string,
    handle: ResizeHandle,
  ) => {
    if (editorTool !== "select" || !activeZone) return;
    e.stopPropagation();
    e.preventDefault();

    const rect = editorRef.current?.getBoundingClientRect();
    const image = designImages.find((img) => img.id === imageId);
    if (!rect || !image) return;

    const size = getEffectivePrintSize(image, activeZone);
    setSelectedImageId(imageId);
    setIsDragging(false);
    setResizeState({
      imageId,
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startWidth: size.width,
      startHeight: size.height,
    });
  };

  // Handle mouse move for dragging or panning
  const handleEditorMouseMove = (e: React.MouseEvent) => {
    if (resizeState && activeZone && editorTool === "select") {
      const rect = editorRef.current?.getBoundingClientRect();
      if (!rect) return;

      const horizontalDirection = resizeState.handle.includes("left") ? -1 : 1;
      const verticalDirection = resizeState.handle.includes("top") ? -1 : 1;
      const widthDelta =
        ((e.clientX - resizeState.startX) / rect.width) *
        activeZone.width *
        horizontalDirection;
      const heightDelta =
        ((e.clientY - resizeState.startY) / rect.height) *
        activeZone.height *
        verticalDirection;
      const aspectRatio = resizeState.startWidth / resizeState.startHeight;
      const proposedWidth = resizeState.startWidth + widthDelta;
      const proposedHeight = resizeState.startHeight + heightDelta;
      const widthFromHeight = proposedHeight * aspectRatio;
      const useWidth = Math.abs(widthDelta) >= Math.abs(heightDelta);
      const maxWidth = Math.min(activeZone.width, activeZone.height * aspectRatio);
      const width = Math.max(
        0.1,
        Math.min(maxWidth, useWidth ? proposedWidth : widthFromHeight),
      );

      updateImage(resizeState.imageId, {
        customWidth: Math.round(width * 10) / 10,
        customHeight: Math.round((width / aspectRatio) * 10) / 10,
      });
    } else if (isDragging && selectedImageId && editorTool === "select") {
      const rect = editorRef.current?.getBoundingClientRect();
      if (!rect) return;

      const newX = Math.max(
        0,
        Math.min(100, ((e.clientX - dragStart.x) / rect.width) * 100),
      );
      const newY = Math.max(
        0,
        Math.min(100, ((e.clientY - dragStart.y) / rect.height) * 100),
      );

      updateImage(selectedImageId, { position: { x: newX, y: newY } });
    } else if (isPanning && editorTool === "pan") {
      const deltaX = e.clientX - panStart.x;
      const deltaY = e.clientY - panStart.y;
      setPanOffset({ x: deltaX, y: deltaY });
    }
  };

  // Handle mouse up
  const handleEditorMouseUp = () => {
    setIsDragging(false);
    setResizeState(null);
    setIsPanning(false);
  };

  // Handle pan start
  const handleEditorMouseDown = (e: React.MouseEvent) => {
    if (editorTool === "pan") {
      setIsPanning(true);
      setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
    }
  };

  // Reset editor view
  const resetEditorView = () => {
    setEditorZoom(100);
    setPanOffset({ x: 0, y: 0 });
  };

  // Reset selected image position
  const resetImagePosition = () => {
    if (selectedImageId) {
      updateImage(selectedImageId, {
        position: { x: 50, y: 50 },
        scale: 100,
        rotation: 0,
        customWidth: undefined,
        customHeight: undefined,
      });
    }
  };

  const allDesignsValid = creatorTemplateFile !== null && !templateFileUploadError;
  const canProceedToStep2 = selectedProduct
    ? !templatesLoading && !templatesError
    : customProductRequest.trim() !== "";
  const canProceedToStep3 = allDesignsValid;
  const price = Number(sellingPrice);
  const submitBlockers: string[] = [];
  if (!canProceedToStep2) submitBlockers.push("請選擇產品或填寫其他品項需求");
  if (!canProceedToStep3) submitBlockers.push("請上傳有效的刀模檔案");
  if (!productName.trim()) submitBlockers.push("請填寫產品名稱");
  if (productName.trim().length > 120) submitBlockers.push("產品名稱最多 120 字");
  if (productDescription.trim().length > 10000) submitBlockers.push("商品說明最多 10,000 字");
  if (productNote.trim().length > 5000) submitBlockers.push("商品備註最多 5,000 字");
  if (!selectedProduct && customProductRequest.trim().length > 5000) submitBlockers.push("自訂品項需求最多 5,000 字");
  if (!Number.isInteger(price) || price < 1 || price > 199999) {
    submitBlockers.push("請輸入 1 至 199,999 元的整數售價");
  }
  if (costs && Number.isFinite(price) && price > 0 && price < costs.productionCost) {
    submitBlockers.push(`售價不可低於生產成本（NT$ ${costs.productionCost}）`);
  }
  const canSubmit = submitBlockers.length === 0 && !submission;
  const submissionLocked = isSubmitting || pendingBody !== null || submission !== null;

  const handleSubmit = async () => {
    if (!canSubmit || submissionRequest.current || !creatorTemplateFile) return;

    const controller = new AbortController();
    submissionRequest.current = controller;
    setIsSubmitting(true);
    setSubmitError("");
    let body = pendingBody;

    try {
      if (!body) {
        const requestKey = crypto.randomUUID();
        body = new FormData();
        body.set("requestKey", requestKey);
        body.set("productType", "general");
        body.set("productName", productName.trim());
        body.set("productDescription", productDescription.trim());
        body.set("sellingPrice", String(price));
        body.set("productNote", productNote.trim());
        body.set("templateFile", creatorTemplateFile.file);
        if (selectedProduct) {
          body.set("selectedProductId", selectedProduct.id);
          body.set("selectedProductName", selectedProduct.nameZh);
        } else {
          body.set("customProductRequest", customProductRequest.trim());
        }
      }

      const result = await submitProductSubmission(body, controller.signal);
      if (controller.signal.aborted) return;
      setPendingBody(null);
      setSubmission(result);
      toast({ title: "已送出，等待審核", description: "產品開發申請已送出，審核結果會顯示在商品管理。" });
    } catch (error) {
      if (controller.signal.aborted) return;
      // Reuse the exact payload and key if an earlier attempt may have been saved.
      const retry = body !== null && (pendingBody !== null || productSubmissionMayHaveSucceeded(error));
      setPendingBody(retry ? body : null);
      const message = productSubmissionError(error) + (retry ? " 請按「重試送出」確認同一份申請。" : "");
      setSubmitError(message);
      toast({ title: retry ? "申請結果待確認" : "申請送出失敗", description: message, variant: "destructive" });
    } finally {
      submissionRequest.current = null;
      if (!controller.signal.aborted) setIsSubmitting(false);
    }
  };

  // Get product mockup component for active zone
  const getMockupComponent = (productId: string, zoneId: string) => {
    const productMockups = ProductMockups[productId];
    if (!productMockups) return null;
    return productMockups[zoneId] || null;
  };

  const ActiveMockup = selectedProduct
    ? getMockupComponent(selectedProduct.id, activeZoneId)
    : null;

  return {
    router,
    fileInputRef,
    templateFileInputRef,
    editorRef,
    currentStep,
    setCurrentStep,
    selectedProduct,
    setSelectedProduct,
    customProductRequest,
    setCustomProductRequest,
    showCustomInput,
    setShowCustomInput,
    productSearch,
    setProductSearch,
    activeZoneId,
    setActiveZoneId,
    designImages,
    setDesignImages,
    selectedImageId,
    setSelectedImageId,
    creatorTemplateFile,
    setCreatorTemplateFile,
    templateFileUploadError,
    editorZoom,
    setEditorZoom,
    editorTool,
    setEditorTool,
    isFullscreen,
    setIsFullscreen,
    panOffset,
    productName,
    setProductName,
    productDescription,
    setProductDescription,
    sellingPrice,
    setSellingPrice,
    productNote,
    setProductNote,
    isSubmitting,
    submission,
    submitError,
    submissionLocked,
    retryingSubmission: pendingBody !== null,
    normalizedProductSearch,
    filteredProducts,
    templatesLoading,
    templatesError,
    reloadTemplates: () => setTemplatesReload(value => value + 1),
    activeZone,
    activeZoneImages,
    selectedImage,
    currentPrintSize,
    effectiveScalePercent,
    printWidthInput,
    setPrintWidthInput,
    printHeightInput,
    setPrintHeightInput,
    rotationInput,
    setRotationInput,
    updateImage,
    commitPrintSize,
    commitRotation,
    isPrintSizeExceeded,
    costs,
    handleFileUpload,
    handleTemplateFileUpload,
    deleteImage,
    handleImageMouseDown,
    handleResizeStart,
    handleEditorMouseMove,
    handleEditorMouseUp,
    handleEditorMouseDown,
    resetEditorView,
    resetImagePosition,
    handleSubmit,
    allDesignsValid,
    canProceedToStep2,
    canProceedToStep3,
    canSubmit,
    submitBlockers,
    getMockupComponent,
    ActiveMockup,
  };
}

export type NewProductForm = ReturnType<typeof useNewProductForm>;
