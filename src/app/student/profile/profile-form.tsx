"use client";
import { useActionState } from "react";
import { CountryCombobox } from "@/components/forms/CountryCombobox";
import type { Country, ProfileField, ProfileInput } from "@/domain/student/profile";
import { saveProfileAction, type ProfileFormState } from "./actions";

const input = (bad?: string) =>
  `mt-1.5 h-12 w-full rounded-lg border bg-white px-3.5 text-base text-ink ${bad ? "border-red" : "border-line-2"}`;

function Field({
  name,
  label,
  hint,
  errors,
  values,
  wide,
  ...rest
}: {
  /** Takes the full row in the two-column desktop form. */
  wide?: boolean;
  name: ProfileField;
  label: string;
  hint?: string;
  errors: Partial<Record<ProfileField, string>>;
  values: ProfileInput;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const error = errors[name];
  return (
    <div className={wide ? "lg:col-span-2" : undefined}>
      <label htmlFor={name} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={name}
        name={name}
        defaultValue={values[name] ?? ""}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? `${name}-hint` : "", error ? `${name}-error` : ""].filter(Boolean).join(" ") || undefined}
        className={input(error)}
        {...rest}
      />
      {hint && (
        <p id={`${name}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="mt-1 text-sm text-red">
          {error}
        </p>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 rounded-2xl border border-line bg-white p-5 lg:grid-cols-2 lg:gap-x-5 lg:gap-y-5 lg:p-7">
      <legend className="float-left mb-1 font-display text-lg text-ink lg:col-span-2">{title}</legend>
      {children}
    </fieldset>
  );
}

export function ProfileForm({ countries, initial, email, isNew }: { countries: Country[]; initial: ProfileInput; email: string; isNew: boolean }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(saveProfileAction, null);
  const errors = state?.errors ?? {};
  const values = state?.values ?? initial;
  const count = Object.keys(errors).length;
  const f = { errors, values };

  return (
    <form action={action} noValidate className="grid gap-4">
      {count > 0 && (
        <div role="alert" className="rounded-xl border border-red/30 bg-red-bg p-4 text-sm text-red">
          {count === 1 ? "One thing needs fixing" : `${count} things need fixing`} before your profile can be saved. They are marked below.
        </div>
      )}

      <Group title="About you">
        <Field name="fullName" label="Full name" hint="Exactly as it appears in your passport." autoComplete="name" wide {...f} />
        <CountryCombobox countries={countries} name="nationalityCode" label="Nationality" defaultCode={values.nationalityCode} error={errors.nationalityCode} />
        <Field name="phone" label="Phone number" hint="With the country code, for example +256 772 123456." type="tel" autoComplete="tel" inputMode="tel" {...f} />
        <div>
          <span className="block text-sm font-medium text-ink">University email</span>
          <p className="mt-1.5 text-ink-2">{email}</p>
        </div>
      </Group>

      <Group title="Your studies">
        <Field name="studentNumber" label="Student number" hint="As on your student ID card." autoCapitalize="characters" {...f} />
        <Field name="faculty" label="Faculty" {...f} />
        <Field name="programme" label="Programme" hint="For example BSc Software Engineering." wide {...f} />
        <div className="grid grid-cols-2 gap-4 lg:col-span-2 lg:gap-5">
          <div>
            <label htmlFor="yearOfStudy" className="block text-sm font-medium text-ink">
              Year of study
            </label>
            <select
              id="yearOfStudy"
              name="yearOfStudy"
              defaultValue={values.yearOfStudy ?? ""}
              aria-invalid={errors.yearOfStudy ? true : undefined}
              className={input(errors.yearOfStudy)}
            >
              <option value="">Choose</option>
              {[1, 2, 3, 4, 5, 6, 7].map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
            {errors.yearOfStudy && <p className="mt-1 text-sm text-red">{errors.yearOfStudy}</p>}
          </div>
          <Field name="intake" label="Intake" placeholder="Aug 2025" {...f} />
        </div>
        <fieldset className="lg:col-span-2">
          <legend className="text-sm font-medium text-ink">Are you a new or continuing student?</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {[
              ["new", "New"],
              ["continuing", "Continuing"],
            ].map(([v, l]) => (
              <label key={v} className="flex h-12 cursor-pointer items-center gap-2.5 rounded-lg border border-line-2 px-3.5 has-checked:border-navy has-checked:bg-navy-50">
                <input type="radio" name="isContinuing" value={v} defaultChecked={(values.isContinuing ?? "new") === v} className="size-4 accent-navy" />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
      </Group>

      <Group title="Your passport">
        <Field name="passportNumber" label="Passport number" autoCapitalize="characters" {...f} />
        <Field name="passportExpiry" label="Passport expiry date" type="date" hint="Immigration wants at least six months left after your pass ends." {...f} />
      </Group>

      <div className="rounded-2xl border border-line bg-white p-5 lg:p-7">
        <label className="flex gap-3 text-ink-2">
          <input
            type="checkbox"
            name="consent"
            defaultChecked={values.consent === "on" || !isNew}
            aria-invalid={errors.consent ? true : undefined}
            className="mt-1 size-5 shrink-0 accent-navy"
          />
          <span>
            I agree that the Office of the Dean of Students keeps these details to track my student pass and remind me before it
            ends. They are stored securely in the EU and deleted 12 months after I leave the university.
          </span>
        </label>
        {errors.consent && <p className="mt-2 text-sm text-red">{errors.consent}</p>}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-xl bg-navy font-medium text-white hover:bg-navy-hover disabled:opacity-60 lg:justify-self-end lg:px-10"
      >
        {pending ? "Saving…" : "Save my profile"}
      </button>
    </form>
  );
}
