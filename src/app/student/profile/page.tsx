import { Suspense } from "react";
import { StudentHeader } from "@/components/shell/StudentHeader";
import { STUDENT_PAGE } from "@/components/shell/student-tabs";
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
      <div className={`${STUDENT_PAGE} mt-5 grid gap-4 lg:mt-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-x-8 lg:gap-y-6`}>
        <div className="lg:sticky lg:top-8 lg:row-span-2">
          <PhotoPicker name={initial.fullName ?? ""} email={user.email} src={photo} hasProfile={Boolean(profile)} />
        </div>
        <div className="lg:col-start-2">
          <ProfileForm countries={countries} initial={initial} email={user.email} isNew={!profile} />
        </div>
        <div className="lg:col-start-2">
          <DeleteAccount />
        </div>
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
