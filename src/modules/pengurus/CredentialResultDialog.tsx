import { Check, Copy, MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/components/ui/toast";

export interface CredentialResult {
  title: string;
  name: string;
  email: string;
  temporaryPassword: string;
}

interface CredentialResultDialogProps {
  result: CredentialResult | null;
  mosqueName: string;
  onClose: () => void;
}

export function CredentialResultDialog({
  result,
  mosqueName,
  onClose,
}: CredentialResultDialogProps) {
  return (
    <Dialog
      open={result !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{result?.title}</DialogTitle>
          <DialogDescription>
            Salin dan kirimkan kredensial ini secara aman kepada {result?.name}. Password sementara
            tidak dapat dilihat lagi setelah jendela ini ditutup.
          </DialogDescription>
        </DialogHeader>
        <CredentialResultBody
          key={result ? result.temporaryPassword : "closed"}
          result={result}
          mosqueName={mosqueName}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}

function CredentialResultBody({ result, mosqueName, onClose }: CredentialResultDialogProps) {
  const [copiedField, setCopiedField] = useState<"password" | "message" | null>(null);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  if (!result) return null;

  const loginUrl = typeof window !== "undefined" ? `${window.location.origin}/login` : "/login";
  const shareText = `Assalamu'alaikum ${result.name}, berikut akun pengurus ${mosqueName}:\nEmail: ${result.email}\nPassword Sementara: ${result.temporaryPassword}\nLogin: ${loginUrl}\n\nMohon segera ganti password setelah berhasil masuk.`;

  async function handleCopy(text: string, target: "password" | "message") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(target);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopiedField(null), 2000);
      toast.add({
        type: "success",
        title: target === "password" ? "Password sementara disalin" : "Pesan kredensial disalin",
      });
    } catch {
      toast.add({
        type: "error",
        title:
          target === "password"
            ? "Gagal menyalin password sementara"
            : "Gagal menyalin pesan kredensial",
        description: "Salin kredensial secara manual dari kolom yang tersedia.",
      });
    }
  }

  return (
    <>
      <ScrollArea className="-mx-4 **:data-[slot=scroll-area-viewport]:max-h-[60vh]">
        <div className="px-4 pt-1 pb-6">
          <FieldSet className="min-w-0">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="cred-email">Email</FieldLabel>
                <Input id="cred-email" readOnly value={result.email} />
              </Field>
              <Field>
                <FieldLabel htmlFor="cred-pw">Password Sementara</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="cred-pw"
                    readOnly
                    className="font-mono"
                    value={result.temporaryPassword}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Salin password sementara"
                    onClick={() => void handleCopy(result.temporaryPassword, "password")}
                  >
                    {copiedField === "password" ? <Check /> : <Copy />}
                  </Button>
                </div>
              </Field>
            </FieldGroup>
          </FieldSet>
        </div>
      </ScrollArea>

      <DialogFooter className="flex-wrap gap-2 border-t pt-6">
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleCopy(shareText, "message")}
        >
          {copiedField === "message" ? (
            <Check data-icon="inline-start" />
          ) : (
            <Copy data-icon="inline-start" />
          )}
          <span>Salin Pesan</span>
        </Button>
        <Button
          variant="secondary"
          nativeButton={false}
          render={
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noreferrer"
            />
          }
        >
          <MessageCircle data-icon="inline-start" />
          <span>Kirim via WhatsApp</span>
        </Button>
        <Button className="px-6" onClick={onClose}>
          Selesai
        </Button>
      </DialogFooter>
    </>
  );
}
