import { Heading } from "@/components/heading";
import { ProfileEmailCard } from "./ProfileEmailCard";
import { ProfileIdentityCard } from "./ProfileIdentityCard";
import { ProfilePasswordCard } from "./ProfilePasswordCard";
import type { UserProfileData } from "./types";

interface UserProfilePageProps {
  profile: UserProfileData;
}

/** Halaman orkestrator profil akun pengguna untuk identitas, email, dan kata sandi. */
export function UserProfilePage({ profile }: UserProfilePageProps) {
  return (
    <div className="space-y-6">
      <Heading
        title="Profil Saya"
        description="Kelola foto profil, nama lengkap, alamat email, dan kata sandi akun Anda."
      />
      <ProfileIdentityCard
        name={profile.user.name}
        image={profile.user.image}
        avatarId={profile.avatarId}
        avatarFile={profile.avatarFile}
      />
      <ProfileEmailCard
        mode={profile.mode}
        currentEmail={profile.user.email}
        emailVerified={profile.user.emailVerified}
        pendingEmailChange={profile.pendingEmailChange}
      />
      <ProfilePasswordCard />
    </div>
  );
}
