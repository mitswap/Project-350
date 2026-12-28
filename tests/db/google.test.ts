import { afterAll, expect, it } from "vitest";
import { secureFirstGoogleLogin } from "@/lib/auth/google";
import { signIn, testUsers, type TestUser } from "../support/users";

const users = testUsers();
afterAll(() => users.cleanUp());

/** What Supabase reports once Google has been linked to the account. */
const linked = async ({ id }: TestUser) => {
  const { data } = await users.admin.auth.admin.getUserById(id);
  return {
    id,
    app_metadata: {
      ...data.user?.app_metadata,
      providers: ["email", "google"],
    },
  };
};

it("the first Google login locks out whoever set the old password", async () => {
  const user = await users.create();
  const squatter = await signIn(user);

  expect(await secureFirstGoogleLogin(users.admin, await linked(user))).toBe(
    true,
  );
  expect((await squatter.auth.refreshSession()).error).not.toBeNull();
  await expect(signIn(user)).rejects.toThrow();

  // Only once: a password that the owner sets later must survive.
  expect(await secureFirstGoogleLogin(users.admin, await linked(user))).toBe(
    false,
  );
});

it("leaves an account without Google alone", async () => {
  const user = await users.create();
  const { data } = await users.admin.auth.admin.getUserById(user.id);
  if (!data.user) throw new Error("The user is missing.");
  expect(await secureFirstGoogleLogin(users.admin, data.user)).toBe(false);
  await signIn(user);
});
