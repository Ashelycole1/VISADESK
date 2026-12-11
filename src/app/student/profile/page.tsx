import { Suspense } from "react";
import { StudentHeader } from "@/components/shell/StudentHeader";
import type { ProfileInput } from "@/domain/student/profile";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { bucket } from "@/server/documents/storage";
import { profilePhotoUrl } from "@/server/student/photo";
import { getProfile, listCountries } from "@/server/student/profile";
import { DeleteAccount } from "./delete-account";
import { PhotoPicker } from "./photo-picker";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Your profile" };

async function Profile() {
  const user = await requireRole("student");
  const [profile, countries] = await Promise.all([getProfile(user.id, exec), listCountries(exec)]);
  const photo = profile ? await profilePhotoUrl(profile.id, { exec, storage: bucket }) : null;
  const initial: ProfileInput = profile
    ? {
        fullName: profile.fullName,
        studentNumber: profile.studentNumber,
        faculty: profile.faculty ?? "",
        programme: profile.programme ?? "",
        yearOfStudy: profile.yearOfStudy ? String(profile.yearOfStudy) : "",
        intake: profile.intake ?? "",
        isContinuing: profile.isContinuing ? "continuing" : "new",
        phone: profile.phone,
        nationalityCode: profile.nationalityCode,
        passportNumber: profile.passportNumber,
        passportExpiry: profile.passportExpiry,
        consent: profile.consentGiven ? "on" : undefined,
      }
    : { fullName: user.name.includes("@") ? "" : user.name };

  return (
    <>
      <StudentHeader user={user} title={profile ? "Your profile" : "Fill in your profile"} />
      <div className="mx-auto mt-5 grid max-w-xl gap-4 px-4">
        <PhotoPicker name={initial.fullName ?? ""} email={user.email} src={photo} hasProfile={Boolean(profile)} />
        <ProfileForm countries={countries} initial={initial} email={user.email} isNew={!profile} />
        <DeleteAccount />
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Profile />
    </Suspense>
  );
}
