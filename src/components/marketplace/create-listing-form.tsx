"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, LoaderCircle, MapPin, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY_NAMES } from "@/lib/categories";
import { getListingType, type ListingTypeKey } from "@/lib/listing-types";
import { formatPrice } from "@/lib/format";
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, compressImage, extensionFor } from "@/lib/image";
import { getSupabase, LISTING_IMAGES_BUCKET } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { LIMITS, isEmail } from "@/lib/validation";

type Fields = {
  title: string;
  category: string;
  price: string;
  location: string;
  email: string;
  description: string;
};

type Errors = Partial<Record<keyof Fields | "photo", string>>;

const INITIAL: Fields = {
  title: "",
  category: "",
  price: "",
  location: "Palo Alto, CA",
  email: "",
  description: "",
};

export function CreateListingForm({ type = "item" }: { type?: ListingTypeKey }) {
  const listingType = getListingType(type);
  const categoryOptions = listingType.categories ?? CATEGORY_NAMES;
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fields, setFields] = useState<Fields>(() => ({
    ...INITIAL,
    category: listingType.defaultCategory ?? "",
  }));
  const [selected, setSelected] = useState<{ file: File; url: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState<"idle" | "uploading" | "saving">("idle");
  const photo = selected?.file ?? null;
  const preview = selected?.url ?? null;

  /** Swap the selected photo, releasing the previous preview's object URL. */
  function setPhoto(file: File | null) {
    if (selected) URL.revokeObjectURL(selected.url);
    setSelected(file ? { file, url: URL.createObjectURL(file) } : null);
  }

  function set<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function pickFile(file: File | undefined | null) {
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setErrors((e) => ({ ...e, photo: "Please choose a JPEG, PNG, WebP or GIF image." }));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES * 4) {
      setErrors((e) => ({ ...e, photo: "That image is too large (max 20MB before compression)." }));
      return;
    }
    setErrors((e) => ({ ...e, photo: undefined }));
    setPhoto(file);
  }

  function validate(): Errors {
    const e: Errors = {};
    if (!photo) e.photo = "Add a photo of your item.";
    if (!fields.title.trim()) e.title = "Title is required.";
    if (!fields.category) e.category = "Choose a category.";
    const price = Number(fields.price);
    if (fields.price.trim() === "" || !Number.isFinite(price) || price < 0)
      e.price = "Enter a price (0 for free).";
    else if (price > LIMITS.maxPrice) e.price = "Price is too large.";
    if (!isEmail(fields.email)) e.email = "Enter a valid email address.";
    return e;
  }

  async function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error("Please fix the highlighted fields.");
      return;
    }

    try {
      // 1) Upload the photo straight to Supabase Storage.
      setStep("uploading");
      const file = await compressImage(photo!);
      if (file.size > MAX_UPLOAD_BYTES) {
        throw new Error("Photo is larger than 5MB even after compression. Try a smaller image.");
      }
      const path = `listings/${crypto.randomUUID()}.${extensionFor(file)}`;
      const supabase = getSupabase();
      const { error: uploadError } = await supabase.storage
        .from(LISTING_IMAGES_BUCKET)
        .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
      if (uploadError) throw new Error(`Photo upload failed: ${uploadError.message}`);
      const { data: publicUrl } = supabase.storage.from(LISTING_IMAGES_BUCKET).getPublicUrl(path);

      // 2) Save the listing through our API (validated on the server).
      setStep("saving");
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: fields.title,
          description: fields.description,
          price: Number(fields.price),
          category: fields.category,
          seller_email: fields.email,
          location: fields.location,
          image_url: publicUrl.publicUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save the listing.");

      toast.success("Your listing is live!");
      router.push(`/item/${data.listing.id}`);
      router.refresh();
    } catch (err) {
      setStep("idle");
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  const busy = step !== "idle";
  const priceNumber = Number(fields.price);
  const priceValid =
    fields.price.trim() !== "" && Number.isFinite(priceNumber) && priceNumber >= 0;
  const priceLabel = priceValid ? formatPrice(priceNumber) : "Price";

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Form */}
      <form
        onSubmit={onSubmit}
        noValidate
        className="w-full shrink-0 border-r bg-white lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:w-[380px] lg:overflow-y-auto xl:w-[420px]"
      >
        <div className="space-y-4 p-4 sm:p-5">
          <div>
            <Link
              href="/create"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-4" /> Choose listing type
            </Link>
            <h1 className="mt-1 text-2xl font-bold">{listingType.title}</h1>
            <p className="text-sm text-muted-foreground">
              Fill in the details. Fields marked * are required.
            </p>
          </div>

          {/* Photo */}
          <div className="space-y-1.5">
            <Label>Photo *</Label>
            {preview ? (
              <div className="relative overflow-hidden rounded-lg border bg-secondary">
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                <img src={preview} alt="Selected photo" className="aspect-[4/3] w-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setPhoto(null);
                    if (fileInput.current) fileInput.current.value = "";
                  }}
                  className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white"
                  aria-label="Remove photo"
                  disabled={busy}
                >
                  <X className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="absolute bottom-2 left-2 rounded-md bg-white/90 px-2.5 py-1 text-xs font-semibold shadow hover:bg-white"
                  disabled={busy}
                >
                  Change photo
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  pickFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed bg-secondary/40 text-center transition-colors hover:bg-secondary/80",
                  dragging && "border-primary bg-accent",
                  errors.photo && "border-destructive"
                )}
              >
                <span className="flex size-11 items-center justify-center rounded-full bg-secondary">
                  <ImagePlus className="size-5" />
                </span>
                <span className="font-semibold">Add photo</span>
                <span className="text-xs text-muted-foreground">
                  or drag and drop · JPEG, PNG, WebP or GIF
                </span>
              </button>
            )}
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(",")}
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            <FieldError message={errors.photo} />
          </div>

          <Field label="Title *" htmlFor="title" error={errors.title}>
            <Input
              id="title"
              placeholder={listingType.titlePlaceholder}
              value={fields.title}
              maxLength={LIMITS.title}
              onChange={(e) => set("title", e.target.value)}
              aria-invalid={!!errors.title}
              className="h-10"
            />
          </Field>

          <Field label="Category *" htmlFor="category" error={errors.category}>
            <Select
              value={fields.category || null}
              onValueChange={(v) => set("category", (v as string | null) ?? "")}
            >
              <SelectTrigger
                id="category"
                className="h-10! w-full"
                aria-invalid={!!errors.category}
              >
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {categoryOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Price (USD) *" htmlFor="price" error={errors.price}>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                $
              </span>
              <Input
                id="price"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                placeholder="0.00"
                value={fields.price}
                onChange={(e) => set("price", e.target.value)}
                aria-invalid={!!errors.price}
                className="h-10 pl-6"
              />
            </div>
          </Field>

          <Field label="Location" htmlFor="location">
            <Input
              id="location"
              value={fields.location}
              maxLength={LIMITS.location}
              onChange={(e) => set("location", e.target.value)}
              className="h-10"
            />
          </Field>

          <Field label="Contact email *" htmlFor="email" error={errors.email}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@email.com"
              value={fields.email}
              maxLength={LIMITS.email}
              onChange={(e) => set("email", e.target.value)}
              aria-invalid={!!errors.email}
              className="h-10"
            />
          </Field>

          <Field label="Description" htmlFor="description">
            <Textarea
              id="description"
              rows={5}
              placeholder={listingType.descriptionPlaceholder}
              value={fields.description}
              maxLength={LIMITS.description}
              onChange={(e) => set("description", e.target.value)}
              className="resize-y"
            />
          </Field>

          <Button type="submit" disabled={busy} className="h-10 w-full text-[15px] font-semibold">
            {busy ? (
              <>
                <LoaderCircle className="size-4 animate-spin" />
                {step === "uploading" ? "Uploading photo…" : "Publishing…"}
              </>
            ) : (
              "Publish listing"
            )}
          </Button>
        </div>
      </form>

      {/* Live preview */}
      <section className="flex flex-1 flex-col p-4 sm:p-6" aria-label="Listing preview">
        <h2 className="mb-3 text-lg font-semibold">Preview</h2>
        <div className="flex flex-1 flex-col overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5 xl:flex-row">
          <div className="relative flex aspect-[4/3] items-center justify-center bg-neutral-100 xl:aspect-auto xl:min-h-[480px] xl:flex-1">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
              <img src={preview} alt="" className="absolute inset-0 h-full w-full object-contain" />
            ) : (
              <div className="text-center text-muted-foreground">
                <ImagePlus className="mx-auto size-10" />
                <p className="mt-2 text-sm">Your listing preview</p>
                <p className="text-xs">As you create your listing, you can preview how it will appear to others.</p>
              </div>
            )}
          </div>
          <div className="space-y-3 p-5 xl:w-[340px]">
            <p className={cn("text-2xl font-bold break-words", !fields.title && "text-muted-foreground")}>
              {fields.title || "Title"}
            </p>
            <p className={cn("text-lg font-semibold", !priceValid && "text-muted-foreground")}>
              {priceLabel}
            </p>
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-4" /> Listed just now in {fields.location || "Palo Alto, CA"}
            </p>
            {fields.category ? (
              <span className="inline-block rounded-md bg-secondary px-2 py-0.5 text-xs font-medium">
                {fields.category}
              </span>
            ) : null}
            <div className="border-t pt-3">
              <p className="font-semibold">Details</p>
              <p
                className={cn(
                  "mt-1 text-sm whitespace-pre-line break-words",
                  !fields.description && "text-muted-foreground"
                )}
              >
                {fields.description || "Description will appear here."}
              </p>
            </div>
            <div className="border-t pt-3">
              <p className="font-semibold">Seller information</p>
              <p className="mt-1 truncate text-sm text-primary">{fields.email || "seller@email.com"}</p>
            </div>
            <Button type="button" disabled className="w-full">
              Message Seller
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      <FieldError message={error} />
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}
