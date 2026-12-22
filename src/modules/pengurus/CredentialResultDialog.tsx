import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface CredentialResult {
  title: string;
  name: string;
  email: string;
  temporaryPassword: string;
}

interface CredentialResultDialogProps {
  result: CredentialResult | null;
  onClose: () => void;
}

export function CredentialResultDialog({ result, onClose }: CredentialResultDialogProps) {
  return (
    <Dialog
      open={result !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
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
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}

function CredentialResultBody({ result, onClose }: CredentialResultDialogProps) {
  const [copied, setCopied] = useState(false);

  if (!result) return null;

  async function handleCopy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cred-email">Email</Label>
        <Input id="cred-email" readOnly value={result.email} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cred-pw">Password Sementara</Label>
        <div className="flex gap-2">
          <Input id="cred-pw" readOnly className="font-mono" value={result.temporaryPassword} />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Salin password sementara"
            onClick={() => handleCopy(result.temporaryPassword)}
          >
            {copied ? <Check /> : <Copy />}
          </Button>
        </div>
      </div>
      <div className="flex justify-end pt-2">
        <Button onClick={onClose}>Selesai</Button>
      </div>
    </div>
  );
}
