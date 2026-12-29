"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { HOME } from "@/lib/auth/paths";
import { requireProfile } from "@/lib/auth/viewer";
import { adminClient } from "@/lib/supabase/admin";
import { serverClient } from "@/lib/supabase/server";
import { deleteAccount } from "./delete-account";
import {
  onboardingSchema,
  profileSchema,
  readForm,
  type FormState,
} from "./schemas";

const FAILED: FormState = {
  status: "error",
  message: "That did not work. Please try again.",
};

export async function finishOnboarding(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const input = readForm(onboardingSchema, form);
  if ("state" in input) return input.state;
  const { role, name, language, timezone } = input.data;

  // The database function checks who is asking and allows this only once.
  const supabase = await serverClient();
  const complete = (zone: string) =>
    supabase.rpc("complete_onboarding", {
      p_role: role,
      p_name: name,
      p_language: language,
      p_timezone: zone,
      p_is_adult: true,
    });
  let { error } = await complete(timezone);
  // 23514: the browser may know a newer timezone than the database does.
  if (error?.code === "23514") ({ error } = await complete("UTC"));
  // 23505: already done, in another tab or by a double click.
  if (error?.code === "23505") redirect("/home");
  // 42501: logged out. 23503: the account no longer exists.
  if (error?.code === "42501" || error?.code === "23503") {
    return { status: "error", message: "Log out, then log in again." };
  }
  if (error) {
    console.error("Onboarding failed:", error.message);
    return FAILED;
  }
  redirect(HOME[role]);
}

export async function saveProfile(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const { id } = await requireProfile();
  const input = readForm(profileSchema, form);
  if ("state" in input) return input.state;
  const supabase = await serverClient();
  const { error } = await supabase
    .from("profiles")
    .update(input.data)
    .eq("id", id);
  if (error) {
    console.error("Saving the profile failed:", error.message);
    return FAILED;
  }
  refresh();
  return { status: "success", message: "Your profile is saved." };
}

export async function deleteMyAccount(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  if (form.get("confirm") !== "DELETE") {
    return {
      status: "error",
      fields: { confirm: "Type DELETE in capital letters." },
    };
  }
  // Ask the login service, not only the token, before something so final.
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  try {
    await deleteAccount(adminClient(), data.user.id);
  } catch (error) {
    console.error("Deleting an account failed:", error);
    return {
      status: "error",
      message:
        "Your account could not be deleted completely. Please try again.",
    };
  }
  // The user is gone, so this only clears the cookies.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?notice=deleted");
}
