/** Data profil pengguna aktif untuk halaman /app/profil dan /app/$slug/profil. */
export interface UserProfileData {
  mode: "saas" | "self-host";
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
  };
  avatarId: string | null;
  avatarFile: {
    id: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
  pendingEmailChange: {
    newEmail: string;
    expiresAt: string;
    remainingResends: number;
    maxResends: number;
    cooldownSeconds: number;
  } | null;
}
