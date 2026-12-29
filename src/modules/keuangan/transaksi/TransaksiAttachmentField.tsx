import { ExternalLink, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatFileSize } from "@/lib/format";

/** File picker and preview/detach control for transaction receipt attachments. */
export function TransaksiAttachmentField({
  selectedFile,
  existingFileId,
  existingFileName,
  onSelectFile,
  onDetachExisting,
}: {
  selectedFile: File | null;
  existingFileId: string | null;
  existingFileName: string | null;
  onSelectFile: (file: File | null) => void;
  onDetachExisting: () => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor="tx-file">Bukti / Kwitansi (Opsional)</FieldLabel>
      <Input
        id="tx-file"
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf,.docx,.xlsx"
        onChange={(e) => onSelectFile(e.target.files?.[0] ?? null)}
      />
      {selectedFile ? (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Upload className="size-3 shrink-0" />
          {selectedFile.name} ({formatFileSize(selectedFile.size)})
        </p>
      ) : (
        existingFileId && (
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <a
              href={`/api/files/${existingFileId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <ExternalLink className="size-3 shrink-0" />
              {existingFileName ?? "Lihat bukti terlampir"}
            </a>
            <Button
              type="button"
              variant="link"
              size="xs"
              className="h-auto p-0 text-destructive"
              onClick={onDetachExisting}
            >
              Lepas berkas
            </Button>
          </div>
        )
      )}
    </Field>
  );
}
