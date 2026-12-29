import { afterAll, beforeAll, expect, it } from "vitest";
import { deleteAccount } from "@/lib/account/delete-account";
import {
  onboard,
  signIn,
  testUsers,
  visitorClient,
  type Client,
  type TestUser,
} from "../support/users";

const PDF = new Blob(["%PDF-1.4 test"], { type: "application/pdf" });
const users = testUsers();
let owner: TestUser;
let stranger: TestUser;
let ownerClient: Client;
let strangerClient: Client;

const files = (client: Client) => client.storage.from("documents");
const stored = async (id: string) =>
  (await files(users.admin).list(id)).data?.map(({ name }) => name);

beforeAll(async () => {
  [owner, stranger] = [await users.create(), await users.create()];
  ownerClient = await signIn(owner);
  strangerClient = await signIn(stranger);
}, 60_000);
afterAll(() => users.cleanUp(), 60_000);

it("needs a finished sign-up before the first upload", async () => {
  const path = `${owner.id}/one.pdf`;
  expect((await files(ownerClient).upload(path, PDF)).error).not.toBeNull();
  await onboard(ownerClient, "student");
  await onboard(strangerClient, "student");
  expect((await files(ownerClient).upload(path, PDF)).error).toBeNull();
}, 20_000);

it("keeps files private to their owner", async () => {
  const path = `${owner.id}/one.pdf`;
  expect((await files(ownerClient).download(path)).error).toBeNull();
  for (const client of [strangerClient, visitorClient()]) {
    expect((await files(client).download(path)).error).not.toBeNull();
    expect(
      (await files(client).createSignedUrl(path, 60)).error,
    ).not.toBeNull();
    expect((await files(client).list(owner.id)).data ?? []).toEqual([]);
    expect(
      (await files(client).upload(`${owner.id}/two.pdf`, PDF)).error,
    ).not.toBeNull();
    expect(
      (await files(client).move(path, `${stranger.id}/taken.pdf`)).error,
    ).not.toBeNull();
    await files(client).remove([path]);
  }
  const { publicUrl } = files(ownerClient).getPublicUrl(path).data;
  expect((await fetch(publicUrl)).ok).toBe(false);
  expect(await stored(owner.id)).toEqual(["one.pdf"]);
}, 30_000);

it("refuses other file types, subfolders and replacing a file", async () => {
  const bucket = files(ownerClient);
  const html = new Blob(["<script>"], { type: "text/html" });
  expect(
    (await bucket.upload(`${owner.id}/x.html`, html)).error,
  ).not.toBeNull();
  expect(
    (await bucket.upload(`${owner.id}/a/b.pdf`, PDF)).error,
  ).not.toBeNull();
  expect(
    (await bucket.upload(`${owner.id}/one.pdf`, PDF, { upsert: true })).error,
  ).not.toBeNull();
  const { data } = await users.admin.storage.getBucket("documents");
  expect(data).toMatchObject({ public: false, file_size_limit: 10_485_760 });
}, 20_000);

it("refuses signed upload links, which would skip the later checks", async () => {
  const path = `${owner.id}/later.pdf`;
  expect(
    (await files(ownerClient).createSignedUploadUrl(path)).error,
  ).not.toBeNull();
});

it("stops uploads when 50 MB are used", async () => {
  const tenMegabytes = new Blob([new Uint8Array(10_485_760)], {
    type: "application/pdf",
  });
  const filled = await Promise.all(
    [1, 2, 3, 4, 5].map((n) =>
      files(users.admin).upload(`${stranger.id}/big${n}.pdf`, tenMegabytes),
    ),
  );
  expect(filled.map(({ error }) => error)).toEqual(Array(5).fill(null));
  const path = `${stranger.id}/more.pdf`;
  expect((await files(strangerClient).upload(path, PDF)).error).not.toBeNull();
  await files(strangerClient).remove([`${stranger.id}/big1.pdf`]);
  expect((await files(strangerClient).upload(path, PDF)).error).toBeNull();
  await files(strangerClient).remove([path]);
  await files(users.admin).remove(
    [2, 3, 4, 5].map((n) => `${stranger.id}/big${n}.pdf`),
  );
}, 90_000);

it("a document row cannot name a file outside its owner's folder", async () => {
  const row = {
    owner_id: owner.id,
    kind: "paper",
    file_name: "x.pdf",
    sha256: "0".repeat(64),
  } as const;
  for (const storage_path of [
    `${stranger.id}/one.pdf`,
    `${owner.id}/../${stranger.id}/one.pdf`,
    `${owner.id}/..`,
    owner.id,
  ]) {
    const { error } = await ownerClient
      .from("documents")
      .insert({ ...row, storage_path });
    expect(error?.code, storage_path).toBe("23514");
  }
  const fine = await ownerClient
    .from("documents")
    .insert({ ...row, storage_path: `${owner.id}/one.pdf` });
  expect(fine.error).toBeNull();
});

it("deleting an account removes its files, rows and login", async () => {
  await files(ownerClient).upload(`${owner.id}/two.pdf`, PDF);
  await files(strangerClient).upload(`${stranger.id}/keep.pdf`, PDF);
  await ownerClient
    .from("subjects")
    .insert({ owner_id: owner.id, name: "Physics" });
  expect(await stored(owner.id)).toHaveLength(2);

  await deleteAccount(users.admin, owner.id);

  expect(await stored(owner.id)).toEqual([]);
  const { admin } = users;
  expect(
    (await admin.from("profiles").select().eq("id", owner.id)).data,
  ).toEqual([]);
  expect(
    (await admin.from("subjects").select().eq("owner_id", owner.id)).data,
  ).toEqual([]);
  await expect(signIn(owner)).rejects.toThrow();
  // The old token still looks valid for a while, but can no longer upload.
  expect(
    (await files(ownerClient).upload(`${owner.id}/late.pdf`, PDF)).error,
  ).not.toBeNull();
  expect(await stored(stranger.id)).toEqual(["keep.pdf"]);
}, 30_000);
