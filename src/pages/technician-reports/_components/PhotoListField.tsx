import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { Plus, X, Camera, ImageOff } from "lucide-react";
import { Input } from "@/components/ui/input.tsx";
import { Button, buttonVariants } from "@/components/ui/button.tsx";
import { Label } from "@/components/ui/label.tsx";
import { AuthenticatedImage } from "@/components/shared/AuthenticatedImage.tsx";
import { cn } from "@/lib/utils.ts";
import { useUploadPhoto, photoUrl } from "@/api/storage.ts";
import type { Photo } from "@/api/technician-reports.ts";
import { ApiError } from "@/api/client.ts";

// [Photo upload -- item 4] Reuses the SAME upload infrastructure
// PhotoCaptureField already uses for Attendance/Job Check-in/Check-out
// evidence (POST /storage/uploads -> StorageService, category
// "technician-report") -- not a second storage system, and not a
// paste-a-URL text field anymore. Each row uploads immediately on file
// selection; `photo.url` is stamped with the server-resolved
// GET /storage/files/:key URL once the upload succeeds (the report's
// `photos` column stays a plain {url, caption}[] jsonb array -- no schema
// change -- so nothing downstream that already renders `photo.url` as an
// <img src> needs to change either).
export function PhotoListField({ value, onChange, employeeId }: { value: Photo[]; onChange: (photos: Photo[]) => void; employeeId: string | undefined }) {
  const upload = useUploadPhoto();
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [errorIndex, setErrorIndex] = useState<number | null>(null);

  const updateCaption = (i: number, caption: string) => onChange(value.map((p, idx) => (idx === i ? { ...p, caption } : p)));
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i));
  const addSlot = () => onChange([...value, { url: "", caption: "" }]);

  const handleFile = async (i: number, file: File) => {
    if (!employeeId) {
      toast.error("No employee profile linked to this user -- can't attach a photo yet.");
      return;
    }
    setUploadingIndex(i);
    setErrorIndex(null);
    try {
      const result = await upload.mutateAsync({ file, category: "technician-report", employeeId });
      const url = photoUrl(result.storageKey);
      onChange(value.map((p, idx) => (idx === i ? { ...p, url: url ?? "" } : p)));
      toast.success("Photo uploaded");
    } catch (err) {
      setErrorIndex(i);
      toast.error(err instanceof ApiError ? err.message : "Failed to upload photo");
    } finally {
      setUploadingIndex(null);
    }
  };

  const handleInputChange = (i: number) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the exact same file next time
    if (file) void handleFile(i, file);
  };

  const isBusy = uploadingIndex !== null;

  return (
    <div className="space-y-2">
      <Label>Photos</Label>
      {value.map((photo, i) => {
        const isUploadingThis = uploadingIndex === i;
        return (
          <div key={i} className="flex items-center gap-2">
            {photo.url ? (
              <AuthenticatedImage src={photo.url} alt="Evidence" className="h-11 w-11 rounded-md object-cover border shrink-0" />
            ) : (
              <div className="h-11 w-11 rounded-md border border-dashed flex items-center justify-center text-muted-foreground shrink-0">
                <ImageOff className="w-4 h-4" />
              </div>
            )}
            <label
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "shrink-0",
                (isBusy && !isUploadingThis) && "pointer-events-none opacity-50",
              )}
            >
              <Camera className="w-3.5 h-3.5" />
              {isUploadingThis ? "Uploading..." : photo.url ? "Replace" : "Upload"}
              <input type="file" accept="image/*" capture="environment" className="hidden" disabled={isBusy} onChange={handleInputChange(i)} />
            </label>
            <Input placeholder="Caption (optional)" value={photo.caption ?? ""} onChange={(e) => updateCaption(i, e.target.value)} className="flex-1" />
            <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(i)} disabled={isUploadingThis}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        );
      })}
      {errorIndex !== null && <p className="text-xs text-destructive">Upload failed for one photo -- try again or remove it.</p>}
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={addSlot} disabled={isBusy}>
        <Plus className="w-3.5 h-3.5" />
        Add Photo
      </Button>
    </div>
  );
}
