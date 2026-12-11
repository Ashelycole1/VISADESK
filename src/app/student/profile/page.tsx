import { Suspense } from "react";
import { StudentHeader } from "@/components/shell/StudentHeader";
import { Avatar } from "@/components/ui/Avatar";
import type { ProfileInput } from "@/domain/student/profile";
import { requireRole } from "@/server/auth/session";
import { exec } from "@/server/db-exec";
import { getProfile, listCountries } from "@/server/student/profile";
import { DeleteAccount } from "./delete-account";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Your profile" };

async function Profile() {
  const user = await requireRole("student");
  const [profile, countries] = await Promise.all([getProfile(user.id, exec), listCountries(exec)]);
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
        <section aria-label="Profile photo" className="flex items-center gap-4 rounded-2xl border border-line bg-white p-5">
          <Avatar name={initial.fullName || user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg text-ink">{initial.fullName || "Your name"}</p>
            <p className="truncate text-sm text-ink-2">{user.email}</p>
            <p className="mt-1 text-sm text-muted">Profile photos are coming soon.</p>
          </div>
        </section>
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
