import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { Camera, ImageOff, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button.tsx";
import { Label } from "@/components/ui/label.tsx";
import { cn } from "@/lib/utils.ts";
import { useUploadPhoto, loadSamplePhotoFile, photoUrl, type StorageCategory } from "@/api/storage.ts";
import { ApiError } from "@/api/client.ts";

// Shared photo-evidence widget for both attendance concepts this app
// tracks: Employee Attendance (AttendanceClockCard, category="attendance")
// and Technician Job Check-in/Check-out (CheckInDialog/CheckOutDialog,
// category="job-checkin"/"job-checkout"). Uploads immediately on selection
// (via POST /storage/uploads) and reports back the server-issued storageKey
// -- the caller passes that key into its own check-in/check-out/clock-event
// mutation exactly like any other field, never handling file bytes itself.
export function PhotoCaptureField({
  employeeId,
  category,
  storageKey,
  onChange,
}: {
  employeeId: string;
  category: StorageCategory;
  storageKey: string | null;
  onChange: (storageKey: string | null) => void;
}) {
  const upload = useUploadPhoto();
  const [loadingSample, setLoadingSample] = useState(false);

  const handleFile = async (file: File) => {
    try {
      const result = await upload.mutateAsync({ file, category, employeeId });
      onChange(result.storageKey);
      toast.success("Photo attached");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to upload photo");
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the exact same file next time
    if (file) void handleFile(file);
  };

  const handleUseSample = async () => {
    setLoadingSample(true);
    try {
      const file = await loadSamplePhotoFile();
      await handleFile(file);
    } finally {
      setLoadingSample(false);
    }
  };

  const isBusy = upload.isPending || loadingSample;
  const url = photoUrl(storageKey);

  return (
    <div className="space-y-1.5">
      <Label>Photo evidence</Label>
      <div className="flex items-center gap-3">
        {url ? (
          <img src={url} alt="Evidence" className="h-14 w-14 rounded-md object-cover border" />
        ) : (
          <div className="h-14 w-14 rounded-md border border-dashed flex items-center justify-center text-muted-foreground">
            <ImageOff className="w-5 h-5" />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          {/* A <label> wrapping a hidden <input type="file"> is a plain,
              native way to make the whole label clickable to open the file
              picker -- no ref/click-forwarding needed. */}
          <label
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), isBusy && "pointer-events-none opacity-50")}
          >
            <Camera className="w-4 h-4" />
            {isBusy ? "Uploading..." : url ? "Retake Photo" : "Take / Choose Photo"}
            <input type="file" accept="image/*" capture="environment" className="hidden" disabled={isBusy} onChange={handleInputChange} />
          </label>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={isBusy} onClick={handleUseSample} className="text-xs h-7 px-2">
              Use sample photo (dev)
            </Button>
            {url && (
              <Button type="button" variant="ghost" size="sm" disabled={isBusy} onClick={() => onChange(null)} className="text-xs h-7 px-2 gap-1">
                <X className="w-3 h-3" />
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
