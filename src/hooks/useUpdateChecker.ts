import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";

export interface UpdateInfo {
  version: string;
  url: string;
  notes: string;
}

function parseSemver(raw: string): [number, number, number] {
  const clean = raw.replace(/^v/i, "").split("-")[0];
  const parts = clean.split(".").map((n) => parseInt(n, 10) || 0);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

function isNewerVersion(latest: string, current: string): boolean {
  const [la, lb, lc] = parseSemver(latest);
  const [ca, cb, cc] = parseSemver(current);
  if (la !== ca) return la > ca;
  if (lb !== cb) return lb > cb;
  return lc > cc;
}

export function useUpdateChecker() {
  const [currentVersion, setCurrentVersion] = useState<string>("0.1.1");
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      let cur = "0.1.1";
      try {
        cur = await getVersion();
        if (!cancelled) setCurrentVersion(cur);
      } catch {
        // fallback in browser preview
      }

      try {
        const res = await fetch(
          "https://api.github.com/repos/ljinkai/unbloat/releases/latest",
          { headers: { Accept: "application/vnd.github+json" } }
        );
        if (!res.ok) return;
        const data = await res.json();
        const tag: string | undefined = data?.tag_name;
        const htmlUrl: string | undefined = data?.html_url;
        if (!cancelled && tag && htmlUrl && isNewerVersion(tag, cur)) {
          setUpdateInfo({
            version: tag.startsWith("v") ? tag : `v${tag}`,
            url: htmlUrl,
            notes: typeof data.body === "string" ? data.body : "",
          });
        }
      } catch {
        // silently ignore offline/network errors
      }
    }

    check();
    return () => {
      cancelled = true;
    };
  }, []);

  return { currentVersion, updateInfo };
}
