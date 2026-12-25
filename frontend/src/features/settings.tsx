import { Select } from "@/components/ui/dropdown";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import type { Business, Profile } from "@/types/data";
import { useText } from "@/stores/ui";
import { Block } from "./overview";
import { Button } from "@/components/ui/button";

export function SettingsPage({
  b,
  profile,
}: {
  b: Business;
  profile: Profile;
}) {
  const t = useText(),
    admin = b.rights.includes("admin");
  const [role, setRole] = useState("Viewer");
  const [secret, show] = useState(""),
    [msg, notify] = useState("");
  const team = useQuery({
    queryKey: ["team", b.id],
    queryFn: () =>
      api<{ name: string; email: string; role: string; active: boolean }[]>(
        "users",
        b.id,
      ),
    enabled: admin,
  });
  const logs = useQuery({
    queryKey: ["audit", b.id],
    queryFn: () =>
      api<{ event: string; created_at: string; request_id: string }[]>(
        "audit-logs",
        b.id,
      ),
    enabled: admin,
  });
  async function save(e: FormEvent<HTMLFormElement>, target: string) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const data =
        target === "members"
          ? {
              email: form.get("email"),
              branch_ids: form.getAll("branch"),
              role: form.get("role"),
              active: !!form.get("active"),
            }
          : Object.fromEntries(form);
      const result = await api<{ secret?: string }>(
        target,
        b.id,
        data,
        target === "members" ? "PUT" : "POST",
      );
      if (result?.secret) {
        show(result.secret);
        return;
      }
      notify(t("Saved", "បានរក្សាទុក"));
      if (target === "members") {
        void team.refetch();
        void logs.refetch();
      } else window.location.reload();
    } catch {
      notify(t("Check the account, branch or code.", "សូមពិនិត្យគណនី សាខា ឬកូដ។"));
    }
  }
  return (
    <div className="settings grid gap-4">
      {msg && <p role="status">{msg}</p>}
      <Block title={profile.name}>
        <p>
          {profile.email} · {b.role}
        </p>
        {profile.demo ? (
          <p>
            {t(
              "Demo workspace. Sign out to create your own account.",
              "គណនីគំរូ។ ចាកចេញដើម្បីបង្កើតគណនីផ្ទាល់ខ្លួន។",
            )}
          </p>
        ) : (
          <form onSubmit={(e) => save(e, "auth/mfa")}>
            <h3>{t("Two-factor authentication", "ការផ្ទៀងផ្ទាត់ពីរជំហាន")}</h3>
            <input
              name="password"
              type="password"
              placeholder={t("Password", "ពាក្យសម្ងាត់")}
              required
            />
            {secret && (
              <p>
                {t(
                  "Add this key to your authenticator",
                  "បញ្ចូលកូនសោនេះក្នុងកម្មវិធីផ្ទៀងផ្ទាត់",
                )}{" "}
                <code>{secret}</code>
              </p>
            )}
            {(secret || profile.mfa) && (
              <input
                name="otp"
                placeholder={t("Authenticator code", "លេខកូដ")}
                required
              />
            )}
            <Button>
              {profile.mfa
                ? t("Disable", "បិទ")
                : secret
                  ? t("Confirm", "បញ្ជាក់")
                  : t("Enable", "បើក")}
            </Button>
          </form>
        )}
        <Button
          variant="outline"
          onClick={async () => {
            await api("auth/logout", "", {});
            location.reload();
          }}
        >
          {t("Sign out", "ចាកចេញ")}
        </Button>
      </Block>
      {!profile.demo && (
        <Block title={t("Workspaces", "អាជីវកម្ម")}>
          {(admin ? ["businesses", "branches"] : ["businesses"]).map((k) => (
            <form key={k} onSubmit={(e) => save(e, k)}>
              <input
                name="name"
                required
                placeholder={
                  k === "branches"
                    ? t("New branch", "សាខាថ្មី")
                    : t("New business", "អាជីវកម្មថ្មី")
                }
              />
              <Button>{t("Add", "បន្ថែម")}</Button>
            </form>
          ))}
        </Block>
      )}
      {admin && (
        <>
          <Block title={t("Team & permissions", "ក្រុម និងសិទ្ធិ")}>
            {team.data?.map((u) => (
              <p key={u.email}>
                {u.email} · {u.role} {u.active ? "" : t("Inactive", "មិនសកម្ម")}
              </p>
            ))}
            {!profile.demo && (
              <form onSubmit={(e) => save(e, "members")}>
                <input
                  required
                  name="email"
                  type="email"
                  placeholder={t("Verified member email", "អ៊ីមែលដែលបានផ្ទៀងផ្ទាត់")}
                />
                <Select
                  name="role"
                  label={t("Role", "តួនាទី")}
                  value={role}
                  onChange={setRole}
                  align="start"
                  options={["Viewer", "Analyst", "Manager", "Accountant"].map(
                    (value) => ({ value, label: value }),
                  )}
                />
                {b.branches.map((x) => (
                  <label key={x.id}>
                    <input type="checkbox" name="branch" value={x.id} />
                    {x.name}
                  </label>
                ))}
                <label>
                  <input type="checkbox" name="active" defaultChecked />
                  {t("Active", "សកម្ម")}
                </label>
                <Button>{t("Save access", "កំណត់សិទ្ធិ")}</Button>
              </form>
            )}
          </Block>
          <Block title={t("Recent activity", "សកម្មភាពថ្មីៗ")}>
            {logs.data?.map((e) => (
              <p key={e.request_id}>
                {new Date(e.created_at).toLocaleString()} · {e.event}
              </p>
            ))}
          </Block>
        </>
      )}
    </div>
  );
}
