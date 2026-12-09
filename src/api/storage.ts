// Maps to /storage -- the evidence-photo upload/retrieval layer for
// Employee Attendance (hr.clock_attendance.selfie_storage_key) and
// Technician Job Check-in/Check-out (hr.work_sessions.check_in_selfie_storage_key /
// check_out_selfie_storage_key). Upload a File, get back a storageKey, pass
// that key into the existing check-in/check-out/clock mutations -- this
// module never talks to those tables directly.
import { useMutation } from "@tanstack/react-query";
import { apiClient, BASE_URL } from "./client.ts";

export type StorageCategory = "attendance" | "job-checkin" | "job-checkout" | "technician-report";

export type UploadPhotoInput = {
  file: File;
  category: StorageCategory;
  employeeId: string;
};

export type UploadPhotoResult = { storageKey: string };

export function useUploadPhoto() {
  return useMutation({
    mutationFn: ({ file, category, employeeId }: UploadPhotoInput) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", category);
      formData.append("employeeId", employeeId);
      return apiClient.upload<UploadPhotoResult>("/storage/uploads", formData);
    },
  });
}

// GET /storage/files/:key -- a plain, cacheable URL an <img src> can point
// at directly. Returns null for no key so callers can write
// `photoUrl(x.selfieStorageKey)` without a separate null check.
export function photoUrl(storageKey: string | null | undefined): string | null {
  if (!storageKey) return null;
  return `${BASE_URL}/storage/files/${storageKey}`;
}

// Fetches the bundled dev/test sample image (ems-frontend/src/img/sample_image.jpg)
// as a real File object -- used by the "Use sample photo" dev affordance on
// the Attendance/Job Check-in/Check-out dialogs (task requirement 6). Never
// touches an absolute filesystem path -- this is a normal Vite asset import,
// bundled and served like any other static asset.
export async function loadSamplePhotoFile(): Promise<File> {
  const module = await import("@/img/sample_image.jpg");
  const res = await fetch(module.default);
  const blob = await res.blob();
  return new File([blob], "sample_image.jpg", { type: blob.type || "image/jpeg" });
}
